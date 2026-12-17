'use strict';
const test=require('node:test'),fs=require('node:fs'),assert=require('node:assert/strict');
const path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'), physics=require('../my/assets/v07/physics.js');
const demos=['campus','harbor','forest'].map(id=>require('../demo/'+id+'/world.json'));
function walkable(map,from,to,title){
  assert.ok(map.free(...from),title+' invalid start '+from);
  assert.ok(map.free(...to),title+' invalid end '+to);
  const route=map.path(from,to);
  assert.ok(route,title+' no path '+from+' -> '+to);
  for(const step of route){assert.ok(map.line(from,step),title+' clipping');from=step}
  assert.deepEqual(from,to);
}
test('V0.7 all generated gates, desks, exits and roads are accessible',()=>{
  for(const w of demos){
    const map=physics(w);
    for(const p of w.places){
      for(const q of w.places)walkable(map,p.stop,q.stop,w.title);
      walkable(map,p.stop,p.junction,p.name);
      if(p.room){
        const room=physics(w,p.room);
        walkable(room,p.room.entry,p.room.target,p.name);
        walkable(room,p.room.target,p.room.entry,p.name);
        assert.ok(!room.free(0,-.9)&&!room.free(-3.9,1.5));
      }
    }
  }
});
test('V0.7 swept motion cannot tunnel through a wall, thin fence or water',()=>{
  for(const w of demos){
    const map=physics(w);
    for(const p of w.places){
      const [x,z]=p.at;
      assert.ok(!map.free(x,z));
      const pos=map.slide(p.stop,0,-4);
      assert.ok(pos[1]>z+p.footprint[1]/2);
      assert.equal(map.path(p.stop,p.at),null);
    }
    for(const prop of w.props.filter(p=>p.model==='fence')){
      const [x,z]=prop.at;
      if(map.free(x-.14,z+.48))assert.ok(map.slide([x-.14,z+.48],.4,-3)[1]>z);
    }
    if(w.terrain==='coast'){
      const [[x,z],[a,b]]=w.roads[0],m=[(x+a)/2,(z+b)/2],d=Math.hypot(a-x,b-z);
      assert.ok(map.free(...m));
      const hit=map.slide(m,3*(z-b)/d,3*(a-x)/d);
      assert.ok(map.free(...hit));assert.ok(Math.hypot(hit[0]-m[0],hit[1]-m[1])<1);
      assert.equal(map.free(0,w.radius-.5),false);
    }
  }
});
test('V0.7 generated layouts for 1–10 memories, all four routes on land and water',()=>{
  const r=spawnSync('python',['-B','-c',`
import sys,json
sys.path.insert(0,sys.argv[1])
import build_v07 as b
for n in range(1,11):
 for route in ('chain','hub','loop','court'):
  for terrain in ('ridge','coast','grove','courtyard'):
   cards=[dict(id='item'+str(i),kind='experience',caption='Story',importance=3,source='card',share=True,motif=list(b.base.MOTIFS)[(n+i)%15]) for i in range(n)]
   plan=b.design(dict(world_id='preview'+str(n),route=route,route_reason='test',fictional=True,title='Test',landscape=terrain,schema_version='0.7',memories=cards))
   print(json.dumps(plan['scene']))
`,path.join(root,'my/scripts')],{encoding:'utf8',maxBuffer:8e6});
  assert.equal(r.status,0,r.stderr);
  const lines=r.stdout.trim().split('\n');assert.equal(lines.length,160);
  for(const [k,line] of lines.entries()){
    const w=JSON.parse(line),map=physics(w);
    for(const [i,j] of w.paths)walkable(map,w.places[i].stop,w.places[j].stop,'world '+k+' '+w.terrain);
    for(const p of w.places)walkable(map,p.stop,p.junction,'world '+k);
  }
});

test('V0.7 review, consent, deterministic rebuild, offline delivery and capacity',t=>{
  const temp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'my-walk-'));
  t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
  const to=name=>path.join(temp,name),source=to('memory.json');
  const run=(flag=[],status=0)=>{
    const a=spawnSync('python',['-B',path.join(root,'my/scripts/build_v07.py'),source,...flag],
      {encoding:'utf8',env:{...process.env,PYTHONUTF8:'1'}});
    assert.equal(a.status,status,a.stderr);return a.stderr;
  };
  const data=JSON.parse(fs.readFileSync(path.join(root,'demo/campus/memory.json'),'utf8'));
  data.schema_version='0.7';data.fictional=false;
  const first=data.memories[0];
  Object.assign(first,{source:'secret-marker',reason:'secret-reason',emotion:'private-mood'});
  data.memories.push({share:false,caption:'excluded-info'});
  const write=()=>fs.writeFileSync(source,JSON.stringify(data));
  write();run(['--validate-only']);assert.deepEqual(fs.readdirSync(temp),['memory.json']);
  run(['--plan-only']);assert.ok(!fs.existsSync(to('MyWorld.html')));
  first.share=false;write();run(['--approved-plan'],2);assert.ok(!fs.existsSync(to('MyWorld.html')));
  first.share=true;write();run(['--approved-plan']);
  const html=()=>fs.readFileSync(to('MyWorld.html'),'utf8'),orig=html();
  assert.doesNotMatch(orig,/secret-marker|secret-reason|private-mood|excluded-info|https?:\/\/|\bfetch\(|<script[^>]+src=/);
  const w=JSON.parse(fs.readFileSync(to('world.json'),'utf8'));
  assert.deepEqual(JSON.parse(orig.match(/id="world" type="application\/json">([^]*?)<\/script>/)[1]).choices,[w]);
  const audit=require('../my/scripts/audit_v07.cjs');
  assert.deepEqual(audit(w),{places:4,rooms:3});
  w.places[0].stop=w.places[0].at;assert.throws(()=>audit(w),/No walkable/);
  run();assert.equal(orig,html());
  run(['--gallery',to('gallery.html')],2);assert.ok(!fs.existsSync(to('gallery.html')));
  for(let i=0;i<7;i++)data.memories.push({...first,id:'extra'+i});
  write();assert.match(run([],2),/1 to 10/);assert.equal(orig,html());
});
