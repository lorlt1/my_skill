'use strict';
// Run on Windows with Edge. Other Chromium builds can use MY_TEST_BROWSER.
const {spawnSync}=require('node:child_process');
const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const assert=require('node:assert/strict');
const browser=process.env.MY_TEST_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const orig=fs.readFileSync(path.resolve(__dirname,'../MyWorlds.html'),'utf8');
const test=String.raw`
<script>
function check(cond,what){if(!cond)throw Error(what)}
function exercise(){
  check(canvas.dataset.ready==='true'&&gl.getError()===0,'boot');
  const restored=visited.size!==0;
  for(const [i,land] of ['ridge','coast','grove'].entries()){
    $('worlds').children[i].click();
    check(scene.terrain===land,'wrong terrain');
    const n=scene.places.length;
    check(visited.size===(restored?n:0),'per-world storage');
    labels();
    check(labels.rects.length===n,'labels missing');
    for(const hit of labels.rects){
      check(hit.u-hit.w/2>=0&&hit.u+hit.w/2<=width&&hit.v>=0&&hit.v<height,'offscreen');
    }
    const a=view.yaw;
    dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowRight'}));
    check(view.yaw!==a,'rotate');
    $('plus').click();check(zoom>1,'zoom');$('reset').click();
    $('hide').click();check(quiet,'hide');focusAt(10,10);check(!quiet,'show');
    if(!restored){
      for(let j=0;j<n;j++){
        if(j===0)go.click();
        else {
          labels();
          const {u,v}=labels.rects.find(p=>p.i===j);
          focusAt(u,v);
        }
        for(let k=0;k<250&&route.length;k++)walk(.04);
        check(note.open&&current===j,'arrival '+j);
        check($('story').textContent===scene.places[j].caption,'caption');
        if(scene.places[j].kind==='goal')check($('kind').textContent.includes('未来愿望'),'goal');
        $('close').click();
      }
    }
    check(visited.size===n,'missing visit');beginFrame(1);draw('town');animated(1);labels();
    check(gl.getError()===0,'WebGL error');
  }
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
        '--window-size='+(mobile?'520,844':'1280,800'),'--virtual-time-budget=350','--dump-dom',file],
        {windowsHide:true,encoding:'utf8',timeout:50000,maxBuffer:2e6});
      const result=p.stdout?.match(/<body[^>]* data-result="([^"]+)"/)?.[1];
      assert.equal(result,expected,result||p.error?.message||p.stderr?.slice(-600));
      console.log(mobile?'390x844 viewport':'desktop',result);
    }
  }finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:6,retryDelay:160})}
}
