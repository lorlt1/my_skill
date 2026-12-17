'use strict';

const $ = id => document.getElementById(id);
const rootWorld = JSON.parse($('world-data').textContent);
const selectedStyle = typeof MyStyle==='undefined'?null:MyStyle;
if(selectedStyle) {
  document.documentElement.dataset.style=selectedStyle.profile.style_id;
  if(selectedStyle.usesPaintedActors) selectedStyle.useTheme(document.documentElement);
}
const scenes = MyScenes.prepare(rootWorld);
const assets = JSON.parse($('world-assets').textContent);
const provenance = {memory: '记忆片段', future: '未来愿望', fiction: '艺术虚构'};
const saveKey = 'my-world:0.3:' + rootWorld.world_id;
const canvas = $('map');
const polished = typeof MyPolish !== 'undefined';
const modernActions = typeof MyActions !== 'undefined' ? MyActions : null;
const dialog = $('panel');
const chooser = $('targetsPanel');
const pad = $('joystick');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const held = new Set();
const directions = new Map(Object.entries({
  w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1],
  a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0]
}));
const options = {animations: !motion.matches, debug: new URLSearchParams(location.search).get('debug') === '1'};
const speed = 215;
const minZoom = .82;
const maxZoom = 2.25;

let previous, storageError = false;
try {
  previous=JSON.parse(localStorage.getItem(saveKey) || localStorage.getItem('my-world:0.2:' + rootWorld.world_id));
} catch { storageError=true; }
const state=MyScenes.create(scenes,rootWorld,previous);
let world=state.world;
const prefs=previous?.preferences??{};
const volume=(v,f)=>typeof v==='number'&&v>=0&&v<=1?v:f;
const defaultSpeed=rootWorld.time_cycle?.speed??1;
const clockSpeeds=[...new Set([.25,1,4,12,defaultSpeed])].sort((a,b)=>a-b);
if(![.25,1,4,12].includes(defaultSpeed)) $('clockSpeed').add(new Option(`${defaultSpeed}×`,defaultSpeed));
const settings={
  cycle:typeof prefs.cycle==='boolean'?prefs.cycle:rootWorld.time_cycle?.enabled!==false,
  speed:clockSpeeds.includes(prefs.speed)?prefs.speed:defaultSpeed,
  fixedHour:[0,6,12,18].includes(prefs.fixedHour)?prefs.fixedHour:null,
  weather:['auto','clear','cloud','rain','fog'].includes(prefs.weather)?prefs.weather:'auto',
  animations:prefs.animations!==false&&!motion.matches, low:prefs.low===true, muted:true,
  master:volume(prefs.master,.6), ambience:volume(prefs.ambience,.65), footsteps:volume(prefs.footsteps,.5)
};
const environment=MyEnvironment.create(rootWorld,settings,previous?.clock);
let atmosphere=environment.frame(world);
const sound=MyAudio.create();

let visual, near, region, shownPanel;
let analog = [0, 0], pointer = null, facing = 'down';
let zoom = 1, lastTime = 0, lastSave = 0, dirty = false;
let wantsAnimations=prefs.animations!==false, noticeExpiry, switching=false, clean=false, lastAwareness=0;
let route=[], nearbyActions=[], runningTouch=false, runningKey=false, routeRequest=null;

function cancelRoute() {
  routeRequest=null;
  if(route.length) route=[];
  if(canvas.dataset.navigating!=='false') canvas.dataset.navigating='false';
}

function saveStatus() {
  $('saveStatus').textContent = storageError ? '此浏览器暂无法保存进度。' : '进度保存在当前浏览器。';
}

function save() {
  if (!dirty) return;
  try {
    localStorage.setItem(saveKey, JSON.stringify({...MyScenes.serialize(state),clock:environment.serialize?.(),preferences:{...settings,animations:wantsAnimations,muted:true}}));
    storageError = false;
  } catch {
    storageError = true;
  }
  dirty = false;
  saveStatus();
}

function notice(message) {
  const node = $('notice');
  node.textContent = message;
  node.hidden = false;
  clearTimeout(noticeExpiry);
  noticeExpiry = setTimeout(() => { node.hidden = true; }, 2600);
}

function releaseStick() {
  const captured = pointer;
  pointer = null;
  analog = [0, 0];
  if (captured !== null && pad.hasPointerCapture(captured)) pad.releasePointerCapture(captured);
  $('stick').style.removeProperty('--jx');
  $('stick').style.removeProperty('--jy');
}

