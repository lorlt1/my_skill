'use strict';

const $ = id => document.getElementById(id);
const world = JSON.parse($('world-data').textContent);
const assets = JSON.parse($('world-assets').textContent);
const labels = {'pixel-world':'Pixel World','storybook-world':'Storybook World','miniature-world':'Miniature World','future-world':'Future World','nature-world':'Nature World','paper-world':'Paper World','ancient-world':'Ancient World','dreamscape-world':'Dreamscape World'};
const provenance = {memory:'记忆片段',future:'未来愿望',fiction:'艺术虚构'};
const key = `my-world:0.1:${world.world_id}`;
const canvas=$('map');
const dialog=$('panel');
const held=new Set();
const directions={w:[0,-1],arrowup:[0,-1],s:[0,1],arrowdown:[0,1],a:[-1,0],arrowleft:[-1,0],d:[1,0],arrowright:[1,0]};
const lookup = items => new Map(items.map(item=>[item.id,item]));
const landmarks=lookup(world.landmarks);
const memories=lookup(world.memories);
const collectibles=lookup(world.collectibles);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const pad=$('joystick');
let state;
let storageError=false;
try { state=MyLogic.restore(world,JSON.parse(localStorage.getItem(key))); }
catch { state=MyLogic.create(world); storageError=true; }
let analog=[0,0], pointer=null, facing='down', near=null, selectedRegion=null;
let zoom=1, visual, dirty=false, lastSave=0, lastTime=0;
const speed=Math.min(world.world_size.width,world.world_size.height)*.21;

function save() {
  if (!dirty) return;
  try { localStorage.setItem(key,JSON.stringify(state)); storageError=false; }
  catch { storageError=true; }
  dirty=false;
  $('saveStatus').textContent=storageError?'此浏览器暂无法保存进度。':'进度保存在当前浏览器。';
}

function resetInput() {
  held.clear(); analog=[0,0]; pointer=null;
  $('stick').style.removeProperty('--jx'); $('stick').style.removeProperty('--jy');
}

function refreshLog() {
  $('memoryCount').textContent=`${state.seen.length} / ${world.memories.length}`;
  $('collectCount').textContent=`${state.collected.length} / ${world.collectibles.length}`;
  $('progress').max=world.memories.length||1;
  $('progress').value=state.seen.length;
  const rewards=state.collected.map(id=>{
    const row=document.createElement('li');row.className='earned';row.textContent=collectibles.get(id).name;return row;
  });
  const read=state.seen.map(id=>{
    const row=document.createElement('li');
    const button=document.createElement('button');button.type='button';button.textContent=memories.get(id).title;
    button.addEventListener('click',()=>{
      const point=world.interaction_points.find(p=>p.memory_id===id);
      show(point);
    });
    row.append(button);return row;
  });
  const empty = label => {const row=document.createElement('li');row.textContent=label;return row;};
  $('collection').replaceChildren(...(rewards.length?rewards:[empty('尚未发现收藏品')]));
  $('journal').replaceChildren(...(read.length?read:[empty('走近地标以解锁记忆')]));
}

function show(point) {
  if (!point || dialog.open) return;
  const memory=memories.get(point.memory_id);
  const landmark=landmarks.get(point.landmark_id);
  const reward=state.collected.includes(point.collectible_id)?collectibles.get(point.collectible_id):null;
  $('memoryKind').textContent=provenance[memory?.kind]||'地标';
  $('panelTitle').textContent=memory?.title||landmark.name;
  $('landmarkText').textContent=landmark.description;
  $('memoryText').textContent=memory?.text||'';
  $('reward').hidden=!reward;
  $('rewardName').textContent=reward?.name||'';
  $('rewardText').textContent=reward?.description||'';
  resetInput();
  dialog.showModal();
}

function activate() {
  if (!visual || !near || dialog.open) return;
  const point=MyLogic.open(world,state,near.id);
  if (!point) return;
  dirty=true; save(); show(point); refreshLog();
}

function movement() {
  let [x,y]=analog;
  for (const k of held) { x+=directions[k][0]; y+=directions[k][1]; }
  const length=Math.max(1,Math.hypot(x,y));
  return [x/length,y/length];
}

