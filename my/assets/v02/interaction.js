'use strict';

const $ = id => document.getElementById(id);
const world = MyGeometry.prepare(JSON.parse($('world-data').textContent));
const assets = JSON.parse($('world-assets').textContent);
const provenance = {memory: '记忆片段', future: '未来愿望', fiction: '艺术虚构'};
const saveKey = `my-world:0.2:${world.world_id}`;
const canvas = $('map');
const dialog = $('panel');
const pad = $('joystick');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const held = new Set();
const directions = new Map(Object.entries({
  w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1],
  a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0]
}));
const lookup = items => new Map(items.map(item => [item.id, item]));
const landmarks = lookup(world.landmarks);
const memories = lookup(world.memories);
const collectibles = lookup(world.collectibles);
const options = {animations: !motion.matches, debug: new URLSearchParams(location.search).get('debug') === '1'};
const speed = 215;
const minZoom = .82;
const maxZoom = 2.25;

let state;
let storageError = false;
try {
  state = MyLogic.restore(world, JSON.parse(localStorage.getItem(saveKey)));
} catch {
  state = MyLogic.create(world);
  storageError = true;
}

let visual, near, region, shownPanel;
let analog = [0, 0], pointer = null, facing = 'down';
let zoom = 1, lastTime = 0, lastSave = 0, dirty = false;
let wantsAnimations = true, noticeExpiry;

function saveStatus() {
  $('saveStatus').textContent = storageError ? '此浏览器暂无法保存进度。' : '进度保存在当前浏览器。';
}

