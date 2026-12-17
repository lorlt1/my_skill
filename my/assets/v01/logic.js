'use strict';

const MyLogic = (() => {
  const EPSILON = 1e-7;

  function segmentDistance([x, y], [ax, ay], [bx, by]) {
    const dx = bx - ax;
    const dy = by - ay;
    const length = dx * dx + dy * dy;
    const f = length ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / length)) : 0;
    return Math.hypot(x - ax - f * dx, y - ay - f * dy);
  }

  function contains(point, polygon) {
    const [x, y] = point;
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const a = polygon[j];
      const b = polygon[i];
      if (segmentDistance(point, a, b) < EPSILON) return true;
      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
    }
    return inside;
  }

  const offsets = [[1,0],[-1,0],[0,1],[0,-1],[Math.SQRT1_2,Math.SQRT1_2],[-Math.SQRT1_2,Math.SQRT1_2],[Math.SQRT1_2,-Math.SQRT1_2],[-Math.SQRT1_2,-Math.SQRT1_2]];

  function canWalk(world, point, radius = 5) {
    const [x, y] = point;
    const {width, height} = world.world_size;
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < radius || y < radius || x > width-radius || y > height-radius) return false;
    const inWalkable = candidate => world.walkable_areas.some(area => contains(candidate, area));
    if (!inWalkable(point) || (radius && !offsets.every(([dx,dy]) => inWalkable([x+dx*radius,y+dy*radius])))) return false;
    return !world.collision_areas.some(area => contains(point, area) || (radius && area.some((a, i) => segmentDistance(point,a,area[(i+1)%area.length]) <= radius)));
  }

  function create(world) {
    return {version:1, world_id:world.world_id, x:world.spawn_point[0], y:world.spawn_point[1], seen:[], collected:[]};
  }

  function move(world, state, dx, dy) {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return false;
    const count = Math.max(1, Math.ceil(Math.hypot(dx,dy)/2));
    const startX = state.x;
    const startY = state.y;
    for (let i=0; i<count; i++) {
      const x = state.x + dx/count;
      const y = state.y + dy/count;
      if (canWalk(world,[x,y])) { state.x=x; state.y=y; }
      else if (dx && canWalk(world,[x,state.y])) state.x=x;
      else if (dy && canWalk(world,[state.x,y])) state.y=y;
      else break;
    }
    return startX !== state.x || startY !== state.y;
  }

  function inReach(world, state, target) {
    const dx = target.point[0]-state.x;
    const dy = target.point[1]-state.y;
    const gap = Math.hypot(dx,dy);
    if (gap > target.radius) return false;
    const from=[state.x,state.y];
    const cross = (a,b,p) => (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
    const hit = (a,b) => {
      const to=target.point;
      if ([0,1].some(axis => Math.max(from[axis],to[axis]) < Math.min(a[axis],b[axis]) || Math.max(a[axis],b[axis]) < Math.min(from[axis],to[axis]))) return false;
      return cross(from,to,a)*cross(from,to,b)<=EPSILON && cross(a,b,from)*cross(a,b,to)<=EPSILON;
    };
    if (world.collision_areas.some(area => area.some((a,i) => hit(a,area[(i+1)%area.length])))) return false;
    const segments = Math.min(2048,Math.ceil(gap/3));
    for (let i=1; i<=segments; i++) {
      if (!canWalk(world,[state.x + i*dx/segments,state.y + i*dy/segments],0)) return false;
    }
    return true;
  }

  function nearby(world, state) {
    let result = null;
    let closest = Infinity;
    for (const point of world.interaction_points) {
      const gap = Math.hypot(point.point[0]-state.x,point.point[1]-state.y);
      if (gap < closest && inReach(world,state,point)) { closest=gap; result=point; }
    }
    return result;
  }

  function open(world, state, id) {
    const point = world.interaction_points.find(item => item.id === id);
    if (!point || !inReach(world,state,point)) return null;
    if (point.memory_id && !state.seen.includes(point.memory_id)) state.seen.push(point.memory_id);
    if (point.collectible_id && !state.collected.includes(point.collectible_id)) state.collected.push(point.collectible_id);
    return point;
  }

  function restore(world, raw) {
    const state = create(world);
    if (raw?.version !== 1 || raw.world_id !== world.world_id) return state;
    if (canWalk(world,[raw.x,raw.y])) { state.x=raw.x; state.y=raw.y; }
    const valid = (values, entries) => Array.isArray(values) ? [...new Set(values.filter(id => entries.some(item => item.id===id)))] : [];
    state.seen = valid(raw.seen,world.memories);
    state.collected = valid(raw.collected,world.collectibles);
    return state;
  }

  return {contains,canWalk,create,move,nearby,open,restore};
})();

if (typeof module !== 'undefined' && module.exports) module.exports = MyLogic;
