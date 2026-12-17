'use strict';
const $=id=>document.getElementById(id), W=JSON.parse($('world').textContent);
const canvas=$('map'),fx=$('fx'),ctx=fx.getContext('2d'),gl=canvas.getContext('webgl',{antialias:true,alpha:true,premultipliedAlpha:false});
if(!gl){$('error').hidden=false;throw Error('WebGL unavailable')}
const {cos,sin,PI,hypot,max,min,abs}=Math,TAU=2*PI,clamp=(x,a,b)=>max(a,min(b,x));
let seed=843;
function rnd(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
const view={yaw:.435,pitch:.53,zoom:1,x:0,y:1.61,z:0};
let width,height,scale,ratio;
function resize(){
  width=innerWidth;height=innerHeight;ratio=min(devicePixelRatio||1,2,1850/max(width,height));
  for(const c of [canvas,fx]){c.width=width*ratio;c.height=height*ratio}
  gl.viewport(0,0,canvas.width,canvas.height);ctx.setTransform(ratio,0,0,ratio,0,0);
}
addEventListener('resize',resize);resize();
function project(x,y,z){
  const {yaw:a,pitch:p}=view;x-=view.x;y-=view.y;z-=view.z;
  return [width/2+scale*(cos(a)*x-sin(a)*z),height/2+scale*(sin(p)*(sin(a)*x+cos(a)*z)-cos(p)*y)];
}
function ground(x,y){
  const {yaw:a,pitch:p}=view,u=(x-width/2)/scale,v=((y-height/2)/scale-view.y*cos(p))/sin(p);
  return [view.x+cos(a)*u+sin(a)*v,view.z-sin(a)*u+cos(a)*v];
}
const prog=gl.createProgram();
function shader(kind,source){
  const s=gl.createShader(kind);gl.shaderSource(s,source);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(prog,s);
}
shader(gl.VERTEX_SHADER,`
attribute vec3 pos, tint;
attribute vec2 uv;
uniform vec3 target;
uniform vec4 axes;
uniform vec2 size;
varying vec3 world,col;
varying vec2 st;
void main(){
  world=pos;col=tint;st=uv;
  vec3 q=pos-target;
  float h=dot(q.xz,axes.yx);
  gl_Position=vec4(dot(q.xz,vec2(axes.x,-axes.y))*size.x,(q.y*axes.z-h*axes.w)*size.y,-(q.y*axes.w+h*axes.z)/40.,1.);
}`);
shader(gl.FRAGMENT_SHADER,`
precision highp float;
uniform sampler2D atlas;
uniform vec4 axes;
uniform float t,wet;
varying vec3 world,col;
varying vec2 st;
float rand(vec2 v){return fract(52.982*fract(dot(v,vec2(.06711,.005837))));}
float pool(vec2 q,vec2 src,vec2 spread){vec2 v=(q-src)/spread;return exp(-dot(v,v));}
void main(){
  vec3 c=col;
  if(st.x>=0.) c=texture2D(atlas,st).rgb;
  if(st.x< -1.5){
    vec2 q=world.xz;
    float n=rand(floor(q*vec2(10.,44.)));
    float grain=rand(floor(q*105.));
    vec2 v=vec2(axes.y,axes.x),u=vec2(v.y,-v.x);
    float ripple=.06*sin(q.y*38.+t*2.)+.22*(n-.5);
    vec2 p=q+u*ripple*wet;
    float gloss=(.24+.76*wet)*(.78+.26*n+.15*grain);
    float light=pool(p,vec2(-1.0,.55),vec2(3.9,1.85));
    c+=gloss*(vec3(.72,.40,.14)*light+vec3(.06,.53,.68)*pool(p,vec2(3.55,.85),vec2(1.2,1.95))
      +vec3(.88,.43,.18)*pool(p,vec2(-4.6,2.55),vec2(1.35,1.55)));
    vec2 d=p-vec2(3.35,.48);
    vec2 e=p-vec2(-4.7,2.45);
    vec2 f=p-vec2(-1.,.15);
    c+=gloss*wet*(vec3(.12,.41,.55)*pool(vec2(dot(d,u),dot(d,v)),vec2(0.,2.),vec2(.36,2.6))
       +vec3(.85,.43,.24)*pool(vec2(dot(e,u),dot(e,v)),vec2(0.,1.),vec2(.32,2.3))
       +vec3(.40,.17,.10)*pool(vec2(dot(f,u),dot(f,v)),vec2(0.,2.5),vec2(1.7,2.2)));
    c+=.031*(grain-.5);
    float shade=.35*pool(q,vec2(3.14,.32),vec2(.84,.25))
      +.52*pool(q,vec2(-3.46,1.45),vec2(1.31,.28))
      +.51*pool(q,vec2(-1.45,.55),vec2(.65,.29))
      +.5*pool(q,vec2(4.,2.24),vec2(.36,.24))
      +.56*pool(q,vec2(-2.38,.7),vec2(.36,.26));
    c*=1.-shade;
  }
  gl_FragColor=vec4(c,1.);
}`);
gl.linkProgram(prog);
if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
gl.useProgram(prog);
const uniform=k=>gl.getUniformLocation(prog,k);
const U=Object.fromEntries(['target','axes','size','wet','t'].map(k=>[k,uniform(k)]));
gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
const attrs=['pos','tint','uv'].map(k=>gl.getAttribLocation(prog,k));
attrs.forEach(i=>gl.enableVertexAttribArray(i));
const atlas=document.createElement('canvas');atlas.width=atlas.height=1024;
const ink=atlas.getContext('2d');
function label(row,str,bg,fg,font='bold 90px "Microsoft YaHei",sans-serif'){
  ink.fillStyle=bg.startsWith("#")?bg:"#"+bg;ink.fillRect(0,128*row,1024,128);ink.font=font;ink.fillStyle=fg;
  ink.textAlign='center';ink.textBaseline='middle';ink.fillText(str,512,128*row+68,967);
}
function upload(){
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
}
const layers={};let data;
function start(){data=[]}
function finish(name,dynamic=false){
  const layer=layers[name]??={buffer:gl.createBuffer()};
  gl.bindBuffer(gl.ARRAY_BUFFER,layer.buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);
  layer.n=data.length/8;
}
function draw(name){
  const l=layers[name];gl.bindBuffer(gl.ARRAY_BUFFER,l.buffer);
  attrs.forEach((a,i)=>gl.vertexAttribPointer(a,i===2?2:3,gl.FLOAT,false,32,12*i));
  gl.drawArrays(gl.TRIANGLES,0,l.n);
}
function beginFrame(t){
  const {yaw:a,pitch:p,zoom,x,y,z}=view;
  scale=min(width/18.1,height/(16.98*sin(p)+6.18*cos(p)+2.4))*zoom;
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniform3f(U.target,x,y,z);gl.uniform4f(U.axes,cos(a),sin(a),cos(p),sin(p));
  gl.uniform2f(U.size,scale*2/width,scale*2/height);
  gl.uniform1f(U.t,t);gl.uniform1f(U.wet,W.rain);
}
function rgb(hex,k=1){
  const n=parseInt(hex.replace('#',''),16);
  return [(n>>16)*k/255,((n>>8)&255)*k/255,(n&255)*k/255];
}
function tri(a,b,c,col,k=1,m=-1){
  const f=rgb(col,k);for(const p of [a,b,c])data.push(...p,...f,m,0);
}
function quad(a,b,c,d,col,k=1,m=-1){tri(a,b,c,col,k,m);tri(a,c,d,col,k,m)}
function sign(x,y,z,w,h,i,side=false){
  const v=(u,r)=>data.push(x+(side?0:w*(u-.5)),y+h*(.5-r),z-(side?w*(u-.5):0),1,1,1,u*.996+.002,(128*i+4+r*120)/1024);
  v(0,0);v(1,0);v(1,1);v(0,0);v(1,1);v(0,1);
}
function box(x,y,z,w,h,d,col,lit=false,road=false){
  const a=x-w/2,b=x+w/2,c=y-h/2,e=y+h/2,f=z-d/2,g=z+d/2;
  quad([a,e,f],[b,e,f],[b,e,g],[a,e,g],col,1,road?-2:-1);
  quad([a,c,g],[b,c,g],[b,e,g],[a,e,g],col,lit?1:.86);
  quad([b,c,f],[b,c,g],[b,e,g],[b,e,f],col,lit?1:.64);
  quad([a,c,g],[a,c,f],[a,e,f],[a,e,g],col,lit?1:.72);
  quad([a,c,f],[b,c,f],[b,e,f],[a,e,f],col,lit?1:.67);
  quad([a,c,f],[b,c,f],[b,c,g],[a,c,g],col,.56);
}
function rod(a,b,r,col,n=8,r2=r){
  const [x,y,z]=a,[X,Y,Z]=b,l=hypot(X-x,Y-y,Z-z)||1,u=(X-x)/l,v=(Y-y)/l,w=(Z-z)/l;
  const m=hypot(u,w),i=m?w/m:1,j=m?-u/m:0;
  function edge(p,s,q){
    const c=cos(q)*s,t=sin(q)*s;return [p[0]+i*c+v*j*t,p[1]+(w*i-u*j)*t,p[2]+j*c-v*i*t];
  }
  for(let k=0;k<n;k++){
    const p=k*TAU/n,q=(k+1)*TAU/n,A=edge(a,r,p),B=edge(a,r,q),C=edge(b,r2,q),D=edge(b,r2,p);
    quad(A,B,C,D,col,.81+.15*cos(p+1));tri(a,A,B,col,.7);tri(b,C,D,col);
  }
}
function pole(x,y,z,r,h,c,n=10,R=r){rod([x,y,z],[x,y+h,z],r,c,n,R)}
function ball(x,y,z,w,h,d,c,n=8){
  const point=(a,b)=>[x+w*cos(a)*cos(b),y+h*sin(b),z+d*sin(a)*cos(b)];
  for(let i=0;i<n;i++)for(let j=0;j<5;j++){
    const a=TAU*i/n,b=PI*(j/5-.5),B=b+PI/5,A=a+TAU/n;
    quad(point(a,b),point(A,b),point(A,B),point(a,B),c,.78+.23*sin(b+.35)+.09*cos(a+1));
  }
}