function resetInput() {
  held.clear();
  releaseStick();
  runningKey=false;
  cancelRoute();
}

function refreshLog() {
  let memories=0, objects=0, read=[], finds=[];
  const row=text=>{const li=document.createElement('li');li.textContent=text;return li;};
  for(const [id,{world:scene}] of scenes) {
    memories+=scene.memories.length; objects+=scene.collectibles.length;
    const progress=state.journal[id];
    for(const item of scene.memories) if(progress?.seen.includes(item.id)) {
      const button=document.createElement('button');button.type='button';button.textContent=item.title;
      button.addEventListener('click',()=>show(scene.interaction_points.find(p=>p.memory_id===item.id),scene,id));
      const itemRow=row('');itemRow.append(button);read.push(itemRow);
    }
    for(const item of scene.collectibles) if(progress?.collected.includes(item.id)) {
      const itemRow=row(polished?'':item.name);itemRow.className='earned';
      if(polished) {
        const button=document.createElement('button');button.type='button';button.textContent=item.name;
        button.addEventListener('click',()=>openPanel('收藏品',item.name,scene.world_name,item.description,null));
        itemRow.append(button);
      }
      finds.push(itemRow);
    }
  }
  $('memoryCount').textContent=read.length+' / '+memories;
  $('collectCount').textContent=finds.length+' / '+objects;
  $('progress').max=memories||1;$('progress').value=read.length;
  $('collection').replaceChildren(...(finds.length?finds:[row('尚未发现收藏品')]));
  $('journal').replaceChildren(...(read.length?read:[row('走近地标以解锁记忆')]));
}

function setHudPanel(next) {
  const panels = [['folio', 'journalToggle'], ['settings', 'settingsToggle']];
  let focusTarget;
  for (const [id, buttonId] of panels) {
    const isOpen = id === next;
    $(id).hidden = !isOpen;
    $(buttonId).setAttribute('aria-expanded', isOpen);
    if (id === shownPanel && !next) focusTarget = $(buttonId);
    if (isOpen) focusTarget = $(id).querySelector('button');
  }
  shownPanel = next;
  resetInput();
  focusTarget?.focus({preventScroll: true});
}

function openPanel(kind,title,detail,text,reward) {
  $('memoryKind').textContent=kind;
  $('panelTitle').textContent=title;
  $('landmarkText').textContent=detail??'';
  $('memoryText').textContent=text??'';
  $('reward').hidden=!reward;
  $('rewardName').textContent=reward?.name||'';
  $('rewardText').textContent=reward?.description||'';
  resetInput();
  dialog.showModal();
}

function show(point,scene=world,id=state.scene_id) {
  if(!point||dialog.open) return;
  const memory=scene.memories.find(item=>item.id===point.memory_id);
  const landmark=scene.landmarks.find(item=>item.id===point.landmark_id);
  const item=scene.props?.find(obj=>obj.spot_id===point.id);
  const reward=state.journal[id]?.collected.includes(point.collectible_id)
    ? scene.collectibles.find(item=>item.id===point.collectible_id):null;
  openPanel(provenance[memory?.kind]||'地标',memory?.title||landmark?.name||'探索',item?.description||landmark?.description||'',memory?.text||'',reward);
}

async function enter(transition) {
  const target=scenes.get(transition.to_scene);
  if(!target||switching) return;
  switching=true;
  state.pose=null;
  resetInput();
  $('sceneFade').classList.add('active');
  try {
    const delay=new Promise(resolve=>setTimeout(resolve,motion.matches?0:155));
    const [renderer]=await Promise.all([MyVisual.create(canvas,target.world,assets),delay]);
    if(!MyScenes.switch(state,transition)) return;
    world=state.world;
    visual=renderer;
    near=region=null;
    $('hint').dataset.ready='';
    minimap=createMinimap();
    resize();
    updatePosition();
    dirty=true;save();
    canvas.focus({preventScroll:true});
  } catch { notice('这个场景暂时无法载入。'); }
  finally {
    switching=false;lastTime=0;
    $('sceneFade').classList.remove('active');
  }
}

