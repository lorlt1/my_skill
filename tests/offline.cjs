'use strict';
// Run on Windows with Edge. Other Chromium builds can use MY_TEST_BROWSER.
const {spawnSync}=require('node:child_process');
const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const assert=require('node:assert/strict');
const browser=process.env.MY_TEST_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const orig=fs.readFileSync(path.resolve(__dirname,'../rain-corner/RainCorner.html'),'utf8');
const test=String.raw`
<script>
function check(cond,what){if(!cond)throw Error(what)}
function settle(){
  for(let i=0;i<220;i++)tick(.03);
  check(!route.length,'route did not finish');frame(last+16);
}
function exercise(){
  check(canvas.dataset.ready==='true'&&gl.getError()===0,'WebGL boot');
  if(stage===3){
    check(!inside(),'saved outside');book();
    check($('text').textContent.includes(W.story[2].text),'journal');
    return 'restored';
  }
  check(stage===0,'fresh');
  check(!Street.free(-4,2.58)&&!Street.free(-1.6,-1.62)&&!Street.free(1.4,.1),'rail counter glass');
  check(!Street.line(-3.3,2,-3.3,3.1)&&Street.line(0,1,0,-1),'rail and door');
  check(!Street.free(-2.42,.68)&&!Street.free(6.1,0),'cat and edge');
  const start=view.yaw;
  const obj={x:100,y:95,d:0}; pointers.set(8,obj);
  canvas.onpointermove({clientX:130,clientY:117,pointerId:8}); pointers.clear();
  check(view.yaw!==start,'rotation');
  canvas.dispatchEvent(new WheelEvent('wheel',{deltaY:-90}));
  check(zoom>1,'zoom');
  const [a,b]=ground(...project(1.5,0,2.5));
  check(Math.hypot(a-1.5,b-2.5)<.001,'projection');
  home();settle();
  const [x,y]=project(.25,0,3.85);
  pointers.set(9,{x,y,d:0});canvas.onpointerup({pointerId:9,clientX:x,clientY:y});
  check(explore&&route.length,'tap ground');
  dispatchEvent(new KeyboardEvent('keydown',{code:'KeyD'}));tick(.03);
  dispatchEvent(new KeyboardEvent('keyup',{code:'KeyD'}));check(!route.length,'cancel');
  for(let i=0;i<3;i++){
    action.click();settle();check(near()&&inside()===(i===1),'approach '+i);
    action.click();check(stage===i+1&&note.open,'interaction '+i);
    $('next').click();settle();
  }
  check(localStorage.getItem(key)==='3'&&gl.getError()===0,'save and draw');
  return 'complete';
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
        '--window-size='+(mobile?'520,844':'1280,800'),'--virtual-time-budget=800','--dump-dom',file],
        {windowsHide:true,encoding:'utf8',timeout:30000,maxBuffer:2e6});
      const result=p.stdout?.match(/<body data-result="([^"]+)"/)?.[1];
      assert.equal(result,expected,result||p.error?.message||p.stderr?.slice(-600));
      console.log(mobile?'390x844 viewport':'desktop',result);
    }
  }finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:6,retryDelay:160})}
}
