'use strict';

const MyEnvironment = (() => {
  const weatherIds = ['clear', 'cloud', 'rain', 'fog'];
  const effectKinds = new Set(['waves', 'spray', 'river', 'waterfall', 'smoke', 'foliage', 'leaves',
    'birds', 'butterflies', 'fireflies', 'reflection', 'lamp']);
  const lightColors = { window: '#ffc786', street: '#ffe0a4', fire: '#ff985e' };
  const fallbackWeather = { clear: 1, cloud: .6, rain: .74, fog: .66 };
  const clearProfile = { id: 'clear', weight: 1, duration: [90, 145], intensity: 1 };
  const daylightStops = [
    [0, .07, .58, 16, 28, 67], [4.5, .08, .55, 24, 35, 73],
    [6.25, .46, .29, 78, 51, 78], [8, .91, .035, 251, 198, 128],
    [11, 1, 0, 250, 223, 178], [15.75, 1, 0, 251, 220, 164],
    [17, .84, .095, 211, 109, 62], [18.75, .43, .34, 113, 61, 87],
    [20.25, .14, .53, 34, 36, 79], [22, .07, .58, 16, 28, 67], [24, .07, .58, 16, 28, 67]
  ];
  const movingEffects = new Set(['birds', 'butterflies', 'leaves', 'fireflies']);
  const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
  const finite = (value, fallback) => Number.isFinite(value) ? value : fallback;
  const smooth = value => { const t = clamp(value); return t * t * (3 - t * 2); };
  const mod = (value, divisor) => ((value % divisor) + divisor) % divisor;
  const lerp = (a, b, t) => a + (b - a) * t;
  const weatherWeights = id => Object.fromEntries(weatherIds.map(key => [key, Number(key === id)]));
  const validPoint = point => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite);

  function hash(value) {
    let result = 2166136261;
    for (const character of String(value)) result = Math.imul(result ^ character.codePointAt(0), 16777619);
    return result >>> 0;
  }

  function daylightAt(hour) {
    const index = daylightStops.findIndex(stop => hour < stop[0]);
    const a = daylightStops[index - 1], b = daylightStops[index];
    const progress = smooth((hour - a[0]) / (b[0] - a[0]));
    const values = a.slice(1).map((value, i) => lerp(value, b[i + 1], progress));
    const [daylight, darkness, ...tint] = values;
    const period = hour < 5 || hour >= 20 ? 'night' : hour < 8 ? 'dawn' : hour < 17 ? 'day' : 'dusk';
    return { period, daylight, darkness, tint };
  }

  function parseColor(color, kind) {
    let hex = /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(color) ? color.slice(1) : (lightColors[kind] ?? lightColors.window).slice(1);
    if (hex.length === 3) hex = [...hex].map(value => value.repeat(2)).join('');
    return [0, 2, 4].map(index => parseInt(hex.slice(index, index + 2), 16));
  }

  function prepareScene(scene) {
    const atmosphere=typeof MyStyle==='undefined'?null:MyStyle.profile.environment_profile;
    const effects = (scene.environment_effects ?? []).filter(effect => effectKinds.has(effect.kind) && validPoint(effect.point))
      .map(effect => ({ ...effect, radius: clamp(finite(effect.radius, 36), 1, 1200),
        speed: clamp(finite(effect.speed, 1)*(atmosphere?.pace??1), 0, 10),
        density: clamp(finite(effect.density, 1)*(atmosphere?.density??1), 0, 100),
        weather: [...new Set(effect.weather ?? [])], seed: hash(effect.id) }));
    const lights = (scene.light_sources ?? []).filter(light => validPoint(light.point)).map(light => {
      const kind = Object.hasOwn(lightColors, light.kind) ? light.kind : 'window';
      return { ...light, kind, radius: clamp(finite(light.radius, 100), 1, 900),
        intensity: clamp(finite(light.intensity, 1)), rgb: parseColor(light.color, kind), seed: hash(light.id) };
    });
    const sourcePositions = new Set(lights.map(light => light.point.join(',')));
    for (const effect of effects) {
      if (effect.kind !== 'lamp' || sourcePositions.has(effect.point.join(','))) continue;
      lights.push({ ...effect, kind: 'street', radius: clamp(effect.radius * 2.25, 18, 900),
        intensity: clamp(effect.density * .65, 0, 1), rgb: parseColor(null, 'street') });
      sourcePositions.add(effect.point.join(','));
    }
    return { effects, lights, indoor: Boolean(scene.scene_id && scene.scene_id !== 'outside') };
  }

  function create(rootWorld, restoredSettings = {}, savedState = {}) {
    const config = rootWorld.time_cycle ?? {};
    const cycleSeconds = clamp(finite(config.seconds, 1200), 1, 86400);
    const profiles = (rootWorld.weather_profiles ?? []).filter(profile => weatherIds.includes(profile.id))
      .map(profile => {
        const min = clamp(finite(profile.seconds?.[0], 80), .1, 86400);
        const max = clamp(finite(profile.seconds?.[1], min), min, 86400);
        return { id: profile.id, weight: clamp(finite(profile.weight, 1), 0, 1000),
          duration: [min, max], intensity: clamp(finite(profile.intensity, fallbackWeather[profile.id])) };
      });
    const automatic = profiles.filter(profile => profile.weight > 0);
    if (!automatic.length) automatic.push(clearProfile);
    const totalWeight = automatic.reduce((total, profile) => total + profile.weight, 0);
    const profilesById = new Map(profiles.map(profile => [profile.id, profile]));
    const intensity = Object.fromEntries(weatherIds.map(id => [id, profilesById.get(id)?.intensity ?? fallbackWeather[id]]));
    const settings = { cycle: config.enabled !== false, speed: clamp(finite(config.speed, 1), 0, 60),
      fixedHour: null, weather: 'auto', animations: true, low: false };
    const sceneCache = new WeakMap();
    const rootScene = prepareScene(rootWorld);
    let seed = finite(savedState?.seed, hash(rootWorld.world_id ?? 'my-world')) >>> 0;
    let hour = mod(finite(savedState?.hour, finite(config.start_hour, 12)), 24);
    let time = 0;

    function applySettings(next) {
      for (const key of ['cycle', 'animations', 'low']) if (typeof next?.[key] === 'boolean') settings[key] = next[key];
      settings.speed = clamp(finite(next?.speed, settings.speed), 0, 60);
      if (next?.fixedHour === null || Number.isFinite(next?.fixedHour)) settings.fixedHour = next.fixedHour;
      if (next?.weather === 'auto' || weatherIds.includes(next?.weather)) settings.weather = next.weather;
      if (settings.fixedHour !== null) hour = mod(settings.fixedHour, 24);
    }

    function random() {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    function chooseWeather() {
      let remaining = random() * totalWeight;
      for (const profile of automatic) {
        remaining -= profile.weight;
        if (remaining < 0) return profile;
      }
      return automatic.at(-1);
    }

    const duration = profile => lerp(...profile.duration, random());
    applySettings(restoredSettings);
    let autoProfile = automatic.find(profile => profile.id === savedState?.autoWeather) ?? chooseWeather();
    let remaining = Number.isFinite(savedState?.weatherRemaining)
      ? clamp(savedState.weatherRemaining, 0, autoProfile.duration[1]) : duration(autoProfile);
    let weather = settings.weather === 'auto' ? autoProfile.id : settings.weather;
    let weights = weatherWeights(weather);
    let previousWeights = weights;
    let fading = 1;
    let snapshot = capture();

    function capture() {
      const light = daylightAt(hour);
      const weatherIntensity = Object.fromEntries(weatherIds.map(id => [id, weights[id] * intensity[id]]));
      return { hour, ...light, weather, weatherWeights: weights, weatherIntensity, time,
        animations: settings.animations, low: settings.low, ...rootScene };
    }

    function tick(dtSeconds, nextSettings) {
      const dt = Math.max(0, finite(dtSeconds, 0));
      applySettings(nextSettings);
      if (settings.cycle && settings.fixedHour === null) hour = mod(hour + dt * settings.speed * 24 / cycleSeconds, 24);
      if (settings.animations) time += dt;
      if (settings.weather === 'auto') {
        remaining -= dt;
        for (let count = 0; remaining <= 0 && count < 32; count++) {
          autoProfile = chooseWeather();
          remaining += duration(autoProfile);
        }
        if (remaining <= 0) remaining = duration(autoProfile);
      }
      const target = settings.weather === 'auto' ? autoProfile.id : settings.weather;
      if (weather !== target) {
        previousWeights = weights;
        weather = target;
        fading = 0;
      }
      const progress = settings.animations ? clamp(fading + dt / 2.6) : 1;
      if (progress !== fading) {
        fading = progress;
        const eased = smooth(progress);
        weights = Object.fromEntries(weatherIds.map(id => [id, lerp(previousWeights[id], Number(id === weather), eased)]));
      }
      snapshot = capture();
      return snapshot;
    }

    function frame(scene = rootWorld) {
      if (scene === rootWorld || !scene || typeof scene !== 'object') return snapshot;
      if (!sceneCache.has(scene)) sceneCache.set(scene, prepareScene(scene));
      return { ...snapshot, ...sceneCache.get(scene) };
    }

    function serialize() {
      return { hour, autoWeather: autoProfile.id, weatherRemaining: remaining, seed };
    }

    return { tick, frame, serialize, getSettings: () => ({ ...settings }) };
  }

  const rgba = (color, alpha) => `rgba(${color.map(Math.round).join(',')},${clamp(alpha)})`;
  const visible = ([x, y], radius, view) => x + radius > view.x && x - radius < view.x + view.width &&
    y + radius > view.y && y - radius < view.y + view.height;

  function effectOpacity(effect, frame) {
    const { period, weather } = effect;
    const daylight = smooth((frame.daylight - .12) / .68);
    let amount = 1;
    if (period === 'day') amount = daylight;
    if (period === 'night') amount = 1 - daylight;
    if (period === 'dawn' || period === 'dusk') {
      const start = period === 'dawn' ? 5 : 17;
      amount = smooth((frame.hour - start) / .7) * smooth((start + 3 - frame.hour) / .7);
    }
    if (Array.isArray(weather) && weather.length) {
      amount *= weather.reduce((total, id) => total + (frame.weatherWeights[id] ?? 0), 0);
    }
    return clamp(amount);
  }

  function paintEffect(ctx, effect, index, frame, opacity) {
    const { kind, radius, point: [x, y] } = effect;
    const offset = effect.seed / 4294967296;
    const phase = mod(frame.time * effect.speed * .36 + index * .618 + offset, 1);
    const bx = Math.sin(offset * 19 + index * 4.14), by = Math.cos(offset * 7 + index * 4.89);
    const fade = Math.sin(phase * Math.PI);
    const unit = clamp(radius / 33, 1, 3.5);
    const px = Math.round(x + bx * radius * .79), py = Math.round(y + by * radius * .72);
    const pixel = (dx, dy, width, height) => ctx.fillRect(Math.round(dx), Math.round(dy), width, height);
    ctx.globalAlpha = opacity * fade * .55;

    switch (kind) {
      case 'waves':
      case 'river': {
        const drift = kind === 'river' ? phase * radius * .65 : Math.sin(phase * Math.PI * 2) * radius * .12;
        ctx.fillStyle = index % 3 ? '#bfe9e7' : '#e9f5d9';
        pixel(px - radius * .22 + drift, py + (kind === 'river' ? -drift * .22 : 0), unit * (2 + fade * 5), unit * .72);
        if (index % 3 === 0) pixel(px + unit * 4 + drift, py + unit * 2, unit * 2, unit * .65);
        break;
      }
      case 'spray':
        ctx.fillStyle = index % 2 ? '#e8fbf0' : '#a8dcd7';
        pixel(px + bx * phase * radius * .35, y - radius * fade * .68 + by * radius * .18, unit, unit);
        break;
      case 'waterfall':
        ctx.fillStyle = index % 2 ? '#b9eeeb' : '#e2f5f0';
        pixel(x + bx * radius * .24, y + (phase - .4) * radius * 1.6, unit * .75, unit * (3 + fade * 5));
        break;
      case 'smoke': {
        const dx = x + bx * radius * .22 + phase * radius * .38, dy = y - phase * radius * 1.4;
        ctx.globalAlpha *= .62;
        ctx.fillStyle = index % 2 ? '#eadaca' : '#f4ead7';
        pixel(dx, dy, unit * (3 + phase * 6), unit * 2);
        pixel(dx + unit, dy - unit, unit * (2 + phase * 6), unit);
        break;
      }
      case 'foliage':
      case 'leaves': {
        const wind = Math.sin((phase + offset) * Math.PI * 2) * radius * .13;
        const fall = kind === 'leaves' ? phase * radius * .7 : 0;
        const dx = px + wind + fall * .24, dy = py + fall;
        ctx.fillStyle = index % 2 ? '#d6cd82' : '#9eb77c';
        pixel(dx, dy, unit * 2, unit);
        pixel(dx + unit, dy + unit, unit * 2, unit * .72);
        break;
      }
      case 'birds': {
        const dx = x + (phase - .5) * radius * 2 + bx * radius * .32;
        const dy = y + by * radius * .36 - phase * radius * .32;
        const wing = Math.abs(Math.sin(phase * 54 + offset * 8)) * unit * 2;
        ctx.strokeStyle = '#303d4c';
        ctx.lineWidth = unit * .9;
        ctx.beginPath();
        ctx.moveTo(dx - unit * 3, dy - wing);
        ctx.lineTo(dx, dy);
        ctx.lineTo(dx + unit * 3, dy - wing * .7);
        ctx.stroke();
        break;
      }
      case 'butterflies': {
        const dx = px + Math.sin(phase * 6.28) * radius * .17;
        const dy = py + Math.cos(phase * 12.56) * radius * .1;
        const wing = (.5 + Math.abs(Math.sin(phase * 49))) * unit;
        ctx.fillStyle = index % 2 ? '#ffc0bf' : '#f7d995';
        pixel(dx - wing, dy - unit, wing, unit * 1.8);
        pixel(dx + .5, dy - unit, wing, unit * 1.8);
        break;
      }
      case 'fireflies': {
        const dx = px + Math.sin(phase * 6.28) * radius * .12;
        const dy = py + Math.cos(phase * 6.28) * radius * .09;
        const pulse = (.5 + .5 * Math.sin(phase * 24 + offset * 13)) ** 2;
        ctx.globalAlpha = opacity * pulse * .2;
        ctx.fillStyle = '#e3de8f';
        pixel(dx - unit, dy - unit, unit * 3, unit * 3);
        ctx.globalAlpha = opacity * pulse * .87;
        ctx.fillStyle = '#fff0a5';
        pixel(dx, dy, unit, unit);
        break;
      }
      case 'reflection': {
        const dx = x + bx * radius * (.12 + Math.abs(by) * .45) + (phase - .5) * unit * 3;
        const dy = y + (by + 1) * radius * .68;
        ctx.fillStyle = index % 2 ? '#f4b779' : '#f8d8a1';
        ctx.globalAlpha *= .34 + frame.darkness;
        pixel(dx, dy, unit * (1.5 + Math.abs(by) * 4.5 + fade * 2), unit * .7);
        break;
      }
    }
  }

  function drawEffects(ctx, view, frame, reduced, airborne = false) {
    const still = reduced || !frame.animations;
    let remaining = still ? 40 : frame.low ? 56 : 140;
    let emitters = frame.low ? 12 : 32;
    const drawnFrame = still ? { ...frame, time: 0 } : frame;
    ctx.save();
    for (const effect of frame.effects) {
      const above = effect.kind === 'fireflies';
      if (above !== airborne || effect.kind === 'lamp' || (still && movingEffects.has(effect.kind)) ||
          !visible(effect.point, effect.radius * 1.8, view)) continue;
      const alpha = effectOpacity(effect, frame);
      if (alpha < .01 || !effect.density) continue;
      const perEmitter = still ? 10 : frame.low ? 18 : 32;
      const count = Math.min(remaining, perEmitter, Math.ceil(Math.sqrt(effect.density) * (still ? 3 : frame.low ? 5 : 8)));
      for (let index = 0; index < count; index++) paintEffect(ctx, effect, index, drawnFrame, alpha);
      remaining -= count;
      if (!remaining || --emitters === 0) break;
    }
    ctx.restore();
  }

  function drawWeather(ctx, view, frame, reduced) {
    const { cloud, fog, rain } = frame.weatherIntensity;
    const { x, y, width, height, scale } = view;
    const moving = frame.animations && !reduced;
    const time = moving ? frame.time : 0;
    const effectiveCloud = cloud + rain * .35;
    if (effectiveCloud > .004) {
      const shadow = ctx.createLinearGradient(x, y, x + width * .35, y + height);
      shadow.addColorStop(0, rgba([44, 59, 80], effectiveCloud * .18));
      shadow.addColorStop(.55, rgba([70, 83, 97], effectiveCloud * .07));
      shadow.addColorStop(1, rgba([119, 143, 147], effectiveCloud * .032));
      ctx.fillStyle = shadow;
      ctx.fillRect(x, y, width, height);
    }
    if (fog > .004) {
      const fogColor = [lerp(142, 206, frame.daylight), lerp(167, 219, frame.daylight), lerp(187, 211, frame.daylight)];
      const layers = frame.low || !moving ? 2 : 4;
      for (let index = 0; index < layers; index++) {
        const offset = (index + .5) / layers;
        const row = y + height * (offset + Math.sin(time * .16 + index * 2.2 + y / 230) * .13);
        const band = height * (.22 + (index % 2) * .12);
        const mist = ctx.createLinearGradient(x, row - band, x + width * .24, row + band);
        mist.addColorStop(0, rgba(fogColor, 0));
        mist.addColorStop(.47, rgba(fogColor, fog * .22));
        mist.addColorStop(.67, rgba(fogColor, fog * .135));
        mist.addColorStop(1, rgba(fogColor, 0));
        ctx.fillStyle = mist;
        ctx.fillRect(x, Math.max(y, row - band), width, Math.min(y + height, row + band) - Math.max(y, row - band));
      }
    }
    if (rain <= .004 || !moving) return;
    const screenArea = width * height * scale * scale;
    const count = Math.max(12, Math.min(frame.low ? 35 : 155, Math.floor(screenArea / 4500)));
    const screenUnit = 1 / scale;
    ctx.strokeStyle = rgba([184, 215, 228], .48 * rain);
    ctx.lineWidth = screenUnit;
    ctx.beginPath();
    for (let index = 1; index <= count; index++) {
      const rate = .5 + (index % 7) * .075;
      const dx = mod(index * .618033989 - time * (.012 + rate * .015), 1);
      const dy = mod(index * .754877666 + time * rate, 1);
      const length = (6 + index % 10) * screenUnit;
      const px = x + dx * width, py = y + dy * height;
      ctx.moveTo(px, py);
      ctx.lineTo(px - length * .29, py + length);
    }
    ctx.stroke();
  }

  function lightGradient(ctx, radius, color, strength, screen) {
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    gradient.addColorStop(0, rgba(color, strength));
    gradient.addColorStop(.28, rgba(color, strength * (screen ? .53 : .82)));
    gradient.addColorStop(.64, rgba(color, strength * .26));
    gradient.addColorStop(1, rgba(color, 0));
    return gradient;
  }

  function drawLight(ctx, entry, screen) {
    const { light, strength } = entry;
    const { point: [x, y], radius, kind, rgb } = light;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, kind === 'street' ? .74 : .88);
    ctx.fillStyle = lightGradient(ctx, radius, screen ? rgb : [255, 255, 255], strength * (screen ? .41 : .83), screen);
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
    ctx.restore();
  }

  function createPainter() {
    let buffer;
    let shadow;

    function shade(ctx, view, tint, amount) {
      const { x, y, width, height } = view;
      const ambient = ctx.createLinearGradient(x, y, x + width * .22, y + height);
      ambient.addColorStop(0, rgba(tint, amount * 1.13));
      ambient.addColorStop(.64, rgba(tint, amount));
      ambient.addColorStop(1, rgba(tint, amount * .88));
      ctx.fillStyle = ambient;
      ctx.fillRect(x, y, width, height);
    }

    function drawLighting(ctx, view, frame, reduced) {
      const { cloud, fog, rain } = frame.weatherIntensity;
      const weatherShade = cloud * .05 + rain * .12 + fog * .02;
      const lighting=typeof MyStyle==='undefined'?1:MyStyle.profile.lighting_profile.ambient;
      const amount = lighting * (frame.indoor ? frame.darkness * .82 + weatherShade * .12 : clamp(frame.darkness + weatherShade, 0, .72));
      const night = smooth((frame.darkness - .13) / .35);
      const lights = [];
      for (const light of frame.lights) {
        if (!visible(light.point, light.radius, view)) continue;
        const flicker = light.kind === 'fire' && frame.animations && !reduced
          ? .92 + Math.sin(frame.time * 7.3 + light.seed / 763) * .08 : 1;
        const availability = light.period || light.weather ? effectOpacity(light, frame) : 1;
        const strength = clamp(light.intensity * (light.kind === 'fire' ? .3 + .7 * night : night) * flicker * availability);
        if (strength > .01) lights.push({ light, strength });
      }
      const selected = lights.sort((a, b) => b.strength - a.strength).slice(0, frame.low ? 6 : 16);
      if (amount > .004 && selected.length) {
        if (!buffer) {
          buffer = document.createElement('canvas');
          shadow = buffer.getContext('2d');
        }
        const scale = Math.min(view.scale * (frame.low ? .5 : .85), 1500 / Math.max(view.width, view.height));
        const width = Math.max(1, Math.ceil(view.width * scale)), height = Math.max(1, Math.ceil(view.height * scale));
        if (buffer.width !== width) buffer.width = width;
        if (buffer.height !== height) buffer.height = height;
        shadow.setTransform(1, 0, 0, 1, 0, 0);
        shadow.clearRect(0, 0, width, height);
        shadow.globalCompositeOperation = 'source-over';
        const sx = width / view.width, sy = height / view.height;
        shadow.setTransform(sx, 0, 0, sy, -view.x * sx, -view.y * sy);
        shade(shadow, view, frame.tint, amount);
        shadow.globalCompositeOperation = 'destination-out';
        for (const entry of selected) drawLight(shadow, entry, false);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(buffer, view.x, view.y, view.width, view.height);
        ctx.imageSmoothingEnabled = false;
      } else if (amount > .004) shade(ctx, view, frame.tint, amount);
      if (!selected.length) return;
      ctx.globalCompositeOperation = 'screen';
      for (const entry of selected) drawLight(ctx, entry, true);
      ctx.globalCompositeOperation = 'source-over';
    }

    function drawAtmosphere(ctx, view, frame, reduced) {
      ctx.save();
      drawLighting(ctx, view, frame, reduced);
      drawEffects(ctx, view, frame, reduced, true);
      if (!frame.indoor) drawWeather(ctx, view, frame, reduced);
      ctx.restore();
    }

    return { drawGround: drawEffects, drawAtmosphere };
  }

  return { create, createPainter };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = MyEnvironment;