function activate() {
  if(!visual||!near||dialog.open||chooser.open||switching) return;
  if(modernActions) {
    choose(modernActions.nearby(state));
    return;
  }
  if(shownPanel) setHudPanel(null);
  if(near.kind==='transition') {enter(near.item);return;}
  if(near.kind==='prop') {openPanel('场景物件',near.item.name,'',near.item.description,null);return;}
  if(near.kind==='entity') {
    const line=MyScenes.dialogueFor(near.item,atmosphere.period);
    if(line) openPanel('场景角色',near.item.name,'',line,null);
    return;
  }
  const point=MyScenes.open(state,near.item);
  if(point) {dirty=true;save();show(point);refreshLog();minimap.paint();}
}

function choose(items) {
  if(!items.length) return;
  if(shownPanel) setHudPanel(null);
  resetInput();
  if(items.length===1) {useAction(items[0].key);return;}
  $('targetsList').replaceChildren(...items.map(item=>{
    const button=document.createElement('button');button.type='button';button.className='option';
    button.textContent=`${modernActions.labels[item.type]} · ${item.name}`;
    button.addEventListener('click',()=>{chooser.close();useAction(item.key);});
    return button;
  }));
  chooser.showModal();
}

function useAction(key) {
  const result=modernActions.use(state,key,atmosphere.period);
  if(!result) return;
  const {item}=result;
  if(result.kind==='transition') {enter(result.portal);return;}
  if(result.kind==='pose') {state.pose=result.pose;notice(result.text);canvas.focus({preventScroll:true});return;}
  if(result.kind==='memory'||result.kind==='collect') {dirty=true;save();refreshLog();minimap.paint();}
  if(result.kind==='memory') show(result.spot);
  else if(result.kind==='collect') openPanel('拾取收藏',result.reward.name,item.name,result.text,result.reward);
  else openPanel(result.label,item.name,'',result.text,null);
  updatePosition();
}

function updatePosition() {
  nearbyActions=modernActions?.nearby(state)??[];
  if(modernActions) options.availableDoors=new Set(nearbyActions.flatMap(item=>item.portal?[item.portal.id]:[]));
  options.actionMarks=modernActions?.targets(state).filter(item=>item.key.startsWith('authored/')&&!item.actor&&!item.portal&&!item.spot);
  const next=modernActions?nearbyActions[0]:MyScenes.resolve(state);
  const signature=modernActions?nearbyActions.map(item=>item.key).join('|'):`${next?.kind}/${next?.id}`;
  if($('hint').dataset.signature!==signature||!$('hint').dataset.ready) {
    const object=next?.kind==='memory'&&world.props?.find(item=>item.spot_id===next.item.id);
    const name=modernActions?next?.name:next?.kind==='memory'?object?.name||world.landmarks.find(i=>i.id===next.item.landmark_id)?.name:next?.item.name;
    const label={memory:object?'查看物件':'查看记忆',prop:'查看物件',entity:'交谈',transition:'进出建筑'};
    const action=modernActions?(nearbyActions.length>1?'选择互动':modernActions.labels[next?.type]):label[next?.kind];
    $('interact').disabled=!next;
    $('interact').firstChild.nodeValue=(action||'互动')+' ';
    $('hint').dataset.signature=signature;$('hint').dataset.ready='1';
    $('hint').textContent=nearbyActions.length>1?`${nearbyActions.length} 处可互动`:name||'沿着路寻找记忆。';
  }
  near=next;
  const nextRegion=world.regions.find(item=>MyLogic.contains([state.x,state.y],item.area));
  if(nextRegion?.id!==region?.id||canvas.dataset.scene!==state.scene_id) {
    region=nextRegion;
    $('region').hidden=!region&&state.scene_id==='outside';
    $('region').textContent=region?.name||world.world_name;
  }
  canvas.dataset.x=state.x.toFixed(2);
  canvas.dataset.y=state.y.toFixed(2);
  canvas.dataset.scene=state.scene_id;
}

