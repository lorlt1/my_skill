'use strict';
// Run on Windows with Edge. Other Chromium builds can use MY_TEST_BROWSER.
const {spawnSync}=require('node:child_process');
const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const assert=require('node:assert/strict');
const browser=process.env.MY_TEST_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const orig=fs.readFileSync(path.resolve(__dirname,'../MyWorlds-V08.html'),'utf8');
// Generate a full chapter as well, covering the three motifs absent from the gallery.
const fixture=spawnSync('python',['-B','-c',`
import sys,json
sys.path.insert(0,sys.argv[1])
import build_v08 as b
cards=[dict(id='stop'+str(i),kind='experience',caption='Story',source='test',share=True,motif=motif)
       for i,motif in enumerate(['music','home','keepsake','school','library','studio','post','photo','greenhouse','lab'])]
print(json.dumps(b.design(dict(world_id='full',title='Full chapter',landscape='courtyard',fictional=True,schema_version='0.8',memories=cards))['scene']))
`,path.resolve(__dirname,'../my/scripts')],{encoding:'utf8'});
assert.equal(fixture.status,0,fixture.stderr);
const test=String.raw`
<script>
function check(cond,what){if(!cond)throw Error(what)}
function exercise(){
  // Exercise drives its own deterministic clock. Each paint must not start another animation loop.
  window.requestAnimationFrame=()=>0;
  const modes=new Set();
  function doActivity(p,variant){
    check(note.open&&activity.phase==='play'&&!visited.has(p.id),'visit is not completion');
    const a=activity, controls=$('controls').children;
    modes.add(a.mode);
    function slide(n){slider.value=n;slider.dispatchEvent(new Event('input'))}
    switch(a.mode){
      case 'polish':slide(100);slide(0);slide(100);break;
      case 'develop':case 'raise':slide(100);break;
      case 'stamp':case 'tune':
        check(controls[0].disabled,'invalid alignment');slide(70);controls[0].click();break;
      case 'aim':
        controls[0].click();check(a===activity,'miss should not win');
        controls[1].click();for(let j=0;j<200&&a===activity;j++){
          playTick(.04);if(a.x>.64)controls[0].click();
        }break;
      case 'water':
        controls[2].click();controls[2].click();controls[0].click();
        check(a===activity,'duplicate water');controls[1].click();break;
      case 'wait':
        controls[0].dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}));
        for(let j=0;j<42;j++)playTick(.04);break;
      case 'rhythm':
        $('sound').checked=false;controls[1].click();check(!a.step,'wrong key counted');
        a.pattern.forEach(i=>controls[i].click());break;
      default:throw Error('missing mechanic');
    }
    check(activity.phase==='choose'&&!visited.has(p.id),'choice pending '+p.id);
    $('choices').children[variant].click();
    check(visited.get(p.id)===variant&&activity.phase==='done','completed '+p.id);
    check($('token').textContent.includes(p.encounter.options[variant]),'wrong finish');
    check($('story').textContent===p.caption,'caption');
    if(p.kind==='goal')check($('hint').textContent.includes('想象'),'goal as preview');
  }
  check(canvas.dataset.ready==='true'&&gl.getError()===0,'boot');
  const restored=visited.size!==0;
  let rooms=0,stops=0;
  function settle(){
    for(let k=0;k<650&&route.length;k++)walk(.04);
    check(!route.length,'stuck');update();
  }
  function paint(){
    frame(1);check(gl.getError()===0,'WebGL');
  }
  for(const [i,land] of ['ridge','coast','grove'].entries()){
    worldList.children[i].click();
    check(scene.terrain===land,'wrong terrain');
    const n=scene.places.length;
    check(visited.size===(restored?n:0),'per-world storage');
    paint();check(tagHits.length===n,'labels missing');
    for(const hit of tagHits){
      check(hit.u-hit.w/2>=0&&hit.u+hit.w/2<=width&&hit.v>=0&&hit.v<height,'offscreen');
    }
    navigate(scene.places[0].stop);
    dispatchEvent(new KeyboardEvent('keydown',{code:'KeyD'}));walk(.03);
    dispatchEvent(new KeyboardEvent('keyup',{code:'KeyD'}));
    check(!route.length&&zoom>1&&space.free(...player),'manual override');
    $('reset').click();$('plus').click();check(zoom>1,'zoom');$('reset').click();
    $('hide').click();check(quiet,'hide');focusAt(10,10);check(!quiet,'show');
    if(restored){
      scene.places.forEach((p,k)=>check(visited.get(p.id)===k%2,'option not restored'));
      visit(0);settle();if(room){examine();settle()}
      check(activity.phase==='again','reloaded first impression');
      $('close').click();if(room)exitRoom();
    }else{
      for(let j=0;j<n;j++){
        const p=scene.places[j];
        paint();
        const hit=tagHits.find(r=>r.i===j);
        check(hit,'missing tag '+j);focusAt(hit.u,hit.v);settle();stops++;
        if(p.room){
          check(room===p.room&&!note.open,'entry '+p.id);
          paint();rooms++;
          if(j===0)go.click();
          else {const h=tagHits.find(r=>r.i===-1);focusAt(h.u,h.v)}
          settle();
        }
        check(note.open&&current===j,'arrival '+p.id);
        if(j===0){
          $('dismiss').click();check(!visited.size,'cancel recorded');
          if(room)examine();else visit(j);
          settle();
        }
        if(p.encounter.echo&&visited.has(p.encounter.echo.from))check($('speech').textContent.includes(p.encounter.echo.line),'cross-place response');
        doActivity(p,j%2);
        $('close').click();
        if(room)examine();else visit(j);settle();
        check(activity.phase==='again'&&$('speech').textContent.includes(p.encounter.again),'return visit');
        $('redo').click();check(activity.phase==='play'&&visited.get(p.id)===j%2,'redo overwrote visit');
        if(p.kind==='goal')check($('kind').textContent.includes('未来愿望'),'goal');
        $('close').click();paint();
        if(p.room){
          $('leave').click();settle();
          check(!room&&dist(player,p.stop)<.02,'exit '+p.id);
        }
      }
    }
    check(visited.size===n,'missing visit');paint();
  }
  if(!restored)check(rooms===9&&stops===13,'counts '+rooms+' / '+stops);
  W.choices.push(${fixture.stdout.trim()});
  selectScene(3);paint();check(tagHits.length===10,'full chapter tags');
  if(!restored){
    for(let j=0;j<10;j++){
      paint();
      const hit=tagHits.find(r=>r.i===j);
      check(hit,'missing courtyard tag '+j);
      for(const h of tagHits)if(h.i!==j)check(Math.abs(hit.u-h.u)>(h.w+hit.w)*.5||Math.abs(hit.v-h.v)>=23,'overlapping labels');
      focusAt(hit.u,hit.v);settle();check(room===scene.places[j].room,'wrong interior '+j);
      paint();examine();settle();check(note.open,'no interaction');doActivity(scene.places[j],1);$('close').click();
      paint();dispatchEvent(new KeyboardEvent('keydown',{code:'Escape'}));check(!room,'Esc exit');
    }
  }
  check(visited.size===10,'full chapter progress');
  if(!restored)check(modes.size===9,'mechanics '+[...modes]);
  selectScene(0);check(visited.size===4,'world switching');
  const other=JSON.parse(JSON.stringify(scene));other.world_id='no-storage';
  W.choices.push(other);
  Object.defineProperty(window,'localStorage',{configurable:true,get(){throw Error('blocked')}});
  selectScene(4);check(transient,'transient indicator');
  visit(0);settle();examine();settle();doActivity(scene.places[0],1);$('close').click();
  selectScene(2);selectScene(4);check(visited.get(scene.places[0].id)===1,'transient session');
  return restored?'restored':'complete';
}
try{document.body.dataset.result=exercise()}catch(e){document.body.dataset.result=e.message}
</script>`;
for(const mobile of [false,true]){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'my-webgl-'));
  const file=path.join(dir,'test.html');
  if(mobile){
    fs.writeFileSync(path.join(dir,'scene.html'),orig+test+
      '<script>parent.postMessage(document.body.dataset.result,"*")</script>');
    fs.writeFileSync(file,'<!doctype html><body><script>onmessage=e=>document.body.dataset.result=e.data</script>'+
      '<iframe width="390" height="844" src="scene.html"></iframe>');
  }else fs.writeFileSync(file,orig+test);
  try{
    for(const expected of ['complete','restored']){
      const p=spawnSync(browser,['--headless=new','--edge-skip-compat-layer-relaunch','--no-first-run','--disable-background-networking',
        '--enable-unsafe-swiftshader','--use-angle=swiftshader','--user-data-dir='+path.join(dir,'profile'),
        '--window-size='+(mobile?'520,844':'1280,800'),'--virtual-time-budget=50','--dump-dom',file],
        {windowsHide:true,encoding:'utf8',timeout:90000,maxBuffer:2e6});
      const result=p.stdout?.match(/<body[^>]* data-result="([^"]+)"/)?.[1];
      assert.equal(result,expected,result||p.error?.message||p.stderr?.slice(-600));
      console.log(mobile?'390x844 viewport':'desktop',result);
    }
  }finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:6,retryDelay:160})}
}