function frame(time) {
  const dt=lastTime?Math.min((time-lastTime)/1000,.04):0;
  lastTime=time;
  const [dx,dy]=dialog.open?[0,0]:movement();
  let moving=false;
  if (dx || dy) {
    facing=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');
    moving=MyLogic.move(world,state,dx*speed*dt,dy*speed*dt);
    if (moving) dirty=true;
  }
  if (dirty && time-lastSave>350) {lastSave=time;save();}
  const next=MyLogic.nearby(world,state);
  if (next?.id!==near?.id || !$('hint').dataset.ready) {
    near=next;
    $('hint').dataset.ready='1';
    $('interact').disabled=!near;
    $('hint').textContent=near?`已靠近「${landmarks.get(near.landmark_id).name}」`:'沿着地面标记寻找记忆。';
  }
  const region=world.regions.find(area=>MyLogic.contains([state.x,state.y],area.area));
  if (region?.id!==selectedRegion?.id) {
    selectedRegion=region;
    $('region').hidden=!region;
    $('region').textContent=region?`${region.name}${region.kind==='future'?' · 未来区域':''}`:'';
  }
  canvas.dataset.x=state.x.toFixed(2);
  canvas.dataset.y=state.y.toFixed(2);
  canvas.dataset.zoom=zoom.toFixed(2);
  visual.paint(state,zoom,facing,moving,time,near,reduced);
  requestAnimationFrame(frame);
}

function steer(event) {
  const r=pad.getBoundingClientRect();
  const x=(event.clientX-r.left-r.width/2)/(r.width*.31);
  const y=(event.clientY-r.top-r.height/2)/(r.height*.31);
  const length=Math.max(1,Math.hypot(x,y));
  analog=[x/length,y/length];
  $('stick').style.setProperty('--jx',`${analog[0]*r.width*.27}px`);
  $('stick').style.setProperty('--jy',`${analog[1]*r.height*.27}px`);
}

function changeZoom(delta) {
  zoom=Math.max(.82,Math.min(2.25,zoom+delta));
  $('zoomOut').disabled=zoom<=.82;
  $('zoomIn').disabled=zoom>=2.25;
}

window.addEventListener('keydown',e=>{
  if (dialog.open||e.ctrlKey||e.altKey||e.metaKey||e.isComposing) return;
  const pressed=e.key.toLowerCase();
  if (Object.hasOwn(directions,pressed)) { e.preventDefault();held.add(pressed); }
  if (pressed==='e'&&!e.repeat) activate();
  if ((pressed==='+'||pressed==='=')&&!e.repeat) changeZoom(.2);
  if (pressed==='-'&&!e.repeat) changeZoom(-.2);
});
window.addEventListener('keyup',e=>held.delete(e.key.toLowerCase()));
window.addEventListener('blur',()=>{resetInput();save();});
window.addEventListener('pagehide',save);
document.addEventListener('visibilitychange',()=>{if(document.hidden){resetInput();save();}});
pad.addEventListener('pointerdown',e=>{if(e.button!==0||pointer!==null)return;pointer=e.pointerId;pad.setPointerCapture(pointer);steer(e);});
pad.addEventListener('pointermove',e=>{if(e.pointerId===pointer)steer(e);});
for (const name of ['pointerup','pointercancel','lostpointercapture']) pad.addEventListener(name,e=>{if(e.pointerId===pointer)resetInput();});
$('zoomOut').addEventListener('click',()=>changeZoom(-.2));
$('zoomIn').addEventListener('click',()=>changeZoom(.2));
$('interact').addEventListener('click',activate);
canvas.addEventListener('click',e=>{
  if(!near||!visual)return;
  const box=canvas.getBoundingClientRect();
  const [x,y]=visual.worldAt(e.clientX-box.left,e.clientY-box.top);
  if(Math.hypot(x-near.point[0],y-near.point[1])<32)activate();
});

document.title=`${world.world_name} · My`;
$('title').textContent=world.world_name;
$('theme').textContent=world.theme;
$('style').textContent=labels[world.style]||world.style;
$('saveStatus').textContent=storageError?'此浏览器暂无法保存进度。':'进度保存在当前浏览器。';
refreshLog();
MyVisual.create(canvas,world,assets).then(renderer=>{
  visual=renderer;
  renderer.resize();
  new ResizeObserver(renderer.resize).observe($('view'));
  $('loading').hidden=true;
  canvas.dataset.ready='true';
  requestAnimationFrame(frame);
}).catch(error=>{$('loading').textContent=error.message;});