function createMinimap() {
  const map = $('minimap');
  const context = map.getContext('2d');
  const base = document.createElement('canvas');
  const bg = base.getContext('2d');
  const {width: worldWidth, height: worldHeight} = world.world_size;
  const colors = ['#425c41', '#526244', '#385851', '#666449', '#42505c', '#525644'];
  const terrainColors = {water: '#365f6b', cliff: '#4a544c', rail: '#52483f'};
  let width = 0, height = 0, dpr = 1, scale = 1, left = 0, top = 0;
  let lastPaint;

  function polygon(points, color) {
    if (!Array.isArray(points) || points.length < 3) return;
    bg.beginPath();
    for (const [x, y] of points) bg.lineTo(x, y);
    bg.closePath();
    bg.fillStyle = color;
    bg.fill();
  }

  function resize() {
    width = map.clientWidth;
    height = map.clientHeight;
    if (!width || !height) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    base.width = map.width = Math.round(width * dpr);
    base.height = map.height = Math.round(height * dpr);
    lastPaint = null;
    scale = Math.min((width - 12) / worldWidth, (height - 10) / worldHeight);
    left = (width - worldWidth * scale) / 2;
    top = (height - worldHeight * scale) / 2;
    bg.setTransform(dpr, 0, 0, dpr, 0, 0);
    bg.fillStyle = '#21342d';
    bg.fillRect(0, 0, width, height);
    bg.fillStyle = '#2e493c';
    bg.fillRect(left, top, worldWidth * scale, worldHeight * scale);
    bg.translate(left, top);
    bg.scale(scale, scale);
    if(polished) {
      bg.save();
      bg.fillStyle='#344d40';bg.fillRect(0,0,worldWidth,worldHeight);
      visual?.paintMap(bg);
      bg.fillStyle='#16282075';bg.fillRect(0,0,worldWidth,worldHeight);
      bg.globalAlpha=.6;
    }
    if(!polished) {
    for (const [index, region] of world.regions.entries()) polygon(region.area, colors[index % colors.length]);
    for (const area of world.walkable_areas) polygon(area, '#aa9367');
    }
    bg.lineCap = 'round';
    bg.lineJoin = 'round';
    for (const path of world.paths) {
      bg.beginPath();
      for (const [x, y] of path.points) bg.lineTo(x, y);
      bg.lineWidth = Math.max(1 / scale, path.width * .68);
      bg.strokeStyle = path.kind === 'bridge' ? '#e5b77b' : '#c2ab7c';
      bg.stroke();
    }
    if(!polished) {
    for (const area of world.collision_areas) polygon(area, '#263b33');
    for (const mask of world.terrain_masks) {
      const color = Object.hasOwn(terrainColors, mask.kind) ? terrainColors[mask.kind] : '#354942';
      polygon(MyGeometry.polygon(mask.shape), color);
    }
    } else bg.restore();
    bg.setTransform(dpr, 0, 0, dpr, 0, 0);
    bg.strokeStyle = '#c1af7e40';
    bg.strokeRect(left, top, worldWidth * scale, worldHeight * scale);
    if (left >= 12) {
      bg.fillStyle = '#e4d8a8';
      bg.beginPath();
      bg.moveTo(8, 6);
      bg.lineTo(11, 14);
      bg.lineTo(8, 12);
      bg.lineTo(5, 14);
      bg.closePath();
      bg.fill();
    }
    paint();
  }

  function paint() {
    if (!width || !height) return;
    const viewport = visual?.getViewport?.();
    const coordinates = [state.x, state.y, viewport?.x, viewport?.y, viewport?.width, viewport?.height];
    const currentPaint = `${coordinates.map(value => Math.round(value * scale * 4)).join('/')}/${state.seen.length}/${state.collected.length}`;
    if (currentPaint === lastPaint) return;
    lastPaint = currentPaint;

    context.setTransform(1, 0, 0, 1, 0, 0);
    context.drawImage(base, 0, 0);
    context.scale(dpr, dpr);
    if (viewport && Number.isFinite(viewport.width) && Number.isFinite(viewport.height)) {
      context.save();
      context.beginPath();
      context.rect(left, top, worldWidth * scale, worldHeight * scale);
      context.clip();
      context.strokeStyle = '#fffae27d';
      context.lineWidth = 1;
      context.strokeRect(left + viewport.x * scale, top + viewport.y * scale, viewport.width * scale, viewport.height * scale);
      context.restore();
    }
    context.lineWidth = 1;
    if(polished) for(const door of scenes.get(state.scene_id).transitions) {
      const x=left+door.point[0]*scale,y=top+door.point[1]*scale;
      context.fillStyle='#172d2b';context.fillRect(x-3,y-3,6,6);
      context.strokeStyle='#a7d5bc';context.strokeRect(x-2,y-2,4,4);
    }
    for (const point of world.interaction_points) {
      const x = left + point.point[0] * scale;
      const y = top + point.point[1] * scale;
      const visited = state.seen.includes(point.memory_id) || state.collected.includes(point.collectible_id);
      const radius = visited ? 3 : 2.2;
      context.beginPath();
      context.moveTo(x, y - radius);
      context.lineTo(x + radius, y);
      context.lineTo(x, y + radius);
      context.lineTo(x - radius, y);
      context.closePath();
      context.fillStyle = visited ? '#ffe5a0' : '#293c35';
      context.strokeStyle = visited ? '#584a2d' : '#eadfba';
      context.fill();
      context.stroke();
    }
    context.beginPath();
    context.arc(left + state.x * scale, top + state.y * scale, 3, 0, Math.PI * 2);
    context.fillStyle = '#fff6da';
    context.strokeStyle = '#1e2925';
    context.lineWidth = 1.4;
    context.fill();
    context.stroke();
  }

  return {resize, paint};
}

