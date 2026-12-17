'use strict';

const MyWorld = (() => {
  const DAY = 86_400_000;
  const directions = {up:[0,-1], down:[0,1], left:[-1,0], right:[1,0]};

  function create(world, now) {
    return {
      version:1, world:world.id, startedAt:now, day:0,
      player:{...world.start},
      items:Object.fromEntries(Object.entries(world.items).map(([id, item]) => [id, item.start]))
    };
  }

  function walkable(world, {scene, x, y}) {
    if (!Number.isInteger(x) || !Number.isInteger(y)) return false;
    const map = Object.hasOwn(world.scenes, scene) && world.scenes[scene];
    const tile = map && map.tiles[y]?.[x];
    return Boolean(tile && !'#~RHW'.includes(tile) && !map.entities.some(e => e.x === x && e.y === y));
  }

  function step(world, state, direction) {
    if (!Object.hasOwn(directions, direction)) return false;
    const [dx, dy] = directions[direction];
    const player = state.player;
    player.face = direction;
    const next = {scene:player.scene, x:player.x + dx, y:player.y + dy, face:direction};
    if (!walkable(world, next)) return false;
    state.player = next;
    return true;
  }

  function target(world, state) {
    const {scene, x, y, face} = state.player;
    const [dx, dy] = directions[face];
    return world.scenes[scene].entities.find(e => e.x === x + dx && e.y === y + dy);
  }

  function enter(world, state, id) {
    const entity = target(world, state);
    if (entity?.id !== id || !entity.portal || !walkable(world, entity.portal)) return false;
    state.player = {...entity.portal};
    return true;
  }

  function available(state, action) {
    return Object.hasOwn(state.items, action.item) && state.items[action.item] === action.from;
  }

  function act(world, state, id, index) {
    const entity = target(world, state);
    if (entity?.id !== id) return null;
    const action = entity.actions?.[index];
    if (!action || !available(state, action)) return null;
    if (action.to) state.items[action.item] = action.to;
    return action.message;
  }

  function advance(state, now) {
    const day = Math.floor((now - state.startedAt) / DAY);
    if (day <= state.day) return false;
    state.day = day;
    return true;
  }

  function stock(entity, state) {
    return entity.daily?.[state.day % entity.daily.length];
  }

  function restore(world, save) {
    if (save?.version !== 1 || save.world !== world.id || !Number.isSafeInteger(save.startedAt)
        || save.startedAt < 0 || !Number.isSafeInteger(save.day) || save.day < 0
        || !save.player || !Object.hasOwn(directions, save.player.face) || !walkable(world, save.player)) {
      throw new Error('这个存档不适用于当前世界。');
    }
    const items = Object.entries(world.items).map(([id, item]) => {
      const value = save.items?.[id];
      if (!item.locations.includes(value)) throw new Error('存档中的物品位置无法读取。');
      return [id, value];
    });
    const {scene, x, y, face} = save.player;
    return {version:1, world:world.id, startedAt:save.startedAt, day:save.day, player:{scene, x, y, face}, items:Object.fromEntries(items)};
  }

  return {DAY, create, advance, directions, walkable, step, target, enter, available, act, stock, restore};
})();

if (typeof module !== 'undefined' && module.exports) module.exports = MyWorld;
