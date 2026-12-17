'use strict';

const MyNavigation = (() => {
  const logic = typeof module !== 'undefined' && module.exports ? require('../v01/logic.js') : MyLogic;
  const coarseStride = 24;
  const delta = [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
  const gap = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
  const caches = new WeakMap();
  const collisionIndex = new WeakMap();

  function canWalk(world,point) {
    const cellSize=96;
    if(!collisionIndex.has(world)) {
      const cells=new Map();
      for(const kind of ['walkable_areas','collision_areas']) for(const polygon of world[kind]) {
        const xs=polygon.map(([x])=>x),ys=polygon.map(([,y])=>y);
        const xa=Math.floor((Math.min(...xs)-5)/cellSize),xb=Math.floor((Math.max(...xs)+5)/cellSize);
        const ya=Math.floor((Math.min(...ys)-5)/cellSize),yb=Math.floor((Math.max(...ys)+5)/cellSize);
        for(let y=ya;y<=yb;y++) for(let x=xa;x<=xb;x++) {
          const key=`${x},${y}`;
          if(!cells.has(key)) cells.set(key,{world_size:world.world_size,walkable_areas:[],collision_areas:[]});
          cells.get(key)[kind].push(polygon);
        }
      }
      collisionIndex.set(world,cells);
    }
    const key=`${Math.floor(point[0]/cellSize)},${Math.floor(point[1]/cellSize)}`;
    const cell=collisionIndex.get(world).get(key);
    return Boolean(cell&&logic.canWalk(cell,point));
  }

  function line(world,a,b) {
    const count = Math.max(1,Math.ceil(gap(a,b)/2));
    for(let i=0;i<=count;i++) {
      if(!canWalk(world,[a[0]+(b[0]-a[0])*i/count,a[1]+(b[1]-a[1])*i/count])) return false;
    }
    return true;
  }

  function queue() {
    const heap=[];
    return {
      get size(){ return heap.length; },
      add(entry) {
        let i=heap.push(entry)-1;
        while(i>0) {
          const parent=(i-1)>>1;
          if(heap[parent].score<=entry.score) break;
          heap[i]=heap[parent]; i=parent;
        }
        heap[i]=entry;
      },
      pop() {
        const result=heap[0], last=heap.pop();
        if(heap.length) {
          let i=0;
          while(i*2+1<heap.length) {
            let child=i*2+1;
            if(child+1<heap.length && heap[child+1].score<heap[child].score) child++;
            if(heap[child].score>=last.score) break;
            heap[i]=heap[child];i=child;
          }
          heap[i]=last;
        }
        return result;
      }
    };
  }

  function makeGrid(world,stride) {
    const walkable=new Map(), legs=new Map();
    const key=(x,y)=>`${x},${y}`;
    function node(x,y) {
      const id=key(x,y), pos=[x*stride,y*stride];
      if(!walkable.has(id)) walkable.set(id,canWalk(world,pos)?{id,pos,x,y}:null);
      return walkable.get(id);
    }
    function adjacent(item) {
      if(!legs.has(item.id)) legs.set(item.id,delta.map(([dx,dy])=>node(item.x+dx,item.y+dy))
        .filter(next=>next && line(world,item.pos,next.pos)));
      return legs.get(item.id);
    }
    function connect(point) {
      const x=Math.round(point[0]/stride),y=Math.round(point[1]/stride);
      const connected=[];
      for(let dy=-2;dy<=2;dy++) for(let dx=-2;dx<=2;dx++) {
        const candidate=node(x+dx,y+dy);
        if(candidate&&line(world,point,candidate.pos)) connected.push(candidate);
      }
      return connected;
    }
    return {adjacent,connect};
  }

  function* searchGrid(world, grid, start, end, max) {
    const entry=grid.connect(start);
    const exits=new Set(grid.connect(end).map(node=>node.id));
    if(!entry.length||!exits.size) return null;
    const frontier=queue(), cost=new Map();
    function push(node,value,previous) {
      if((cost.get(node.id)??Infinity)<=value) return;
      cost.set(node.id,value);
      frontier.add({node,value,previous,score:value+gap(node.pos,end)});
    }
    entry.forEach(node=>push(node,gap(start,node.pos),null));
    for(let i=0;frontier.size&&i<max;i++) {
      if(i%8===0) yield;
      const current=frontier.pop();
      if(cost.get(current.node.id)!==current.value) continue;
      if(exits.has(current.node.id)) {
        const reversed=[end];
        for(let leg=current;leg;leg=leg.previous) reversed.push(leg.node.pos);
        reversed.push(start);
        const route=reversed.reverse();
        const simple=[];
        for(let anchor=0;anchor<route.length-1;) {
          let next=anchor+1;
          while(next+1<route.length && line(world,route[anchor],route[next+1])) next++;
          simple.push(route[next]);anchor=next;
        }
        return simple;
      }
      for(const node of grid.adjacent(current.node)) push(node,current.value+gap(current.node.pos,node.pos),current);
    }
    return null;
  }

  function* search(world,start,end,max) {
    if(!canWalk(world,end) || !canWalk(world,start)) return null;
    if(yield* clearLine(world,start,end)) return [end];
    if(!caches.has(world)) caches.set(world,makeGrid(world,coarseStride));
    const coarse=yield* searchGrid(world,caches.get(world),start,end,max);
    if(coarse) return coarse;
    // Try a finer lattice on demand so a bend between coarse grid nodes can connect.
    // Separate the fine caches from pooled scene data to bound memory after cancellation.
    for(const stride of [4,2]) {
      yield;
      const refined=yield* searchGrid(world,makeGrid(world,stride),start,end,max);
      if(refined) return refined;
    }
    return null;
  }

  function* clearLine(world,start,end) {
    const count=Math.max(1,Math.ceil(gap(start,end)/2));
    for(let step=1;step<count;step++) {
      if(step%48===0) yield;
      const t=step/count;
      if(!canWalk(world,[start[0]+(end[0]-start[0])*t,start[1]+(end[1]-start[1])*t])) return false;
    }
    return true;
  }

  function find(world,start,end,max=16000) {
    const iterations=search(world,start,end,max);
    let current=iterations.next();
    while(!current.done) current=iterations.next();
    return current.value;
  }

  async function findAsync(world,start,end,cancelled) {
    if(cancelled()) return null;
    const iterations=search(world,start,end,10000);
    let current=iterations.next();
    let budget=performance.now()+8;
    while(!current.done&&!cancelled()) {
      if(performance.now()>=budget) {
        await new Promise(requestAnimationFrame);
        if(cancelled()) return null;
        budget=performance.now()+8;
      }
      current=iterations.next();
    }
    return cancelled()?null:current.value??null;
  }

  return {find,findAsync,line};
})();

if (typeof module !== 'undefined' && module.exports) module.exports = MyNavigation;