let minimap=createMinimap();
function resize() {visual?.resize();minimap.resize();}

function movement() {
  let [x, y] = analog;
  for (const key of held) {
    const [dx, dy] = directions.get(key);
    x += dx;
    y += dy;
  }
  const length = Math.max(1, Math.hypot(x, y));
  return [x / length, y / length];
}

function moveFrame(dt) {
  const [manualX,manualY]=movement();
  if(manualX||manualY) cancelRoute();
  const pace=speed*((runningTouch||runningKey)?1.65:1);
  let moving=false;
  const steps=Math.ceil(dt/.04);
  for(let i=0;i<steps;i++) {
    const target=route[0];
    const [dx,dy]=target?[target[0]-state.x,target[1]-state.y]:[manualX,manualY];
    const length=Math.hypot(dx,dy);
    if(length<.07) {
      if(target) {route.shift();continue;}
      break;
    }
    const distance=pace*dt/steps;
    const fraction=target?Math.min(distance/length,1):distance;
    const moved=MyGeometry.move(world,state,dx*fraction,dy*fraction);
    if(!moved) {cancelRoute();break;}
    facing=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');
    state.pose=null;
    moving=true;
    if(target&&Math.hypot(target[0]-state.x,target[1]-state.y)<.12) route.shift();
  }
  if(!route.length&&!routeRequest) cancelRoute();
  return moving;
}

function frame(time) {
  const dt=lastTime?Math.min((time-lastTime)/1000,.25):0;
  lastTime=time;
  if(switching||document.hidden) {requestAnimationFrame(frame);return;}
  environment.tick(dt,settings);
  atmosphere=environment.frame(world);
  const walking=Boolean(dt&&!dialog.open&&!chooser.open&&!shownPanel&&moveFrame(dt));
  if(walking) dirty=true;
  if(!dialog.open&&!chooser.open) MyScenes.update(state,dt,atmosphere.period);
  if(walking||time-lastAwareness>120) {updatePosition();lastAwareness=time;}
  if(dirty&&time-lastSave>450) {lastSave=time;save();}
  const minute=Math.floor(atmosphere.hour*60);
  const clock=String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0');
  const weatherNames={clear:'晴',cloud:'阴',rain:'雨',fog:'雾'};
  const periods={dawn:'清晨',day:'白昼',dusk:'黄昏',night:'深夜'};
  const label=clock+' · '+periods[atmosphere.period]+' · '+weatherNames[atmosphere.weather];
  if($('moment').textContent!==label) $('moment').textContent=label;
  canvas.dataset.period=atmosphere.period;canvas.dataset.weather=atmosphere.weather;
  options.environment=atmosphere;
  options.entities=state.actors;
  options.doors=scenes.get(state.scene_id).transitions;
  options.route=route;
  options.running=runningTouch||runningKey;
  options.actionTarget=modernActions?near:null;
  options.clean=clean;
  options.drawEntities=(ctx,viewport,layer,playerY,stamp,reduced)=>MyScenes.drawEntities(ctx,state,viewport,atmosphere.period,playerY,stamp,reduced,layer);
  visual.paint(state,zoom,facing,walking,time,near?.item,motion.matches,options);
  minimap.paint();
  const audio=selectedStyle?.profile.audio_profile;
  sound.update(world,state,atmosphere,audio&&selectedStyle.usesPaintedActors
    ? {...settings,ambience:settings.ambience*audio.ambient,footsteps:settings.footsteps*audio.steps} : settings,walking);
  requestAnimationFrame(frame);
}

