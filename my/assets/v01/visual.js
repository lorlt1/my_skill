'use strict';

const MyVisual = (() => {
  const clamp = (value,low,high) => Math.min(high,Math.max(low,value));
  const color = { outline:'#222939', hair:'#754846', hat:'#eed0a2', band:'#ae765f', face:'#f1baa2', coat:'#de9b5d', light:'#f2c67c', bag:'#5e7e7f', shoe:'#35394b' };

  function loadImage(source) {
    if (!source) return Promise.resolve(null);
    return new Promise((resolve,reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('内嵌素材无法解码。'));
      image.src = source;
    });
  }

  function path(ctx, area) {
    ctx.beginPath();
    ctx.moveTo(...area[0]);
    for (const point of area.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
  }

  // A deterministic landscape used when the authoring host has no image tool.
  function drawTerrain(world) {
    const surface = document.createElement('canvas');
    const {width,height} = world.world_size;
    surface.width = width;
    surface.height = height;
    const c = surface.getContext('2d');
    const sky = c.createLinearGradient(0,0,width,height);
    sky.addColorStop(0,'#304d55'); sky.addColorStop(.55,'#5f7065'); sky.addColorStop(1,'#3b5450');
    c.fillStyle=sky; c.fillRect(0,0,width,height);
    let seed = 829;
    const random = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    for (let i=0;i<width*height/50;i++) {
      const x=random()*width,y=random()*height;
      c.fillStyle=i%2?'#fae1a522':'#112e372b'; c.fillRect(x|0,y|0,2+random()*10|0,1+random()*2|0);
    }
    const terrainColors=['#31534c','#426653','#648264','#7f9164','#95a879'];
    for (let cluster=0;cluster<Math.min(310,width*height/3000);cluster++) {
      const x=random()*width,y=random()*height,r=7+random()*15;
      for (let tuft=0;tuft<16;tuft++) {
        const angle=random()*Math.PI*2, distance=random()*r;
        const px=(x+Math.cos(angle)*distance)|0,py=(y+Math.sin(angle)*distance*.7)|0;
        c.fillStyle=terrainColors[tuft%terrainColors.length];c.fillRect(px,py,3+random()*7|0,2+random()*4|0);
      }
    }
    for (const area of world.walkable_areas) {
      path(c,area); c.lineJoin='round'; c.strokeStyle='#1f403e'; c.lineWidth=16; c.stroke();
      c.fillStyle='#bbac7f'; c.fill(); c.save(); c.clip();
      for (let i=0;i<width*height/85;i++) {
        const x=random()*width,y=random()*height;
        c.fillStyle=i%2?'#f7dfaa66':'#86775655'; c.fillRect(x|0,y|0,2+random()*4|0,2);
      }
      c.restore();
    }
    for (const area of world.collision_areas) {
      c.save(); c.translate(3,6); path(c,area); c.fillStyle='#203c36aa'; c.fill(); c.restore();
      path(c,area); c.fillStyle='#547063'; c.fill(); c.strokeStyle='#88a07c'; c.lineWidth=2; c.stroke();
    }
    for (const [index,mark] of world.landmarks.entries()) {
      const [x,y]=mark.point,w=34+index%3*8,h=27+index%3*7;
      c.fillStyle='#263d3b99'; c.fillRect(x-w/2+4,y-h+8,w,h);
      c.fillStyle='#c5a47a'; c.fillRect(x-w/2,y-h+9,w,h-9);
      const roof=index%2?['#3e6666','#58817a','#799486']:['#68484e','#885958','#aa7467'];
      for(let i=0;i<4;i++) {
        const inset=(3-i)*3;
        c.fillStyle=roof[i%3];c.fillRect(x-w/2-3+inset,y-h-7+i*5,w+6-inset*2,6);
        c.fillStyle='#182f3a66';c.fillRect(x-w/2+inset,y-h-2+i*5,w-inset*2,1);
      }
      c.fillStyle='#f1c17d'; c.fillRect(x-w/4,y-13,5,6);
      c.fillStyle='#4d5152'; c.fillRect(x+1,y-12,7,12);
      c.fillStyle='#e7cb9c';c.fillRect(x-1,y-1,11,2);
    }
    return surface;
  }

  function sprite(ctx, face, phase, custom) {
    if (custom) { ctx.drawImage(custom,-11,-24,22,24); return; }
    const r = (x,y,w,h,name) => {ctx.fillStyle=color[name];ctx.fillRect(x,y,w,h);};
    const stride = phase ? 1 : 0;
    r(-6,-4,5,3+stride,'outline'); r(1,-4,5,4-stride,'outline');
    r(-5,-3,4,2+stride,'shoe'); r(1,-3,4,3-stride,'shoe');
    r(-7,-14,14,10,'outline'); r(-5,-13,10,8,'coat'); r(-3,-12,6,3,'light');
    r(-5,-10,3,4,'band'); r(3,-10,2,4,'band');
    r(-5,-22,10,11,'outline'); r(-4,-22,8,5,'hat');
    r(-7,-19,14,3,'hat'); r(-7,-17,14,1,'band');
    r(-4,-16,8,5,face==='up'?'hair':'face');
    if (face==='up') r(-4,-11,8,5,'bag');
    else if (face==='left' || face==='right') r(face==='left'?-4:3,-15,1,2,'outline');
    else {r(-2,-15,1,1,'outline');r(2,-15,1,1,'outline');}
  }

  async function create(canvas, world, assets) {
    const ctx = canvas.getContext('2d');
    const atlas = await loadImage(assets.background) ?? drawTerrain(world);
    const player = await loadImage(assets.player);
    const view = {w:1,h:1,x:0,y:0,scale:1,ratio:1};
    let initialized=false;
    const vector = point => [point[0]*view.scale-view.x, point[1]*view.scale-view.y];

    function resize() {
      const {width,height}=canvas.getBoundingClientRect();
      const ratio=Math.min(devicePixelRatio||1,2);
      view.w=width; view.h=height; view.ratio=ratio;
      canvas.width=Math.max(1,Math.round(width*ratio));
      canvas.height=Math.max(1,Math.round(height*ratio));
      initialized=false;
    }

    function paint(state, zoom, facing, walking, time, near, reduced) {
      const {width,height}=world.world_size;
      view.scale = Math.max(view.w/width,view.h/height,.42)*zoom;
      const cam = (size, max, player) => max<size ? (max-size)/2 : clamp(player-size/2,0,max-size);
      const tx=cam(view.w,width*view.scale,state.x*view.scale);
      const ty=cam(view.h,height*view.scale,state.y*view.scale);
      view.x=initialized?view.x+(tx-view.x)*.15:tx;
      view.y=initialized?view.y+(ty-view.y)*.15:ty;
      initialized=true;
      ctx.setTransform(view.ratio,0,0,view.ratio,0,0);
      ctx.fillStyle='#121f26';ctx.fillRect(0,0,view.w,view.h);
      ctx.imageSmoothingEnabled=true;
      ctx.drawImage(atlas,-view.x,-view.y,width*view.scale,height*view.scale);

      if (!reduced) for (const [index,spot] of world.interaction_points.entries()) {
        const [x,y]=vector(spot.point);
        for (let mote=0;mote<4;mote++) {
          const seed=index*1.7+mote*2.35;
          const drift=time/1800+seed;
          ctx.fillStyle=`rgba(249,226,153,${(.18+.19*Math.sin(drift*1.6)).toFixed(2)})`;
          ctx.fillRect(Math.round(x+Math.sin(drift)*30),Math.round(y-17-Math.cos(drift*.8)*22),2,2);
        }
      }

      for (const [index,spot] of world.interaction_points.entries()) {
        const [x,y]=vector(spot.point);
        const seen=state.seen.includes(spot.memory_id)||state.collected.includes(spot.collectible_id);
        const active=near?.id===spot.id;
        const pulse=reduced ? 0 : (Math.sin(time/420+index)*.5+.5)*2;
        ctx.save();ctx.translate(x,y);
        ctx.strokeStyle=active?'#ffe7ad':seen?'#bdd0bfbb':'#fae2a8';
        ctx.lineWidth=active?2:1.25;
        ctx.beginPath();ctx.ellipse(0,0,8+pulse,3.5+pulse/2,0,0,Math.PI*2);ctx.stroke();
        if (active || !seen) {
          const lift=active?17:12;
          ctx.fillStyle='#18262c';ctx.fillRect(-4,-lift-4,8,8);
          ctx.fillStyle=active?'#fff2c4':'#efd19b';
          ctx.beginPath();ctx.moveTo(0,-lift-4);ctx.lineTo(4,-lift);ctx.lineTo(0,-lift+4);ctx.lineTo(-4,-lift);ctx.fill();
        }
        ctx.restore();
      }

      const [x,y]=vector([state.x,state.y]);
      const spriteScale=clamp(view.scale*1.15,.76,1.65);
      ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(spriteScale,spriteScale);
      ctx.fillStyle='#17242a77';ctx.beginPath();ctx.ellipse(0,0,8,3,0,0,Math.PI*2);ctx.fill();
      ctx.imageSmoothingEnabled=false;
      sprite(ctx,facing,!reduced&&walking&&Math.floor(time/152)%2,player);
      ctx.restore();
    }

    return {resize,paint,worldAt(x,y){return [(x+view.x)/view.scale,(y+view.y)/view.scale];}};
  }

  return {create};
})();
