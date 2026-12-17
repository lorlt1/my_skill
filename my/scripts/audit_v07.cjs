'use strict';
// Use the exact browser navigation rules, without a DOM or a WebGL context.
const fs=require('node:fs');
const walkingSpace=require('../assets/v07/physics.js');
function audit(world){
  if(!['0.7','0.8'].includes(world.schema_version)||!world.places?.[world.spawn])throw Error('Invalid walkable scene');
  const map=walkingSpace(world),spawn=world.places[world.spawn].junction;
  let rooms=0;
  function verify(space,a,b,name){
    const path=space.path(a,b);
    if(!path)throw Error('No walkable route to '+name);
    for(const next of path){
      if(!space.line(a,next))throw Error('Blocked segment at '+name);
      a=next;
    }
    if(a[0]!==b[0]||a[1]!==b[1])throw Error('Wrong destination at '+name);
  }
  for(const p of world.places){
    verify(map,spawn,p.stop,p.id);
    verify(map,p.stop,p.junction,p.id+' junction');
    if(p.room){
      const room=walkingSpace(world,p.room);
      verify(room,p.room.entry,p.room.target,p.id+' object');
      verify(room,p.room.target,p.room.entry,p.id+' exit');
      rooms++;
    }
  }
  return {places:world.places.length,rooms};
}
if(require.main===module){
  const paths=process.argv.slice(2);
  if(!paths.length)throw Error('Supply one or more world.json files');
  for(const file of paths){
    const {places,rooms}=audit(JSON.parse(fs.readFileSync(file,'utf8')));
    console.log('OK',file,places,'landmarks,',rooms,'interiors');
  }
}
module.exports=audit;