function steer(event) {
  const rect = pad.getBoundingClientRect();
  const x = (event.clientX - rect.left - rect.width / 2) / (rect.width * .31);
  const y = (event.clientY - rect.top - rect.height / 2) / (rect.height * .31);
  const length = Math.max(1, Math.hypot(x, y));
  analog = Math.hypot(x, y) < .1 ? [0, 0] : [x / length, y / length];
  if(analog[0]||analog[1]) cancelRoute();
  $('stick').style.setProperty('--jx', `${analog[0] * rect.width * .27}px`);
  $('stick').style.setProperty('--jy', `${analog[1] * rect.height * .27}px`);
}

function changeZoom(delta) {
  zoom = Math.round(Math.max(minZoom, Math.min(maxZoom, zoom + delta)) * 100) / 100;
  $('zoomOut').disabled = zoom <= minZoom;
  $('zoomIn').disabled = zoom >= maxZoom;
  canvas.dataset.zoom = zoom.toFixed(2);
}

function refreshAnimations() {
  settings.animations=options.animations=wantsAnimations&&!motion.matches;
  $('animationsToggle').setAttribute('aria-pressed', options.animations);
  $('animationsToggle').disabled = motion.matches;
  $('animationsToggle').title = motion.matches ? '已遵循设备的减少动态效果设置' : '';
}

function toggleDebug() {
  options.debug = !options.debug;
  $('debugToggle').setAttribute('aria-pressed', options.debug);
}

async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.fullscreenEnabled && document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
    else notice('当前的浏览器窗口已用于探索。');
  } catch {
    notice('当前的浏览器窗口已用于探索。');
  }
}

function leaveGame() {
  resetInput();
  lastTime = 0;
  dirty = true;
  save();
}

window.addEventListener('keydown', event => {
  if (dialog.open || chooser.open || event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
  const pressed = event.key.toLowerCase();
  if(modernActions&&pressed==='shift') runningKey=true;
  if (pressed === 'escape' && shownPanel) {
    event.preventDefault();
    setHudPanel(null);
  }
  if (pressed === 'escape' && (routeRequest || route.length)) {
    event.preventDefault();
    cancelRoute();
  }
  if (pressed === 'f2') {
    event.preventDefault();
    if (!event.repeat) toggleDebug();
  }
  if (shownPanel) return;
  if (directions.has(pressed)) {
    event.preventDefault();
    cancelRoute();
    state.pose=null;
    held.add(pressed);
  }
  if (event.repeat) return;
  if (pressed === 'e') activate();
  if (pressed === 'p') toggleClean();
  if (pressed === '+' || pressed === '=') changeZoom(.2);
  if (pressed === '-') changeZoom(-.2);
});
window.addEventListener('keyup', event=>{if(event.key==='Shift') runningKey=false;});
window.addEventListener('keyup', event => held.delete(event.key.toLowerCase()));
window.addEventListener('blur', leaveGame);
window.addEventListener('pagehide', leaveGame);
document.addEventListener('visibilitychange', () => { if (document.hidden) leaveGame(); });
document.addEventListener('fullscreenchange', () => {
  const active = Boolean(document.fullscreenElement);
  const label = active ? '退出全屏' : '全屏';
  $('fullscreen').setAttribute('aria-pressed', active);
  $('fullscreen').setAttribute('aria-label', label);
  $('fullscreen').title = label;
});

pad.addEventListener('pointerdown', event => {
  if (event.button !== 0 || pointer !== null || dialog.open || shownPanel) return;
  pointer = event.pointerId;
  pad.setPointerCapture(pointer);
  steer(event);
});
pad.addEventListener('pointermove', event => { if (event.pointerId === pointer) steer(event); });
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  pad.addEventListener(type, event => { if (event.pointerId === pointer) releaseStick(); });
}