function save() {
  if (!dirty) return;
  try {
    localStorage.setItem(saveKey, JSON.stringify(state));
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
}

function refreshLog() {
  $('memoryCount').textContent = `${state.seen.length} / ${world.memories.length}`;
  $('collectCount').textContent = `${state.collected.length} / ${world.collectibles.length}`;
  $('progress').max = world.memories.length || 1;
  $('progress').value = state.seen.length;
  const rewards = state.collected.map(id => {
    const row = document.createElement('li');
    row.className = 'earned';
    row.textContent = collectibles.get(id).name;
    return row;
  });
  const read = state.seen.map(id => {
    const row = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = memories.get(id).title;
    button.addEventListener('click', () => show(world.interaction_points.find(point => point.memory_id === id)));
    row.append(button);
    return row;
  });
  const empty = label => {
    const row = document.createElement('li');
    row.textContent = label;
    return row;
  };
  $('collection').replaceChildren(...(rewards.length ? rewards : [empty('尚未发现收藏品')]));
  $('journal').replaceChildren(...(read.length ? read : [empty('走近地标以解锁记忆')]));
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

function show(point) {
  if (!point || dialog.open) return;
  const memory = memories.get(point.memory_id);
  const landmark = landmarks.get(point.landmark_id);
  const reward = state.collected.includes(point.collectible_id) ? collectibles.get(point.collectible_id) : null;
  $('memoryKind').textContent = provenance[memory?.kind] || '地标';
  $('panelTitle').textContent = memory?.title || landmark.name;
  $('landmarkText').textContent = landmark.description;
  $('memoryText').textContent = memory?.text || '';
  $('reward').hidden = !reward;
  $('rewardName').textContent = reward?.name || '';
  $('rewardText').textContent = reward?.description || '';
  resetInput();
  dialog.showModal();
}

function activate() {
  if (!visual || !near || dialog.open) return;
  const point = MyLogic.open(world, state, near.id);
  if (!point) return;
  if (shownPanel) setHudPanel(null);
  dirty = true;
  save();
  show(point);
  refreshLog();
  minimap.paint();
}

function updatePosition() {
  const next = MyLogic.nearby(world, state);
  if (next?.id !== near?.id || !$('hint').dataset.ready) {
    near = next;
    $('hint').dataset.ready = '1';
    $('interact').disabled = !near;
    $('hint').textContent = near ? `已靠近「${landmarks.get(near.landmark_id).name}」` : '沿着路寻找记忆。';
  }
  const nextRegion = world.regions.find(area => MyLogic.contains([state.x, state.y], area.area));
  if (nextRegion?.id !== region?.id) {
    region = nextRegion;
    $('region').hidden = !region;
    $('region').textContent = region ? `${region.name}${region.kind === 'future' ? ' · 未来区域' : ''}` : '';
  }
  canvas.dataset.x = state.x.toFixed(2);
  canvas.dataset.y = state.y.toFixed(2);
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
    for (const [index, region] of world.regions.entries()) polygon(region.area, colors[index % colors.length]);
    for (const area of world.walkable_areas) polygon(area, '#aa9367');
    bg.lineCap = 'round';
    bg.lineJoin = 'round';
    for (const path of world.paths) {
      bg.beginPath();
      for (const [x, y] of path.points) bg.lineTo(x, y);
      bg.lineWidth = Math.max(1 / scale, path.width * .68);
      bg.strokeStyle = path.kind === 'bridge' ? '#e5b77b' : '#c2ab7c';
      bg.stroke();
    }
    for (const area of world.collision_areas) polygon(area, '#263b33');
    for (const mask of world.terrain_masks) {
      const color = Object.hasOwn(terrainColors, mask.kind) ? terrainColors[mask.kind] : '#354942';
      polygon(MyGeometry.polygon(mask.shape), color);
    }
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

function createSound() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  let context, ambience, sample, active = false, revision = 0, nextStep = 0;

  function initialize() {
    context = new Audio();
    sample = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
    const noise = sample.getChannelData(0);
    for (let i = 0; i < noise.length; i++) noise[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = sample;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 135;
    ambience = context.createGain();
    ambience.gain.value = 0;
    source.connect(filter).connect(ambience).connect(context.destination);
    source.start();
  }

  function updateVolume() {
    if (ambience) ambience.gain.setTargetAtTime(active && !document.hidden ? .21 : 0, context.currentTime, .08);
  }

  async function toggle() {
    const ticket = ++revision;
    active = !active;
    $('soundToggle').setAttribute('aria-pressed', active);
    try {
      if (active) {
        if (!context) initialize();
        await context.resume();
      }
    } catch {
      if (ticket !== revision) return;
      active = false;
      $('soundToggle').setAttribute('aria-pressed', 'false');
      notice('此浏览器暂时无法播放游戏声音。');
    }
    updateVolume();
  }

  function step() {
    if (!active || context?.state !== 'running' || document.hidden || context.currentTime < nextStep) return;
    const now = context.currentTime;
    nextStep = now + .29;
    const source = context.createBufferSource();
    source.buffer = sample;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 240 + Math.random() * 180;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(.15, now + .016);
    gain.gain.exponentialRampToValueAtTime(.001, now + .13);
    source.connect(filter).connect(gain).connect(context.destination);
    source.start(now, Math.random() * 2, .14);
  }

  document.addEventListener('visibilitychange', updateVolume);
  if (!Audio) $('soundToggle').disabled = true;
  return {toggle, step};
}

const minimap = createMinimap();
const sound = createSound();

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

function frame(time) {
  const dt = lastTime ? Math.min((time - lastTime) / 1000, .5) : 0;
  lastTime = time;
  const [dx, dy] = dialog.open || shownPanel ? [0, 0] : movement();
  let walking = false;
  if (dt && (dx || dy)) {
    facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
    // Keep each collision and wall slide step small even when a frame arrives late.
    const steps = Math.ceil(dt / .05);
    const distance = speed * dt / steps;
    for (let step = 0; step < steps; step++) {
      if (!MyGeometry.move(world, state, dx * distance, dy * distance)) break;
      walking = true;
    }
    if (walking) {
      dirty = true;
      updatePosition();
      sound.step();
    }
  }
  if (dirty && time - lastSave > 450) {
    lastSave = time;
    save();
  }
  visual.paint(state, zoom, facing, walking, time, near, motion.matches, options);
  if (walking || visual.getViewport) minimap.paint();
  requestAnimationFrame(frame);
}

function steer(event) {
  const rect = pad.getBoundingClientRect();
  const x = (event.clientX - rect.left - rect.width / 2) / (rect.width * .31);
  const y = (event.clientY - rect.top - rect.height / 2) / (rect.height * .31);
  const length = Math.max(1, Math.hypot(x, y));
  analog = Math.hypot(x, y) < .1 ? [0, 0] : [x / length, y / length];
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
  options.animations = wantsAnimations && !motion.matches;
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
  save();
}

window.addEventListener('keydown', event => {
  if (dialog.open || event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
  const pressed = event.key.toLowerCase();
  if (pressed === 'escape' && shownPanel) {
    event.preventDefault();
    setHudPanel(null);
  }
  if (pressed === 'f2') {
    event.preventDefault();
    if (!event.repeat) toggleDebug();
  }
  if (shownPanel) return;
  if (directions.has(pressed)) {
    event.preventDefault();
    held.add(pressed);
  }
  if (event.repeat) return;
  if (pressed === 'e') activate();
  if (pressed === '+' || pressed === '=') changeZoom(.2);
  if (pressed === '-') changeZoom(-.2);
});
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
$('soundToggle').addEventListener('click', sound.toggle);
$('animationsToggle').addEventListener('click', () => { wantsAnimations = !wantsAnimations; refreshAnimations(); });
$('debugToggle').addEventListener('click', toggleDebug);
motion.addEventListener?.('change', refreshAnimations);
canvas.addEventListener('click', event => {
  if (shownPanel) {
    setHudPanel(null);
    return;
  }
  if (!near || !visual) return;
  const box = canvas.getBoundingClientRect();
  const [x, y] = visual.worldAt(event.clientX - box.left, event.clientY - box.top);
  if (Math.hypot(x - near.point[0], y - near.point[1]) < 32) activate();
});

document.title = `${world.world_name} · My`;
$('title').textContent = world.world_name;
$('theme').textContent = world.theme;
$('theme').hidden = !world.theme;
$('debugToggle').setAttribute('aria-pressed', options.debug);
refreshAnimations();
saveStatus();
refreshLog();
changeZoom(0);
MyVisual.create(canvas, world, assets).then(renderer => {
  visual = renderer;
  const resize = () => {
    visual.resize();
    minimap.resize();
  };
  resize();
  new ResizeObserver(resize).observe($('view'));
  updatePosition();
  visual.paint(state, zoom, facing, false, performance.now(), near, motion.matches, options);
  minimap.paint();
  $('loading').hidden = true;
  canvas.dataset.ready = 'true';
  requestAnimationFrame(frame);
}).catch(error => { $('loading').textContent = error.message; });
