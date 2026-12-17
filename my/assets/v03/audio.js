'use strict';

const MyAudio = (() => {
  const logic = typeof module !== 'undefined' && module.exports ? require('../v01/logic.js') : MyLogic;
  const sampleRate = 16000;
  const ambient = {
    ocean: {duration: 9, filter: 'lowpass', frequency: 680, gain: .36},
    wind: {duration: 7, filter: 'bandpass', frequency: 360, gain: .24},
    rain: {duration: 5, filter: 'highpass', frequency: 680, gain: .23},
    birds: {duration: 13, filter: 'bandpass', frequency: 2200, gain: .21},
    room: {duration: 6, filter: 'lowpass', frequency: 530, gain: .15}
  };
  const surfaces = {
    wood: {frequency: 540, tone: 142, duration: .14, gain: .21},
    grass: {frequency: 1550, tone: 0, duration: .16, gain: .18},
    stone: {frequency: 880, tone: 225, duration: .095, gain: .22},
    sand: {frequency: 1140, tone: 0, duration: .19, gain: .17}
  };
  const wetWeather = new Set(['rain', 'drizzle', 'storm', 'thunderstorm']);
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const volume = (value, fallback) => Number.isFinite(value) ? clamp(value, 0, 1) : fallback;
  const tau = Math.PI * 2;
  const hidden = () => globalThis.document?.hidden === true;

  function fillBirds(data) {
    const calls = [[.35, .16, 1800, 850], [.59, .19, 2420, -590], [2.7, .21, 1880, 920],
      [3.01, .16, 2080, -430], [6.1, .18, 2500, -820], [8.9, .19, 1980, 940],
      [9.16, .16, 2480, -330], [9.43, .23, 2710, -1320], [11.7, .26, 1930, 710]];
    for (const [offset, duration, pitch, sweep] of calls) {
      const start = Math.floor(offset * sampleRate);
      const length = Math.floor(duration * sampleRate);
      let phase = 0;
      for (let i = 0; i < length; i++) {
        const progress = i / length;
        phase += tau * (pitch + sweep * progress + 95 * Math.sin(progress * tau * 2)) / sampleRate;
        const envelope = Math.sin(Math.PI * progress) ** 2;
        data[start + i] += .56 * envelope * (Math.sin(phase) + .16 * Math.sin(phase * 2));
      }
    }
  }

  function fillNoise(data, kind) {
    let slow = 0;
    let drop = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      const time = i / sampleRate;
      slow += .052 * (white - slow);
      drop *= .985;
      if (kind === 'rain' && white > .999) drop = .45;
      let sample = white;
      switch (kind) {
        case 'ocean':
          sample = (.82 * white + .48 * slow) * (.35 + .65 * (.5 + .5 * Math.sin(time * tau / 4.5)) ** 2);
          break;
        case 'wind':
          sample = (.8 * white + .55 * slow) * (.54 + .28 * Math.sin(time * tau / 7) + .13 * Math.sin(time * tau / 3.5));
          break;
        case 'rain':
          sample = .47 * white + drop * white;
          break;
        case 'room':
          sample = .47 * white + .35 * slow + .025 * Math.sin(time * tau * 92);
          break;
      }
      const edge = Math.min(1, i / 180, (data.length - 1 - i) / 180);
      data[i] = clamp(sample * edge, -1, 1);
    }
  }

  function dayGain(environment, phase) {
    if (!Number.isFinite(environment.daylight)) return Number(phase !== 'night');
    const light = clamp((environment.daylight - .12) / .68, 0, 1);
    return light * light * (3 - 2 * light);
  }

  function periodGain(period, phase, daylight) {
    switch (period) {
      case 'day': return daylight;
      case 'night': return 1 - daylight;
      case 'dawn':
      case 'dusk': return Number(period === phase);
      default: return 1;
    }
  }

  function weatherGain(kind, environment, daylight) {
    const rain = volume(environment.weatherIntensity?.rain, Number(wetWeather.has(environment.weather)));
    switch (kind) {
      case 'ocean': return (.85 + .15 * daylight) * (1 + .13 * rain);
      case 'wind': return .84 + .46 * Math.max(rain, Number(environment.weather === 'windy'));
      case 'rain': return rain;
      case 'birds': return (.08 + .92 * daylight) * (1 - .78 * rain);
      default: return 1;
    }
  }

  function create() {
    const buffers = new Map();
    const voices = new Map();
    const fading = new Set();
    const targets = new WeakMap();
    let context, master, ambience, footsteps;
    let settings = {};
    let authorized = false, paused = true, observing = false, revision = 0;
    let suspension = Promise.resolve();
    let nextStep = 0, nextMix = 0;

    function smooth(parameter, value, timeConstant) {
      if (Math.abs((targets.get(parameter) ?? parameter.value) - value) < .0008) return;
      parameter.cancelScheduledValues(context.currentTime);
      parameter.setTargetAtTime(value, context.currentTime, timeConstant);
      targets.set(parameter, value);
    }

    function mixVolumes() {
      smooth(master.gain, paused || hidden() || settings.muted ? 0 : .84 * volume(settings.master, .75), .035);
      smooth(ambience.gain, volume(settings.ambience, .72), .07);
      smooth(footsteps.gain, volume(settings.footsteps, .66), .05);
    }

    function initialize(Audio) {
      const created = new Audio();
      try {
        const output = created.createGain();
        const ambientBus = created.createGain();
        const stepBus = created.createGain();
        output.gain.value = 0;
        ambientBus.gain.value = 0;
        stepBus.gain.value = 0;
        output.connect(created.destination);
        ambientBus.connect(output);
        stepBus.connect(output);
        context = created;
        master = output;
        ambience = ambientBus;
        footsteps = stepBus;
      } catch (error) {
        created.close?.().catch(() => {});
        throw error;
      }
    }

    async function enable(initialSettings = {}) {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Audio || hidden()) return false;
      settings = initialSettings;
      const request = ++revision;
      try {
        if (!context) initialize(Audio);
        // This call stays in the button's user gesture on the first request.
        if (context.state !== 'running') await context.resume();
        if (context.state !== 'running') return false;
        authorized = true;
        if (!observing) {
          globalThis.document?.addEventListener('visibilitychange', () => hidden() ? suspend() : resume());
          observing = true;
        }
        if (hidden()) await suspend();
        else if (request === revision) {
          paused = false;
          mixVolumes();
        }
        return true;
      } catch {
        return false;
      }
    }

    function suspend() {
      revision++;
      paused = true;
      if (!context || context.state === 'closed') return suspension;
      mixVolumes();
      suspension = context.suspend().catch(() => {});
      return suspension;
    }

    async function resume() {
      if (!authorized || hidden() || context.state === 'closed') return false;
      const request = ++revision;
      try {
        await suspension;
        if (hidden() || request !== revision) return false;
        if (context.state !== 'running') await context.resume();
        if (hidden() || request !== revision || context.state !== 'running') return false;
        paused = false;
        mixVolumes();
        return true;
      } catch {
        return false;
      }
    }

    function getBuffer(kind) {
      if (buffers.has(kind)) return buffers.get(kind);
      const seconds = ambient[kind]?.duration ?? 1.4;
      const buffer = context.createBuffer(1, Math.floor(sampleRate * seconds), sampleRate);
      const data = buffer.getChannelData(0);
      if (kind === 'birds') fillBirds(data);
      else fillNoise(data, kind);
      buffers.set(kind, buffer);
      return buffer;
    }

    function makeVoice(kind, now) {
      const profile = ambient[kind];
      const source = context.createBufferSource();
      source.buffer = getBuffer(kind);
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = profile.filter;
      filter.frequency.value = profile.frequency;
      filter.Q.value = .7;
      const level = context.createGain();
      level.gain.value = 0;
      const pan = context.createStereoPanner?.();
      source.connect(filter).connect(level);
      if (pan) level.connect(pan).connect(ambience);
      else level.connect(ambience);
      const voice = {source, level, pan};
      source.onended = () => {
        fading.delete(voice);
        source.disconnect();
        filter.disconnect();
        level.disconnect();
        pan?.disconnect();
      };
      source.start(now, Math.random() * source.buffer.duration);
      return voice;
    }

    function tuneAmbience(scene, state, environment, now) {
      const maxVoices = settings.low ? 2 : 5;
      const hour = environment.hour ?? 12;
      const phase = environment.period ?? (hour < 5 || hour >= 20 ? 'night' : hour < 8 ? 'dawn' : hour < 17 ? 'day' : 'dusk');
      const daylight = dayGain(environment, phase);
      const sources = [];
      if (!settings.muted && volume(settings.master, .75) && volume(settings.ambience, .72)) {
        for (const source of scene.ambient_audio ?? []) {
          if (!Object.hasOwn(ambient, source.kind)) continue;
          const availability = periodGain(source.period, phase, daylight);
          if (!availability) continue;
          const radius = Number.isFinite(source.radius) && source.radius > 0 ? source.radius : 440;
          const dx = source.point ? source.point[0] - state.x : 0;
          const dy = source.point ? source.point[1] - state.y : 0;
          const distanceGain = Math.max(0, 1 - Math.hypot(dx, dy) / radius) ** 1.6;
          const gain = ambient[source.kind].gain * volume(source.gain, .72) * distanceGain * availability *
            weatherGain(source.kind, environment, daylight);
          if (gain < .003) continue;
          sources.push({source, gain, pan: settings.low ? 0 : clamp(dx / radius * 1.8, -.85, .85)});
        }
      }
      const selected = sources.sort((a, b) => b.gain - a.gain).slice(0, maxVoices);
      const keep = new Set(selected.map(item => item.source));
      for (const [source, voice] of voices) {
        if (keep.has(source)) continue;
        voices.delete(source);
        fading.add(voice);
        smooth(voice.level.gain, 0, .055);
        voice.source.stop(now + .26);
      }
      const totalGain = selected.reduce((total, item) => total + item.gain, 0);
      const ceiling = Math.min(1, .55 / Math.max(.55, totalGain));
      for (const {source, gain, pan} of selected) {
        if (!voices.has(source)) {
          // Bound the graph when several emitters enter and leave the mix during a crossfade.
          while (voices.size + fading.size >= maxVoices + 2 && fading.size) {
            const oldest = fading.values().next().value;
            oldest.source.stop(now);
            fading.delete(oldest);
          }
          voices.set(source, makeVoice(source.kind, now));
        }
        const voice = voices.get(source);
        smooth(voice.level.gain, gain * ceiling, .12);
        if (voice.pan) smooth(voice.pan.pan, pan, .12);
      }
    }

    function playStep(scene, state, now) {
      const material = (scene.terrain_materials ?? []).find(surface =>
        Object.hasOwn(surfaces, surface.material) && logic.contains([state.x, state.y], surface.area))?.material ?? 'stone';
      const {frequency, tone, duration, gain} = surfaces[material];
      const source = context.createBufferSource();
      source.buffer = getBuffer('step');
      source.playbackRate.value = .89 + Math.random() * .24;
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = frequency;
      filter.Q.value = .75;
      const envelope = context.createGain();
      envelope.gain.setValueAtTime(0, now);
      envelope.gain.linearRampToValueAtTime(gain * (.85 + Math.random() * .3), now + .009);
      envelope.gain.exponentialRampToValueAtTime(.001, now + duration);
      source.connect(filter).connect(envelope).connect(footsteps);

      let tap, tapGain;
      if (tone && !settings.low) {
        tap = context.createOscillator();
        tap.frequency.setValueAtTime(tone * (1 + Math.random() * .12), now);
        tap.frequency.exponentialRampToValueAtTime(tone * .68, now + .045);
        tapGain = context.createGain();
        tapGain.gain.value = .19;
        tap.connect(tapGain).connect(envelope);
        tap.start(now);
        tap.stop(now + .065);
      }
      source.onended = () => {
        source.disconnect();
        filter.disconnect();
        envelope.disconnect();
        tap?.disconnect();
        tapGain?.disconnect();
      };
      source.start(now, Math.random() * .95);
      source.stop(now + duration);
    }

    function update(scene, state, environment = {}, currentSettings = {}, walking = false) {
      settings = currentSettings;
      if (!authorized || paused || hidden() || context.state !== 'running') return;
      mixVolumes();
      const now = context.currentTime;
      if (now >= nextMix) {
        tuneAmbience(scene, state, environment, now);
        nextMix = now + (settings.low ? .15 : .075);
      }
      if (!walking) nextStep = now;
      else if (now >= nextStep && !settings.muted && volume(settings.master, .75) && volume(settings.footsteps, .66)) {
        nextStep = now + (settings.low ? .44 : .36);
        playStep(scene, state, now);
      }
    }

    return {enable, update, suspend, resume};
  }

  return {create};
})();

if (typeof module !== 'undefined' && module.exports) module.exports = MyAudio;