$('zoomOut').addEventListener('click', () => changeZoom(-.2));
$('zoomIn').addEventListener('click', () => changeZoom(.2));
$('interact').addEventListener('click', activate);
$('journalToggle').addEventListener('click', () => setHudPanel(shownPanel === 'folio' ? null : 'folio'));
$('journalClose').addEventListener('click', () => setHudPanel(null));
$('settingsToggle').addEventListener('click', () => setHudPanel(shownPanel === 'settings' ? null : 'settings'));
$('settingsClose').addEventListener('click', () => setHudPanel(null));
$('fullscreen').addEventListener('click', fullscreen);
$('soundToggle').addEventListener('click',async()=>{
  settings.muted=!settings.muted;
  if(!settings.muted&&!await sound.enable(settings)) {settings.muted=true;notice('当前设备无法启动声音。');}
  $('soundToggle').setAttribute('aria-pressed',String(!settings.muted));
});
$('animationsToggle').addEventListener('click', () => { wantsAnimations = !wantsAnimations; refreshAnimations(); storePreferences(); });
$('debugToggle').addEventListener('click', toggleDebug);
motion.addEventListener?.('change', refreshAnimations);
function storePreferences(){dirty=true;save();}
function toggleClean(){
  clean=!clean;setHudPanel(null);$('view').classList.toggle('clean',clean);
  canvas.focus({preventScroll:true});
  if(clean) notice('按 P 或点击画面恢复 HUD');
}
$('cleanToggle').addEventListener('click',toggleClean);
for(const field of ['master','ambience','footsteps']) {
  $(field).value=settings[field];
  $(field).addEventListener('input',e=>{settings[field]=Number(e.target.value);});
  $(field).addEventListener('change',storePreferences);
}
for(const [id,field] of [['cycleToggle','cycle'],['lowToggle','low']]) {
  $(id).checked=settings[field];
  $(id).addEventListener('change',e=>{settings[field]=e.target.checked;storePreferences();});
}
for(const [id,field,convert] of [['weatherSelect','weather',String],['clockSpeed','speed',Number],['clockFixed','fixedHour',v=>v===''?null:Number(v)]]) {
  $(id).value=settings[field]??'';
  $(id).addEventListener('change',e=>{settings[field]=convert(e.target.value);storePreferences();});
}
canvas.addEventListener('click', async event => {
  if (clean) { toggleClean(); return; }
  if (shownPanel) {
    setHudPanel(null);
    return;
  }
  if (!visual || dialog.open || chooser.open || switching) return;
  const box = canvas.getBoundingClientRect();
  const [x, y] = visual.worldAt(event.clientX - box.left, event.clientY - box.top);
  if(modernActions) {
    const tapped=modernActions.nearby(state).filter(item=>Math.hypot(x-item.point[0],y-item.point[1]+9)<24);
    if(tapped.length) {choose(tapped);return;}
    cancelRoute();
    state.pose=null;
    const request={};routeRequest=request;
    canvas.dataset.navigating='true';
    const found=await MyNavigation.findAsync(world,[state.x,state.y],[x,y],()=>routeRequest!==request);
    if(routeRequest!==request) return;
    routeRequest=null;
    route=found??[];
    if(!route.length) {
      cancelRoute();
      notice('无法走到这里。请点另一处地面。');
    }
    return;
  }
  if(!near) return;
  if (Math.hypot(x - near.point[0], y - near.point[1]) < 32) activate();
});

if(modernActions) {
  $('runTouch').hidden=false;
  $('runTouch').addEventListener('click',()=>{
    runningTouch=!runningTouch;
    $('runTouch').setAttribute('aria-pressed',String(runningTouch));
    canvas.focus({preventScroll:true});
  });
  chooser.addEventListener('close',()=>canvas.focus({preventScroll:true}));
  $('controls').textContent='WASD / 方向键移动 · Shift 奔跑 · 点地寻路 · E 互动';
}

document.title=rootWorld.world_name+' · My';
$('title').textContent=rootWorld.world_name;
$('theme').textContent=rootWorld.theme;
$('theme').hidden=!rootWorld.theme;
$('debugToggle').setAttribute('aria-pressed', options.debug);
refreshAnimations();
saveStatus();
refreshLog();
changeZoom(0);
MyVisual.create(canvas, world, assets).then(renderer => {
  visual = renderer;
  resize();
  new ResizeObserver(resize).observe($('view'));
  updatePosition();
  visual.paint(state, zoom, facing, false, performance.now(), near, motion.matches, options);
  minimap.paint();
  $('loading').hidden = true;
  canvas.dataset.ready = 'true';
  requestAnimationFrame(frame);
}).catch(error => { $('loading').textContent = error.message; });
