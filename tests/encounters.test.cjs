'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),audit=require('../my/scripts/audit_v07.cjs');
const sample=id=>JSON.parse(fs.readFileSync(path.join(root,'journeys',id,'memory.json'),'utf8'));
function env(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'my-encounters-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const file=n=>path.join(dir,n),read=n=>fs.readFileSync(file(n),'utf8');
  function run(data,opts=[],ok=true){
    fs.writeFileSync(file('memory.json'),JSON.stringify(data));
    const r=spawnSync('python',['-B',path.join(root,'my/scripts/build_v08.py'),file('memory.json'),...opts],
      {encoding:'utf8',env:{...process.env,PYTHONUTF8:'1'}});
    assert.equal(r.status,ok?0:2,r.stderr);
  }
  return {run,file,read,scene:()=>JSON.parse(read('world.json'))};
}
test('V0.8 shipped scenes retain approved captions and match standalone files',t=>{
  const {run,read,scene}=env(t);
  for(const id of ['campus','forest','harbor']){
    const card=sample(id);run(card);const w=scene();
    assert.equal(w.schema_version,'0.8');audit(w);
    assert.equal(read('MyWorld.html'),fs.readFileSync(path.join(root,'journeys',id,'MyWorld.html'),'utf8').replaceAll('\r\n','\n'));
    for(const p of w.places){
      const src=card.memories.find(c=>c.id===p.id);
      assert.equal(p.caption,src.caption);assert.equal(p.encounter.hello,src.dialogue.hello);
      assert.equal(p.encounter.options.length,2);assert.equal(p.kind,src.kind);
      if(p.room)assert.equal(p.room.fixtures.at(-1)[0],'resident');
    }
    assert.doesNotMatch(read('MyWorld.html'),/https?:\/\/|\bfetch\(|<script[^>]+src=/);
  }
});
test('V0.8 cancels stale plans and removes revoked dialogue and references from delivery',t=>{
  const {run,file,read,scene}=env(t),d=sample('campus');
  d.fictional=false;run(d,['--plan-only']);assert.equal(fs.existsSync(file('MyWorld.html')),false);
  d.memories[0].dialogue.hello='重新打磨';run(d,['--approved-plan'],false);
  d.memories[0].share=false;run(d);
  const page=read('MyWorld.html');
  assert.doesNotMatch(page,/重新打磨|从这儿能看见工坊的灯|薄木工坊|fiction-1/);
  assert.equal(scene().places.find(p=>p.id==='basket').encounter.echo,undefined);
  run(d,['--gallery',file('gallery.html')],false);
});
test('V0.8 restricts public fields, escapes embedded text and keeps dialogue out of inference',t=>{
  const {run,read,scene}=env(t),d=sample('campus');
  run(d);const before=scene();
  d.memories[0].dialogue.hello='电话 13800000000';run(d,[],false);
  d.memories[0].dialogue.hello='海边渡船 </script><script>bad()</script>';run(d);
  assert.doesNotMatch(read('MyWorld.html'),/<script>bad/);
  assert.equal(scene().terrain,before.terrain);
  assert.deepEqual(scene().places.map(p=>p.at),before.places.map(p=>p.at));
  d.memories[0].dialogue.private='do not export';run(d,[],false);
});
test('V0.8 accepts earlier card formats, optional dialogue and all 15 motifs',t=>{
  const {run,scene}=env(t);
  for(const [ver,motifs] of [['0.6',['studio','lab','photo','cat','school','court','beacon','pier']],
     ['0.7',['library','post','home','music','garden','greenhouse','keepsake']]]){
    const data=sample('forest');data.schema_version=ver;
    data.memories=motifs.map((motif,i)=>({id:'stop'+i,motif,caption:'Fiction',kind:'experience',source:'opaque',share:true}));
    run(data);const w=scene();audit(w);
    assert.ok(w.places.every(p=>p.encounter.again&&p.encounter.hello&&p.encounter.reply));
  }
});
