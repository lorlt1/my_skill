// Bake cast shadows, paths, moss and shoreline foam into one reusable ground texture.
let groundTexture;
function textureGround(){
  const r=scene.radius,k=512/r,g=ink;
  function ellipse(x,z,w,d,c,a=0){
    g.fillStyle=c;g.beginPath();g.ellipse(x,z,w,d,a,0,TAU);g.fill();
  }
  g.save();g.translate(512,512);g.scale(k,k);
  const sky=g.createLinearGradient(-r,-r,r,r);
  sky.addColorStop(0,sea?'#367faa':forest?'#78aa79':'#d0934f');
  sky.addColorStop(.54,sea?'#56c0c0':forest?'#a6c878':'#ecc078');
  sky.addColorStop(1,sea?'#2689a7':forest?'#6a9d7c':'#c67e48');
  g.fillStyle=sky;g.fillRect(-r,-r,2*r,2*r);
  if(sea)for(const [[x,z],size] of scene.islands){
    for(const [delta,c] of [[.79,'#86edd536'],[.54,'#98f6e361'],[.35,'#fff9daca']])
      ellipse(x,z,size+delta,size+delta,c);
  }
  for(let i=0;i<3200;i++){
    const x=(rnd()*2-1)*r,z=(rnd()*2-1)*r;
    if(sea)ellipse(x,z,.06+rnd()*.16,.012,i%6?'#b2ffef53':'#fff9db99');
    else ellipse(x,z,.02+rnd()*.1,.027,i%2?'#ffefad57':'#64432727',-.48);
  }
  if(!sea){
    for(const [[x,z],[a,b]] of scene.roads){
      const length=hypot(a-x,b-z);
      if(!length)continue;
      g.save();g.translate(x,z);g.rotate(Math.atan2(b-z,a-x));
      for(const [c,w] of [['#8556324d',1.44],['#fff1b7',1.31],[forest?'#dbb475':'#dd9f66',1.12]]){
        g.strokeStyle=c;g.lineWidth=w;g.lineCap='round';
        g.beginPath();g.moveTo(0,0);g.lineTo(length,0);g.stroke();
      }
      for(let s=.08;s<length-.08;s+=.41){
        g.fillStyle=s%1>.5?'#ffda9e':'#ffdfa6';
        g.fillRect(s,-.52,.38,1.04);
        g.fillStyle='#ad784536';g.fillRect(s,-.51,.38,.035);
      }
      g.restore();
    }
    for(const p of scene.places){
      const [x,z]=p.at;
      ellipse(x,z,1.85,1.46,'#d3a76e');ellipse(x,z,1.76,1.36,'#ffdc99');
      g.fillStyle='#63303550';g.fillRect(x-.69,z-1.35,2.2,2.13);
      ellipse(x,z+.06,1.24,.98,'#673d3166');
    }
    for(const {at:[x,z],model,r,h} of scene.props){
      if(model==='flowers')continue;
      const w=['fir','maple','peak'].includes(model)?.32*h:r;
      ellipse(x+.3*w,z-.26*w,1.3*w,.78*w,'#27323430',-.5);
      ellipse(x,z,1.13*r,.81*r,'#33252840');
    }
  }
  g.restore();
  if(!groundTexture){upload();groundTexture=gl.getParameter(gl.TEXTURE_BINDING_2D)}
  else{
    gl.bindTexture(gl.TEXTURE_2D,groundTexture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
}
function baseLand(){
  const r=scene.radius;
  pole(0,-1.28,0,r-.23,.18,'684937',72,r-.06);
  disk(0,-1.105,0,r-.035,.105,'efbf76',72);
  pole(0,-1,0,r-.03,.66,sea?'1c6980':forest?'795342':'a25939',72,r);
  if(!sea)disk(0,-.35,0,r,.343,forest?'76994c':'ca864c',72);
  const groundY=sea?-.333:0;
  const uv=(a,l)=>data.push(l*cos(a),groundY,l*sin(a),1,1,1,.5+.496*l*cos(a)/r,.5+.496*l*sin(a)/r);
  for(let j=0;j<72;j++){uv(0,0);uv(TAU*j/72,r);uv(TAU*(j+1)/72,r)}
  if(sea){
    for(const [[x,z],size] of scene.islands){
      pole(x,-.33,z,size+.27,.19,'f5ce8a',28,size+.07);
      pole(x,-.14,z,size+.068,.132,'e2bc7a',28,size);
      disk(x,-.012,z,size,.014,'bcd286',28);
    }
    for(const [[x,z],[a,b]] of scene.roads){
      const dist=hypot(a-x,b-z);if(dist<.06)continue;
      const n=Math.ceil(dist/.31),w=scene.bridge_width/2;
      const p=(i,j,h)=>[x+(a-x)*i/n+(b-z)*j/dist,h,z+(b-z)*i/n-(a-x)*j/dist];
      for(let i=0;i<n;i++){
        quad(p(i,-w,.035),p(i,w,.035),p(i+.963,w,.035),p(i+.963,-w,.035),i%3?'e5ac70':'f2c585');
        if(i%5===0)for(const j of [-w,w]){
          const [u,,v]=p(i,j,0);
          if(scene.islands.some(([[cx,cz],r])=>hypot(cx-u,cz-v)<r))continue;
          pole(u,-.33,v,.075,.8,wood);pole(u,.42,v,.079,.067,white);
          if(i+5<n)rod(p(i,j,.32),p(i+5,j,.32),.025,'ffe5ac');
        }
      }
      for(const j of [-w+.06,w-.06])rod(p(0,j,-.044),p(n,j,-.044),.088,wood);
    }
    for(let i=0;i<22;i++){
      const a=TAU*rnd(),u=cos(a)*(r-.78),v=sin(a)*(r-.78);
      if(!scene.islands.some(([[x,z],s])=>hypot(x-u,z-v)<s+.61))
        ball(u,-.32,v,.31,.21+rnd()*.38,.28,'728d96',6);
    }
  }
  for(const p of scene.places){
    const [a,b]=p.at,[x,z]=p.stop;
    disk(a,.012,b,1.33,.056,sea?'eac796':forest?'b39562':'c58350',16);
    disk(x,.043,z,.54,.032,'ffedc6',20);
    disk(x,.075,z,.435,.013,'c08c58',20);
  }
}
function prop({model,at:[x,z],r,h}){
  if(model==='lamp'){
    disk(x,0,z,.146,.18,inkBlue);pole(x,.17,z,.046,h-.33,inkBlue);
    disk(x,h-.25,z,.137,.32,'ffe094',6);pole(x,h+.064,z,.214,.21,inkBlue,6,.032);
    disk(x,h-.29,z,.171,.056,inkBlue);
  }else if(model==='peak'){
    pole(x,0,z,r,h*.74,'8c7c8a',7,.36);pole(x,h*.74,z,.364,h*.26,'fff0d6',7,.015);
  }else if(model==='fir')conifer(x,z,h);
  else if(model==='maple')maple(x,z,h);
  else if(model==='bench'){
    for(const a of [-.55,.55]){
      box(x+a,.21,z,.077,.42,.45,inkBlue);box(x+a,.56,z-.19,.078,.63,.07,inkBlue);
    }
    for(let k=-1;k<=1;k++)box(x,.42,z+k*.157,1.54,.068,.134,'b46438');
    for(let k=0;k<2;k++)box(x,.612+.17*k,z-.208,1.54,.127,.075,'d28844');
  }else if(model==='stones'){
    ball(x,0,z,.45,.56,.38,'8e8a78',7);ball(x+.23,.13,z+.27,.24,.22,.22,'aaa18c',6);
  }else if(model==='palm'){
    beam(x,0,z,x-.17,h*.81,z,.11,wood);
    for(let i=0;i<8;i++){
      const a=i*TAU/8;
      const pt=(d,y,w)=>[x-.17+d*cos(a)+w*sin(a),h*.81+y,z+d*sin(a)-w*cos(a)];
      quad(pt(0,0,0),pt(.51,.2,-.226),pt(1,-.17,0),pt(.51,.2,.226),i%2?'478969':'76aa65');
    }
  }else if(model==='fence'){
    for(const a of [-.8,0,.8])box(x+a,.36,z,.12,.72,.12,'8e4831');
    for(const y of [.24,.56])box(x,y,z,1.72,.117,.094,'e9a761');
  }else if(model==='hedge')box(x,.36,z,1.28,.72,.58,'638c56');
  else for(let i=0;i<5;i++){
    const u=x+.18*cos(i*1.27),v=z+.18*sin(i*1.27);
    pole(u,0,v,.014,.22,'63934b',4);ball(u,.24,v,.068,.067,.065,[gold,white,brick][i%3],5);
  }
}
function outside(){
  sea=scene.terrain==='coast';forest=scene.terrain==='grove';
  roof=sea?['245568','367f87','c84934','d36a40']:forest?['b35132','c5843d','2f796f','447462']:['a74431','42696c','46406a','ad603a'];
  leaf=forest?['225647','347c56','70a25e']:['a03f34','db7034','ffa548'];
  light=scene.daylight==='dusk'?'ffd475':scene.daylight==='morning'?'b3efda':'9cd6d7';
  seed=scene.seed;textureGround();start();baseLand();finish('base');
  start();
  scene.places.forEach(landmark);
  for(const p of scene.props)prop(p);
  finish('details');
}
function renderOutside(){
  draw('base');draw('details');
}
