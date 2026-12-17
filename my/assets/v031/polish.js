'use strict';

const MyPolish = (() => {
  const palettes = [
    ['#23283c','#463e5a','#676281','#ad8e80','#daa984','#f7ce99','#264b4d','#3f6b64','#639681','#dcaf60'],
    ['#222e34','#3a4955','#637077','#b88968','#daa47d','#f6d0a1','#554535','#815e46','#ad8052','#ebbb76'],
    ['#292a38','#554850','#78626b','#925f53','#c9916d','#e8b58b','#494563','#6d6684','#968caa','#e4ad71'],
    ['#292f35','#444b49','#667573','#ac795c','#d59875','#f2bd91','#3c555e','#527985','#80a0a1','#e6b86e']
  ];
  const ink = '#25262c';
  const glyphs = {
    letter: ['11111','10101','11011','10001','11111'],
    book:   ['11111','10101','10101','10101','11111'],
    tool:   ['10010','11100','01100','00110','00011'],
    sample: ['00100','01010','10001','01010','00100']
  };
  const atlas = new Map();
  const hash = id => [...id].reduce((value, char) => (value * 31 + char.codePointAt(0)) >>> 0, 0);
  const phase = milliseconds => [0, 1, 0, -1][Math.floor(milliseconds / 105) % 4];
  const humanScale = 1.28;

  function human(ctx, direction, gait, colors) {
    const [dark, hair, hairLight, skinShadow, skin, faceLight, coatDark, coat, coatLight, trim] = colors;
    const side = direction === 'left' || direction === 'right';
    const back = direction === 'up';
    const bounce = Number(gait !== 0);
    const p = (color,x,y,w,h) => {ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
    ctx.save();
    if(direction === 'left') ctx.translate(23,0),ctx.scale(-1,1);
    const foot = (x, lift) => {
      p(ink,x,24-lift,5,8); p(dark,x+1,25-lift,3,4); p('#50515a',x+1,26-lift,2,2);
      p('#55403a',x+1,29-lift,4,2); p('#9a7760',x+2,29-lift,2,1);
    };
    if (side) {foot(7+gait,Math.max(0,gait));foot(12-gait,Math.max(0,-gait));}
    else {foot(6,Math.max(0,gait)*2);foot(12,Math.max(0,-gait)*2);}
    ctx.translate(0,-bounce);
    p(ink,5,14,13,12); p(ink,3,17,17,6); p(coatDark,5,16,13,9); p(coat,7,15,9,9); p(coatLight,7,16,2,7);
    const armL=18+gait, armR=18-gait;
    p(ink,3,armL,4,6); p(coat,4,armL,2,4); p(skin,4,armL+4,2,1);
    p(ink,16,armR,4,6); p(coatLight,17,armR,2,4); p(skinShadow,17,armR+4,2,1);
    if(back) {p(coatDark,6,16,11,7);p('#78563b',8,16,7,7);p('#ac8054',9,16,6,5);p(trim,10,18,4,1);p(hairLight,10,19,1,2);}
    else {p(trim,8,15,8,2);p('#d18d51',13,17,2,5);p(coatDark,8,23,8,2);p(trim,10,20,1,1);}
    p(ink,6,3,12,11);p(ink,7,2,9,13);p(hair,7,3,10,10);p(hairLight,8,4,8,2);
    if(back) {p(hair,7,6,10,8);p(dark,8,11,9,3);p(hairLight,8,7,2,4);p(skinShadow,10,14,4,1);}
    else if(side) {p(skinShadow,11,8,7,6);p(faceLight,13,8,4,4);p(skin,12,10,7,3);p(ink,16,9,1,2);p(skin,13,13,4,1);p(hair,8,5,5,4);p(hairLight,8,7,2,3);}
    else {p(skinShadow,8,8,8,6);p(skin,8,8,8,5);p(faceLight,9,8,6,2);p(ink,9,10,1,2);p(ink,14,10,1,2);p('#ae725d',11,12,3,1);p(hair,7,6,10,2);p(hairLight,8,6,2,1);}
    p(trim,7,6,11,1);p('#f1d6a4',9,6,2,1);
    ctx.restore();
  }

  function animal(ctx, direction, gait, kind, asleep) {
    const bird = kind === 'bird';
    const cat = kind === 'pet';
    const side = direction === 'right' || direction === 'left';
    const back = direction === 'up';
    const y = asleep ? 4 : 0;
    const p = (color,x,top,w,h) => {ctx.fillStyle=color;ctx.fillRect(3+x,13+top+y,w,h);};
    if (direction === 'left') ctx.translate(23,0),ctx.scale(-1,1);
    const fur = cat ? '#a8794d' : '#a49a80';
    const light = cat ? '#e0a76b' : '#d2c9ad';
    const shade = cat ? '#654638' : '#746d68';
    if(bird) {
      p(ink,1,7,15,8);p('#6b8789',2,8,12,6);p('#9eb5aa',4,9,8,4);p('#edf1d7',8,5,7,8);
      p('#f1cb76',side?14:10,9,side?3:2,2);p(ink,side?13:10,8,1,1);
      p('#7a918e',1,10-gait,7,3);p('#aa7851',6,15,2,2);p('#aa7851',10,15,2,2);
      return;
    }
    p(ink,2,7,13,8-(asleep?2:0));p(shade,3,8,11,6-(asleep?2:0));p(fur,4,8,8,4);p(light,5,8,5,2);
    const head = side ? 10 : 6;
    p(ink,head,3,7,8);p(fur,head+1,4,6,6);p(light,head+1,5,4,2);
    const ear = cat ? 3 : 5;
    p(ink,head,-ear+4,2,ear);p(ink,head+4,-ear+4,2,ear);p('#cc9b85',head+1,4-ear,1,ear-1);p('#cc9b85',head+4,4-ear,1,ear-1);
    if(!back && !asleep) {p(ink,head+4,7,1,1);if(!side)p(ink,head+1,7,1,1);p('#e7cbaa',head+3,8,2,1);}
    if(!asleep) {p(shade,4+gait,13,3,3);p(shade,9-gait,13,3,3);}
    if(cat) {p(shade,0,6+gait,3,4);p(light,0,5+gait,2,2);}
    else p(light,2,9,3,3);
  }

  function sprite(ctx, direction, gait, kind = 'person', id = '', asleep = false) {
    const palette = id ? 1 + hash(id) % 3 : 0;
    const key = [direction, gait, kind, palette, asleep].join(':');
    if (!atlas.has(key)) {
      const image = document.createElement('canvas');
      image.width = 23; image.height = 33;
      const painter = image.getContext('2d');
      if (kind === 'person') human(painter, direction, gait, palettes[palette]);
      else animal(painter, direction, gait, kind, asleep);
      atlas.set(key, image);
    }
    ctx.drawImage(atlas.get(key), -11, -31);
  }

  function shadow(ctx, person) {
    for (const [width, height, color] of person ? [[10,3.8,'#16212640'],[6,2.2,'#16212668']] : [[8,2.8,'#16212648']]) {
      ctx.fillStyle = color;
      ctx.beginPath();ctx.ellipse(0,.35,width,height,0,0,Math.PI*2);ctx.fill();
    }
  }

  function icon(ctx, kind, x, y, active) {
    ctx.fillStyle='#15252bea';ctx.fillRect(x-6,y-6,12,12);
    ctx.strokeStyle=active?'#ffe6a4':'#ad9771';ctx.lineWidth=1;ctx.strokeRect(x-6.5,y-6.5,13,13);
    ctx.fillStyle=active?'#fff1b4':'#e4c78a';
    (glyphs[kind] || glyphs.sample).forEach((row, iy) => [...row].forEach((pixel,ix) => {
      if(pixel==='1') ctx.fillRect(x-5+ix*2,y-5+iy*2,2,2);
    }));
  }

  function toneJoin(raster, source, vertical, across, along, ease) {
    const middle = across / 2;
    const at = (pos, row) => (vertical ? row * across + pos : pos * along + row) * 4;
    const local = new Float32Array(along * 3);
    for (let row=0; row<along; row++) {
      for (let k=0;k<3;k++) {
        for (let sample=0;sample<4;sample++) {
          local[row*3+k] += (source[at(middle+sample,row)+k] - source[at(middle-1-sample,row)+k])/4;
        }
      }
    }
    for (let row=0;row<along;row++) {
      const low=Math.max(0,row-9), high=Math.min(along-1,row+9);
      const boundary=[0,0,0];
      for(let index=low;index<=high;index++) for(let k=0;k<3;k++) boundary[k]+=local[index*3+k];
      for(let pos=0;pos<across;pos++) {
        const weight=ease(1-Math.abs((pos+.5-middle)/middle));
        const sign=pos<middle?1:-1;
        const pixel=at(pos,row);
        for(let k=0;k<3;k++) {
          const shift=Math.max(-52,Math.min(52,boundary[k]/(high-low+1)))*.5;
          raster[pixel+k]=source[pixel+k]+weight*sign*shift;
        }
      }
    }
  }

  return { sprite, shadow, phase, humanScale, icon, toneJoin };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = MyPolish;
