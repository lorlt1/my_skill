'use strict';

const MyGeometry = (() => {
  const logic=typeof module!=='undefined'&&module.exports?require('../v01/logic.js'):MyLogic;
  function polygon(shape) {
    if (shape.type === 'polygon') return shape.points;
    const {x,y,width,height}=shape;
    return [[x,y],[x+width,y],[x+width,y+height],[x,y+height]];
  }

  function prepare(world) {
    const additions=[...(world.obstacles||[]),...(world.terrain_masks||[])].map(item=>polygon(item.shape));
    return {...world,collision_areas:[...world.collision_areas,...additions]};
  }

  function closestEdge(world,x,y,limit) {
    let best=null;
    for (const area of world.collision_areas) for (let i=0;i<area.length;i++) {
      const [ax,ay]=area[i];
      const [bx,by]=area[(i+1)%area.length];
      const dx=bx-ax,dy=by-ay;
      const length=Math.hypot(dx,dy);
      if (!length) continue;
      const t=Math.max(0,Math.min(length,((x-ax)*dx+(y-ay)*dy)/length));
      const distance=Math.hypot(x-ax-t*dx/length,y-ay-t*dy/length);
      if (distance<limit) { limit=distance;best=[dx/length,dy/length]; }
    }
    return best;
  }

  function move(world,state,dx,dy) {
    const distance=Math.hypot(dx,dy);
    if (!Number.isFinite(distance)||distance===0) return false;
    const x=state.x,y=state.y;
    const moved=logic.move(world,state,dx,dy);
    const remainder=distance-Math.hypot(state.x-x,state.y-y);
    // Keep fast motion on the original swept collision path. The additional
    // tangent pass only affects normal-sized input at a nearby sloped edge.
    if (distance>16||remainder<.08) return moved;
    const edge=closestEdge(world,state.x,state.y,6+remainder);
    if (!edge) return moved;
    const forward=(edge[0]*dx+edge[1]*dy)/distance*remainder;
    if (Math.abs(forward)<.08) return moved;
    return logic.move(world,state,edge[0]*forward,edge[1]*forward)||moved;
  }

  return {prepare,polygon,move};
})();

if (typeof module !== 'undefined' && module.exports) module.exports=MyGeometry;
