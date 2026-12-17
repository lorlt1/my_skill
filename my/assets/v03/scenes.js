'use strict';

const MyScenes = (() => {
  const logic = typeof module !== 'undefined' && module.exports ? require('../v01/logic.js') : MyLogic;
  const geometry = typeof module !== 'undefined' && module.exports ? require('../v02/geometry.js') : MyGeometry;
  const outside = 'outside';
  const arrayFields = ['collision_areas', 'walkable_areas', 'landmarks', 'regions', 'memories',
    'collectibles', 'interaction_points', 'tiles', 'obstacles', 'terrain_masks', 'occluders', 'effects', 'paths'];
  const isPoint = point => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite);
  const inNight = phase => phase === 'night' || phase?.period === 'night';
  const speakingRange = 37;
  const allowedPoint = (world, point) => isPoint(point) && logic.canWalk(world, point);

  function prepare(raw) {
    const sharedBehaviors = raw.npc_behaviors ?? [];
    const transitions = raw.scene_transitions ?? [];
    const definitions = [[outside, raw]];
    for (const room of raw.interiors ?? []) {
      definitions.push([room.id, { ...room, ...room.world, world_name: room.name ?? room.world?.world_name ?? room.world_name }]);
    }
    return new Map(definitions.map(([id, source]) => {
      const defaults = Object.fromEntries(arrayFields.map(field => [field, []]));
      const world = geometry.prepare({ ...defaults, ...source, scene_id: id });
      const behaviors = new Map([...sharedBehaviors, ...(source.npc_behaviors ?? [])].map(item => [item.id, item]));
      const actors = (source.entities ?? []).filter(entity => allowedPoint(world, entity.point)).map(entity => ({
        ...entity, behavior: behaviors.get(entity.behavior_id)
      }));
      return [id, { id, world, actors, transitions: transitions.filter(item => item.from_scene === id) }];
    }));
  }

  function makeActor(entity) {
    let seed = 2166136261;
    for (const char of entity.id) seed = Math.imul(seed ^ char.codePointAt(0), 16777619);
    return {
      ...entity, x: entity.point[0], y: entity.point[1], facing: 1, direction: 'down', walking: false, sleeping: false,
      waypoint: 0, target: null, wait: 0, blocked: 0, seed: seed >>> 0
    };
  }

  function knownIds(raw, definitions) {
    if (!Array.isArray(raw)) return [];
    const ids = new Set(definitions.map(item => item.id));
    return [...new Set(raw.filter(id => ids.has(id)))];
  }

  function create(prepared, rootWorld, oldSave) {
    const rootId = rootWorld.world_id;
    const save = oldSave?.world_id === rootId ? oldSave : null;
    const sceneSave = save?.version === 2 ? save : null;
    const legacySave = save?.version === 1 ? save : null;
    const sceneId = prepared.has(sceneSave?.scene_id) ? sceneSave.scene_id : outside;
    const journal = Object.create(null);
    const positions = Object.create(null);
    const actorStates = new Map();
    for (const [id, scene] of prepared) {
      const savedJournal = id === outside && legacySave ? legacySave : sceneSave?.journal?.[id];
      journal[id] = {
        seen: knownIds(savedJournal?.seen, scene.world.memories),
        collected: knownIds(savedJournal?.collected, scene.world.collectibles)
      };
      const savedPoint = sceneSave?.positions?.[id];
      if (allowedPoint(scene.world, savedPoint)) positions[id] = [...savedPoint];
      actorStates.set(id, scene.actors.map(makeActor));
    }
    const { world } = prepared.get(sceneId);
    const activeSave = sceneSave ?? legacySave;
    const activePoint = [activeSave?.x, activeSave?.y];
    const correctScene = !sceneSave || sceneSave.scene_id === sceneId;
    const [x, y] = correctScene && allowedPoint(world, activePoint) ? activePoint : positions[sceneId] ?? world.spawn_point;
    return {
      prepared, rootId, scene_id: sceneId, world_id: sceneId, world, x, y, journal, positions, actorStates,
      get actors() { return this.actorStates.get(this.scene_id); },
      get seen() { return this.journal[this.scene_id].seen; },
      get collected() { return this.journal[this.scene_id].collected; }
    };
  }

  function serialize(state) {
    const journal = Object.fromEntries(Object.entries(state.journal).map(([id, entry]) => [
      id, { seen: [...entry.seen], collected: [...entry.collected] }
    ]));
    return {
      version: 2, world_id: state.rootId, scene_id: state.scene_id, x: state.x, y: state.y,
      journal, positions: { ...state.positions, [state.scene_id]: [state.x, state.y] }
    };
  }

  function validTransition(state, transition) {
    const target = state.prepared.get(transition?.to_scene);
    return target && allowedPoint(target.world, transition.arrival);
  }

  function reachableTransition(state, transition) {
    if (!transition || transition.from_scene !== state.scene_id) return null;
    const definition = state.prepared.get(state.scene_id).transitions.find(item => item.id === transition.id);
    return validTransition(state, definition)
      ? logic.nearby({ ...state.world, interaction_points: [definition] }, state) : null;
  }

  function switchScene(state, transition) {
    const definition = reachableTransition(state, transition);
    if (!definition) return false;
    state.positions[state.scene_id] = [state.x, state.y];
    state.scene_id = state.world_id = definition.to_scene;
    state.world = state.prepared.get(state.scene_id).world;
    [state.x, state.y] = definition.arrival;
    return true;
  }

  function candidatesFor(state) {
    const here = state.prepared.get(state.scene_id);
    const candidates = [];
    for (const item of here.transitions) if (validTransition(state, item)) {
      candidates.push({ kind: 'transition', item, point: item.point, radius: item.radius });
    }
    for (const item of state.actors) if (item.dialogue?.day || item.dialogue?.night) {
      candidates.push({ kind: 'entity', item, point: [item.x, item.y], radius: speakingRange });
    }
    for (const item of state.world.interaction_points) {
      candidates.push({ kind: 'memory', item, point: item.point, radius: item.radius });
    }
    for (const item of state.world.props ?? []) if (!item.spot_id) {
      candidates.push({kind:'prop',item,point:item.point,radius:item.radius});
    }
    return candidates;
  }

  function resolve(state) {
    const result = logic.nearby({ ...state.world, interaction_points: candidatesFor(state) }, state);
    if (!result) return null;
    const { kind, item, point } = result;
    return { kind, item, point, id: item.id, distance: Math.hypot(point[0] - state.x, point[1] - state.y) };
  }

  function open(state, item) {
    return logic.open(state.world, state, typeof item === 'string' ? item : item?.id);
  }

  function dialogueFor(entity, phase) {
    const dialogue = entity.dialogue;
    return inNight(phase) ? dialogue?.night ?? dialogue?.day : dialogue?.day ?? dialogue?.night;
  }

  function random(actor) {
    actor.seed = (Math.imul(actor.seed, 1664525) + 1013904223) >>> 0;
    return actor.seed / 4294967296;
  }

  function retarget(actor, wandering) {
    actor.blocked = 0;
    if (wandering) {
      actor.target = null;
      actor.wait = .6 + random(actor) * 1.1;
    } else {
      actor.waypoint = (actor.waypoint + 1) % actor.behavior.route.length;
    }
  }

  function wanderTarget(world, actor) {
    const radius = actor.behavior.radius ?? 48;
    for (let attempt = 0; attempt < 6; attempt++) {
      const angle = random(actor) * Math.PI * 2;
      const distance = radius * (.35 + random(actor) * .65);
      const target = [actor.point[0] + Math.cos(angle) * distance, actor.point[1] + Math.sin(angle) * distance];
      if (allowedPoint(world, target)) return target;
    }
    return null;
  }

  function updateActor(world, actor, dt, night) {
    const behavior = actor.behavior;
    const nightAction = night ? behavior?.night : 'same';
    actor.walking = false;
    actor.sleeping = nightAction === 'sleep';
    if (!behavior || actor.sleeping || nightAction === 'idle' || behavior.mode === 'idle') return;
    if (actor.wait > 0) {
      actor.wait -= dt;
      return;
    }
    const wandering = behavior.mode === 'wander';
    if (wandering) actor.target ??= wanderTarget(world, actor);
    const target = wandering ? actor.target : behavior.route?.[actor.waypoint];
    if (!target) {
      if (wandering) retarget(actor, true);
      return;
    }
    const dx = target[0] - actor.x;
    const dy = target[1] - actor.y;
    const distance = Math.hypot(dx, dy);
    if (distance < .4) {
      retarget(actor, wandering);
      return;
    }
    const step = Math.min(distance, (behavior.speed ?? 30) * dt);
    const x = actor.x;
    const y = actor.y;
    geometry.move(world, actor, dx * step / distance, dy * step / distance);
    const progress = distance - Math.hypot(target[0] - actor.x, target[1] - actor.y);
    actor.walking = progress > .01;
    if (actor.walking && Math.abs(actor.x - x) > .02) actor.facing = Math.sign(actor.x - x);
    if (actor.walking) actor.direction = Math.abs(actor.x-x)>Math.abs(actor.y-y)
      ? (actor.x<x?'left':'right') : (actor.y<y?'up':'down');
    actor.blocked = progress >= step * .15 ? 0 : actor.blocked + dt;
    if (actor.blocked >= .35) retarget(actor, wandering);
  }

  function update(state, dt, phase) {
    const elapsed = Number.isFinite(dt) ? Math.max(0, Math.min(dt, .1)) : 0;
    const night = inNight(phase);
    for (const actor of state.actors) updateActor(state.world, actor, elapsed, night);
  }

  function shade(ctx, color, x, y, width, height) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
  }

  function drawPerson(ctx, stride, sleeping) {
    const y = sleeping ? 5 : 0;
    shade(ctx, '#392f38', -4, -6, 3, 6 + stride);
    shade(ctx, '#392f38', 1, -6, 3, 6 - stride);
    shade(ctx, '#445f53', -6, y - 15, 12, 9);
    shade(ctx, '#86aa83', -4, y - 15, 8, 7);
    shade(ctx, '#deaf8c', -5, y - 23, 10, 7);
    shade(ctx, '#4b3440', -6, y - 24, 12, 3);
    shade(ctx, '#4b3440', -6, y - 21, 3, 4);
    shade(ctx, '#3d3035', 2, y - 20, 1, 1);
  }

  function drawAnimal(ctx, kind, stride, sleeping) {
    const fur = kind === 'pet' ? '#c28455' : '#9c754e';
    const y = sleeping ? 3 : 0;
    if (!sleeping) {
      shade(ctx, '#513b37', -5, -4, 2, 4 + stride);
      shade(ctx, '#513b37', 3, -4, 2, 4 - stride);
    }
    shade(ctx, '#513b37', -9, y - 9, 4, 2);
    shade(ctx, fur, -6, y - 8, 12, 6);
    shade(ctx, fur, 3, y - 11, 6, 7);
    shade(ctx, '#e1b586', 3, y - 13, 2, 4);
    shade(ctx, '#3f3034', 7, y - 9, 1, 1);
    shade(ctx, '#e1b586', 7, y - 7, 3, 2);
  }

  function drawBird(ctx, stride) {
    shade(ctx, '#513b37', -3, -2, 1, 2);
    shade(ctx, '#513b37', 1, -2, 1, 2);
    shade(ctx, '#59686b', -5, -6, 9, 4);
    shade(ctx, '#879b92', -3, -7 + stride, 5, 3);
    shade(ctx, '#afb6a5', 1, -9, 5, 4);
    shade(ctx, '#3f3034', 4, -8, 1, 1);
    shade(ctx, '#dd9d5c', 6, -7, 2, 1);
  }

  function drawEntities(ctx, state, viewport, phase, playerY, time, reduced, layer = 'all') {
    const polish=typeof MyPolish==='undefined'?null:MyPolish;
    const selectedStyle=typeof MyStyle==='undefined'?null:MyStyle;
    const scale = selectedStyle?.profile.character_scale ?? polish?.humanScale ?? Math.min(2, Math.max(.92, viewport.scale * 1.6)) / viewport.scale;
    const margin = (selectedStyle?.usesPaintedActors?38:25) * scale;
    const visible = state.actors.filter(actor => {
      const back = actor.y <= playerY;
      if (((layer === 'back' || layer === 'behind') && !back) || (layer === 'front' && back)) return false;
      return actor.x >= viewport.x - margin && actor.x <= viewport.x + viewport.width + margin &&
        actor.y >= viewport.y - margin && actor.y <= viewport.y + viewport.height + margin;
    });
    visible.sort((a, b) => a.y - b.y);
    for (const actor of visible) {
      const sleeping = actor.sleeping || inNight(phase) && actor.behavior?.night === 'sleep';
      const stride = reduced || sleeping || !actor.walking ? 0 : [0, -1, 0, 1][Math.floor(time / (selectedStyle?.profile.movement_animation.step_ms??105)) % 4];
      ctx.save();
      ctx.translate(actor.x, actor.y);
      if (polish) {
        ctx.scale(scale,scale);
        if(selectedStyle?.usesPaintedActors) selectedStyle.actor(ctx,actor.direction,stride,true,actor.kind);
        else {
          polish.shadow(ctx,actor.kind==='person');
          polish.sprite(ctx,actor.direction,stride,actor.kind,actor.id,sleeping);
        }
        ctx.restore();
        continue;
      }
      ctx.scale(scale * actor.facing, scale);
      ctx.fillStyle = '#17242a54';
      ctx.beginPath();
      ctx.ellipse(0, -.2, actor.kind === 'person' ? 7 : 6, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
      if (actor.kind === 'person') drawPerson(ctx, stride, sleeping);
      else if (actor.kind === 'bird') drawBird(ctx, stride);
      else drawAnimal(ctx, actor.kind, stride, sleeping);
      ctx.restore();
    }
  }

  return { prepare, create, serialize, switch: switchScene, reachableTransition, resolve, candidatesFor, open, dialogueFor, update, drawEntities };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = MyScenes;
