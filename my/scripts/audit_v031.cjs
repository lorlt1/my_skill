'use strict';

const fs = require('node:fs');
const path = require('node:path');
const Scenes = require('../assets/v03/scenes.js');
const Actions = require('../assets/v031/actions.js');
const Navigation = require('../assets/v031/navigation.js');
const Logic = require('../assets/v01/logic.js');

function audit(html) {
  const parse = id => JSON.parse(html.match(new RegExp(`<script id="${id}"[^>]*>([^]*?)</script>`))[1]);
  const root = parse('world-data');
  const assets = parse('world-assets');
  const scenes = Scenes.prepare(root);
  const state = Scenes.create(scenes, root);
  const errors = [];
  const counts = {scenes: scenes.size, targets: 0, routeSegments: 0, tiles: 0};
  const portals = root.scene_transitions ?? [];
  const lacks = (file) => !Object.hasOwn(assets,file) || !/^data:image\/(png|webp|jpeg);base64,/.test(assets[file]);
  if (!html.includes("connect-src 'none'") || /<script\b[^>]*\bsrc\s*=|<link\b[^>]*\bhref\s*=/i.test(html)) errors.push('External script, style or connection policy');
  for (const [id, scene] of scenes) {
    state.scene_id = id;
    state.world = scene.world;
    const world = scene.world;
    const possible = Actions.targets(state);
    const starts = id === 'outside' ? [world.spawn_point] : [];
    starts.push(...portals.filter(p => p.to_scene === id).map(p => p.arrival));
    for (const tile of world.tiles) {
      counts.tiles++;
      if(lacks(tile.asset)) errors.push(`${id}: missing asset ${tile.asset}`);
    }
    for (const point of starts) if (!Logic.canWalk(world,point)) errors.push(`${id}: unsafe arrival ${point.join(',')}`);
    for (const actor of state.actors) {
      const route = actor.behavior?.mode === 'route' ? actor.behavior.route : [];
      const chain = route.length ? [actor.point,...route,route[0]] : [];
      if(!Logic.canWalk(world,actor.point)) errors.push(`${id}: unsafe actor ${actor.id}`);
      for(let i=1;i<chain.length;i++) {
        counts.routeSegments++;
        if(!Navigation.line(world,chain[i-1],chain[i])) errors.push(`${id}: blocked route segment for ${actor.id} at ${chain[i].join(',')}`);
      }
    }
    for (const target of possible) {
      counts.targets++;
      const at = {x:target.point[0],y:target.point[1]};
      if (!Logic.nearby({...world,interaction_points:[target]},at)) errors.push(`${id}: invalid location for ${target.key}`);
      for (const start of starts) {
        if (!Navigation.find(world,start,target.point)) errors.push(`${id}: cannot reach ${target.key} from ${start.join(',')}`);
      }
    }
    const linked = new Set(possible.flatMap(target => target.type==='collect'?[target.collectible_id]:target.spot?.collectible_id?[target.spot.collectible_id]:[]));
    for(const reward of world.collectibles) if(!linked.has(reward.id)) errors.push(`${id}: no interaction for collectible ${reward.id}`);
  }
  return {world: root.world_name,...counts,bytes:Buffer.byteLength(html),errors};
}

if (require.main === module) {
  if (process.argv.length < 3) throw new Error('Provide one or more bundled My World.html paths.');
  for (const input of process.argv.slice(2)) {
    const report = audit(fs.readFileSync(path.resolve(input),'utf8'));
    console.log(JSON.stringify(report));
    if (report.errors.length) process.exitCode = 1;
  }
}

module.exports = audit;
