'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict'),path=require('node:path');
const fs=require('node:fs'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const base=path.resolve(__dirname,'..'),builder=path.join(base,'my/scripts/build_v06.py');
const sample=(id='campus',name='memory.json')=>JSON.parse(fs.readFileSync(path.join(base,'worlds',id,name),'utf8'));
const run=(args,ok=true)=>{
  const p=spawnSync('python',[builder,...args],{encoding:'utf8',env:{...process.env,PYTHONUTF8:'1'}});
  assert.equal(p.status,ok?0:2,p.stderr);return p.stderr;
};
function tmp(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'my-memory-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const to=n=>path.join(dir,n),source=to('memory.json');
  return {to,source,write:data=>fs.writeFileSync(source,JSON.stringify(data)),read:n=>fs.readFileSync(to(n),'utf8')};
}
test('V0.6 three profiles have distinct terrain, paths, assets and sourced plans',t=>{
  const {write,read,source}=tmp(t);
  for(const [id,land,shape,models] of [
    ['campus','ridge','loop',['studio','court','library','lab']],
    ['harbor','coast','chain',['pier','photo','cat','beacon']],
    ['forest','grove','hub',['school','garden','library','post','greenhouse']]]){
    const input=sample(id);write(input);run([source]);
    const world=JSON.parse(read('world.json')),plan=JSON.parse(read('world-plan.json'));
    assert.deepEqual(world,sample(id,'world.json'));
    assert.deepEqual(plan,sample(id,'world-plan.json'));
    assert.equal(world.terrain,land);assert.equal(plan.layout,shape);
    assert.deepEqual(world.places.map(p=>p.motif),models);
    assert.equal(world.places.at(-1).kind,'goal');
    for(const p of world.places){
      const card=input.memories.find(c=>c.id===p.id),trace=plan.trace.find(row=>row.landmark===p.id);
      assert.deepEqual(trace.sources,[card.source]);assert.equal(p.caption,card.caption);
    }
    const html=read('MyWorld.html');assert.doesNotMatch(html,/https?:\/\/|\bfetch\(|<script[^>]+src=/);
    assert.deepEqual(JSON.parse(html.match(/id="world" type="application\/json">([^]*?)<\/script>/)[1]).choices,[world]);
  }
});
test('V0.6 one changed episode replaces an asset and its action without changing other stops',t=>{
  const {write,source,read}=tmp(t),data=sample(),before=sample('campus','world.json');
  data.memories[1]={id:'strings',kind:'habit',source:'music-A',share:true,caption:'傍晚我练习吉他。',time:'傍晚'};
  write(data);run([source]);const after=JSON.parse(read('world.json'));
  assert.equal(after.places[1].motif,'music');assert.equal(after.places[1].action,'弹奏');
  for(const i of [0,2,3])assert.deepEqual(before.places[i],after.places[i]);
  assert.doesNotMatch(read('MyWorld.html'),/晚风球场|投出最后一球/);
});
test('V0.6 ignores unapproved cards before inference and excludes private data from release',t=>{
  const {write,source,read}=tmp(t),d=sample();
  d.memories.push({share:false,caption:'海岛机密'}, {share:'true',caption:'非布尔授权'});
  Object.assign(d.memories[0],{source:'private-source',reason:'隐私依据',raw:'原始对话',emotion:'私有情绪'});
  d.memories[1].caption='篮球 </script><script>malicious()</script>';
  write(d);run([source]);
  for(const s of ['MyWorld.html','world.json'])assert.doesNotMatch(read(s),/海岛机密|非布尔授权|private-source|原始对话|私有情绪|隐私依据/);
  assert.doesNotMatch(read('MyWorld.html'),/<script>malicious/);
  assert.equal(JSON.parse(read('world.json')).terrain,'ridge');
});
test('V0.6 rejects no consent, duplicates, contact data and unreviewed disclosure',t=>{
  const {write,source,to}=tmp(t);
  for(const patch of [d=>d.memories.forEach(c=>c.share=false),d=>d.memories[0].id=d.memories[1].id,
    d=>d.memories[1].caption='我的电话是 13800000000',d=>d.memories[1].name='mail@test.com',
    d=>delete d.fictional,d=>d.memories[0].kind='assumption']){
    const d=sample();patch(d);write(d);run([source],false);
  }
  const d=sample();d.fictional=false;write(d);run([source,'--gallery',to('share.html')],false);
  assert.equal(fs.existsSync(to('MyWorld.html')),false);
});
test('V0.6 Deep stops at plan and rejects changed input on resume',t=>{
  const {write,source,to,read}=tmp(t),d=sample('harbor');write(d);
  run([source,'--plan-only']);assert.ok(fs.existsSync(to('world-plan.json')));
  assert.ok(!fs.existsSync(to('world.json'))&&!fs.existsSync(to('MyWorld.html')));
  d.memories[0].share=false;write(d);run([source,'--approved-plan'],false);
  assert.ok(!fs.existsSync(to('MyWorld.html')));run([source,'--plan-only']);run([source,'--approved-plan']);
  assert.doesNotMatch(read('MyWorld.html'),/清晨渡口/);
});
test('V0.6 topology can follow the relationship instead of the theme and supports sparse inputs',t=>{
  const {write,source,read}=tmp(t),data=sample();
  data.route='chain';data.route_reason='按经历顺序排列';write(data);run([source]);
  const plan=JSON.parse(read('world-plan.json'));
  assert.equal(plan.layout,'chain');assert.equal(plan.scene.terrain,'ridge');assert.equal(plan.scene.paths.length,3);
  data.memories=[{id:'x',share:true,caption:'只有一阵很轻的风。',source:'one',kind:'invention'}];write(data);run([source]);
  const world=JSON.parse(read('world.json'));assert.equal(world.places.length,1);
  assert.equal(world.places[0].motif,'keepsake');assert.equal(world.terrain,'courtyard');
});
test('V0.6 all 24 layout sizes keep paths clear of buildings',()=>{
  const result=spawnSync('python',['-B','-c',`
import sys
sys.path.insert(0,sys.argv[1])
import build_v06 as b
for topology in ('loop','hub','chain','court'):
    for n in range(1,7):
        stops,edges=b.layout(topology,n)
        sites=[]
        for i in range(n):
            site=b.site(stops,edges,sites,i)
            assert all(b.distance(site,stops[a],stops[z])>=1.26 for a,z in edges)
            assert all(b.math.dist(site,s)>=2.45 for s in sites)
            sites.append(site)
`,path.dirname(builder)],{encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
});
