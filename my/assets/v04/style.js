'use strict';

const MyStyle = (() => {
  const profile = MyStyleProfile;
  const {palette,ui_theme:ui}=profile;
  const frames = new Map();
  const oval = (ctx,color,x,y,rx,ry) => {
    ctx.fillStyle=color;
    ctx.beginPath(); ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2); ctx.fill();
  };
  const polygon = (ctx,color,points) => {
    ctx.fillStyle=color;
    ctx.beginPath();
    for(const [x,y] of points) ctx.lineTo(x,y);
    ctx.closePath(); ctx.fill();
  };
  const line = (ctx,color,width,points) => {
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.lineCap='round'; ctx.lineJoin='round'; ctx.beginPath();
    for(const [x,y] of points) ctx.lineTo(x,y);
    ctx.stroke();
  };
  const rectangle = (ctx,color,x,y,w,h) => {ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};

  const outfits = {
    storybook(ctx,c) {
      polygon(ctx,palette.ink,[[-5,-22],[-9,-18],[-11,-6],[-6,-4],[10,-7],[7,-18],[4,-22]]);
      polygon(ctx,c,[[-5,-21],[-8,-17],[-9,-7],[-5,-5],[9,-7],[5,-19],[4,-21]]);
      line(ctx,palette.detail,3,[[-5,-20],[5,-19],[8,-10]]);
      line(ctx,'#f5d1a5',.6,[[-6,-9],[-2,-7],[5,-8]]);
      oval(ctx,palette.ink,-2,-26,8,6);
      polygon(ctx,palette.detail,[[-10,-27],[-7,-31],[2,-33],[7,-28],[5,-26],[-7,-25]]);
    },
    miniature(ctx,c) {
      oval(ctx,'#614b46',0,-1,8,2.5);
      oval(ctx,'#b7967e',0,-2,7,1.4);
      const paint=ctx.createLinearGradient(-8,0,8,0);
      paint.addColorStop(0,palette.ink); paint.addColorStop(.49,c); paint.addColorStop(1,'#c9977c');
      ctx.fillStyle=paint;ctx.beginPath();ctx.ellipse(0,-15,6.8,9,.14,0,Math.PI*2);ctx.fill();
      oval(ctx,palette.ink,0,-26,6,6); oval(ctx,palette.detail,-2,-29,5,3);
      oval(ctx,'#ffe0b5',-2.5,-31,2,.7);
    },
    future(ctx,c) {
      polygon(ctx,palette.ink,[[-6,-22],[-11,-17],[-7,-8],[5,-6],[10,-12],[10,-20],[3,-24]]);
      polygon(ctx,c,[[-5,-22],[-9,-17],[-5,-9],[4,-8],[8,-12],[8,-19],[2,-23]]);
      line(ctx,palette.detail,1.2,[[-7,-18],[-3,-16],[-2,-9],[5,-9]]);
      polygon(ctx,palette.ink,[[-5,-31],[2,-34],[7,-30],[7,-24],[1,-21],[-6,-24]]);
      line(ctx,'#e1ffff',1.5,[[-4,-28],[2,-29],[6,-27]]);
    },
    nature(ctx,c) {
      oval(ctx,palette.ink,-6,-16,4,6);
      polygon(ctx,c,[[-5,-22],[-8,-17],[-6,-8],[6,-8],[8,-13],[6,-20],[3,-22]]);
      line(ctx,'#dbc190',1.5,[[-4,-21],[1,-16],[5,-9]]);
      oval(ctx,palette.ink,0,-26,7,6);
      oval(ctx,'#776147',0,-28,10,2.7); oval(ctx,'#c1a67a',0,-30,6.8,4);
      line(ctx,'#43352a',1.2,[[-6,-29],[5,-29]]);
    },
    paper(ctx,c) {
      polygon(ctx,'#91694f',[[-6,-24],[-11,-14],[-6,-5],[10,-7],[7,-23]]);
      polygon(ctx,c,[[-6,-24],[-10,-16],[-7,-6],[8,-8],[6,-24]]);
      polygon(ctx,'#f7e4b3',[[-3,-22],[4,-21],[7,-9],[2,-12]]);
      polygon(ctx,palette.detail,[[-9,-30],[-6,-23],[6,-24],[9,-30],[1,-34]]);
      oval(ctx,'#f4cb76',-5,-16,1.5,1.5); oval(ctx,'#f4cb76',5,-16,1.5,1.5);
    },
    ancient(ctx,c) {
      polygon(ctx,palette.ink,[[-4,-23],[-11,-17],[-9,-11],[-6,-12],[-10,-4],[10,-4],[7,-12],[10,-11],[8,-18],[4,-23]]);
      polygon(ctx,c,[[-4,-22],[-10,-17],[-8,-12],[-3,-15],[-7,-5],[8,-5],[4,-15],[8,-12],[7,-17],[4,-22]]);
      polygon(ctx,'#eee2bb',[[-4,-21],[0,-16],[4,-21],[2,-15],[-2,-13]]);
      line(ctx,palette.detail,1.4,[[-5,-12],[5,-12],[6,-9]]);
      oval(ctx,palette.ink,0,-26,6,6); oval(ctx,palette.ink,-1,-32,3,3);
      line(ctx,'#bf9776',1,[[-6,-30],[5,-31]]);
    },
    dream(ctx,c) {
      ctx.save();ctx.globalAlpha=.43;
      oval(ctx,palette.accent,0,-18,12,15);ctx.restore();
      polygon(ctx,palette.ink,[[-6,-22],[-11,-13],[-4,-10],[-8,-4],[2,-7],[9,-3],[6,-12],[10,-16],[5,-23]]);
      polygon(ctx,c,[[-5,-22],[-7,-15],[-1,-11],[-5,-6],[2,-8],[6,-6],[5,-13],[8,-16],[4,-23]]);
      line(ctx,'#fff4ee',.9,[[-7,-15],[0,-14],[7,-16]]);
      oval(ctx,palette.ink,0,-26,6,6);oval(ctx,'#ffe0ef',0,-32,5,1.4);
      oval(ctx,palette.accent,-10,-20,1.35,1.35);oval(ctx,palette.accent,9,-24,1.1,1.1);
    }
  };

  function drawFigure(ctx,direction,gait,npc,kind) {
    const side=direction==='left'||direction==='right';
    const back=direction==='up';
    if(direction==='left') ctx.scale(-1,1);
    if(kind!=='person') {
      polygon(ctx,palette.ink,[[-8,-3],[-10,-9],[-5,-12],[8,-12],[11,-6],[8,-3]]);
      oval(ctx,palette.cloth,0,-8,8,4);
      oval(ctx,palette.detail,side?6:0,-11,4,4);
      polygon(ctx,palette.ink,kind==='bird'?[[3,-12],[8,-11],[4,-9]]:[[0,-14],[3,-17],[4,-13],[8,-16],[9,-12]]);
      line(ctx,palette.ink,1.8,[[-5+gait,-4],[-4+gait,-1]]);
      line(ctx,palette.ink,1.8,[[5-gait,-4],[6-gait,-1]]);
      return;
    }
    const left=side?-3+gait*2:-3, right=side?3-gait*2:3;
    line(ctx,palette.ink,3.4,[[left,-10],[left-.2,-3+Math.min(0,gait)],[left-1,-1+Math.min(0,gait)]]);
    line(ctx,palette.ink,3.4,[[right,-10],[right+.3,-3-Math.max(0,gait)],[right+1,-1-Math.max(0,gait)]]);
    ctx.translate(side?1.6:0,gait===0?0:-.65);
    outfits[profile.movement_animation.avatar](ctx,npc?palette.detail:palette.cloth);
    const headX=side?2.1:0;
    if(back) oval(ctx,palette.ink,0,-25,5.2,4.4);
    else if(profile.movement_animation.avatar!=='future') {
      oval(ctx,'#efc29e',headX,-25,side?4.5:5.5,4.4);
      oval(ctx,palette.ink,side?4:2.5,-26,.65,.88);
      if(!side) oval(ctx,palette.ink,-2.3,-26,.65,.88);
      line(ctx,'#a76762',.6,[[headX-1,-23],[headX+1,-23]]);
    }
    if(back) rectangle(ctx,palette.detail,-3,-20,6,6);
  }

  const usesPaintedActors = profile.movement_animation.avatar !== 'pixel';

  function actor(ctx,direction,gait,npc=false,kind='person') {
    const key=[direction,gait,npc,kind].join('/');
    if(!frames.has(key)) {
      const image=document.createElement('canvas');image.width=84;image.height=120;
      const paint=image.getContext('2d');paint.translate(42,108);paint.scale(3,3);
      drawFigure(paint,direction,gait,npc,kind);
      frames.set(key,image);
    }
    oval(ctx,palette.ink+Math.round(profile.lighting_profile.shadow*255).toString(16).padStart(2,'0'),0,1,10,3.6);
    ctx.drawImage(frames.get(key),-14,-36,28,40);
  }

  function useTheme(root) {
    const channels=palette.accent.slice(1).match(/../g).map(channel=>parseInt(channel,16)/255)
      .map(value=>value<=.04045?value/12.92:Math.pow((value+.055)/1.055,2.4));
    const luminance=.2126*channels[0]+.7152*channels[1]+.0722*channels[2];
    Object.entries({'--panel':palette.panel,'--solid-panel':palette.panel,'--ground':palette.ink,
      '--ivory':palette.text,'--gold':palette.accent,'--muted':palette.text,'--line':palette.detail+'88',
      '--style-action-text':luminance>.18?'#15131b':'#ffffff',
      '--radius':`${ui.radius}px`}).forEach(([name,value])=>root.style.setProperty(name,value));
    root.dataset.style=profile.style_id;
    root.dataset.styleFont=ui.font;
  }

  return {profile,usesPaintedActors,actor,useTheme};
})();
