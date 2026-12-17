document.title=W.world_name;
const key='my-v05:'+W.world_id, spots=[[2.48,1.36],[-1.55,-.88],[-1.42,1.15]];
let stage=0,saved=true;
try{stage=clamp(parseInt(localStorage.getItem(key),10)||0,0,3)}catch{saved=false}
const hero={x:.47,z:2.01,heading:.34,walk:0}, held=new Set(), pointers=new Map();
let route=[],explore=false,door=0,zoom=1,autoPitch=.53,hidden=false,deadline=0,walking=false;
const note=$('note'),action=$('action'),hud=$('hud');
const dist=([x,z])=>hypot(hero.x-x,hero.z-z);
const inside=()=>Street.inside(hero.x,hero.z);
const near=()=>stage<3&&dist(spots[stage])<.6&&inside()===(stage===1)&&Street.line(hero.x,hero.z,...spots[stage]);
function wake(){
  deadline=performance.now()+4400;
  hud.classList.toggle('hide',hidden);
}
function refresh(){
  const hint=!explore?'拖动旋转 · 滚轮或双指缩放 · 点人物探索':stage<3?W.story[stage].hint:'伞已经挂回门口 · 打开手记重温这场雨';
  if($('tip').textContent!==hint)$('tip').textContent=hint;
  const label=!explore?'走进街角':stage===3?'翻开手记':near()?W.story[stage].action:'走向'+['雨伞','柜台','伞架'][stage];
  if(action.textContent!==label)action.textContent=label;
  Object.assign(canvas.dataset,{stage,inside:String(inside()),mode:explore?'walk':'view',x:hero.x.toFixed(3),z:hero.z.toFixed(3)});
}
function enter(){
  if(!explore){explore=true;zoom=width<600?2.65:1.72}
  wake();refresh();
}
function home(){
  explore=false;route=[];held.clear();view.yaw=.435;autoPitch=.53;zoom=1;hidden=false;wake();refresh();
}
function show(k,title,text){
  held.clear();route=[];$('kicker').textContent=k;$('title').textContent=title;$('text').textContent=text;
  note.showModal();
}
function book(){
  const stories=W.story.slice(0,stage).map(s=>s.title+'\n'+s.text);
  if(stage<3)stories.push('接下来，'+W.story[stage].hint+'。');
  stories.push('拖动旋转，滚轮或双指缩放。点地面移动，也可用 WASD 或方向键，Shift 跑步，E 互动。H 隐藏界面，Esc 回到全景。');
  if(!saved)stories.push('本机存档不可用，本次进度仅在页面打开期间保留。');
  show('雨夜手记   /   '+stage+' · 3',W.world_name,stories.join('\n\n'));
}
function go(x,z){
  enter();route=Street.path(hero.x,hero.z,x,z);
}
function interact(){
  if(!explore)return enter();
  if(stage===3)return book();
  if(!near())return go(...spots[stage]);
  const story=W.story[stage++];
  try{localStorage.setItem(key,String(stage))}catch{saved=false}
  refresh();show(W.shop+'   /   0'+stage,story.title,story.text+(saved?'':'\n本机存档不可用。'));
}
$('home').onclick=home;$('book').onclick=book;action.onclick=interact;
$('next').onclick=()=>note.close();note.onclose=()=>{wake();canvas.focus()};
let sound;
$('audio').onclick=async()=>{
  if(!sound){
    const audio=new AudioContext(),buf=audio.createBuffer(1,audio.sampleRate*3,audio.sampleRate);
    const data=buf.getChannelData(0);let prev=0;
    for(let i=0;i<data.length;i++)data[i]=prev=prev*.84+(Math.random()-.5)*.061;
    const src=audio.createBufferSource();src.buffer=buf;src.loop=true;src.connect(audio.destination);src.start();sound=audio;
    await audio.resume();
  }else if(sound.state==='running')await sound.suspend();else await sound.resume();
  $('audio').textContent=sound.state==='running'?'Ⅱ':'♫';wake();
};
function move(dx,dz){
  const p=hero;
  if(Street.line(p.x,p.z,p.x+dx,p.z))p.x+=dx;
  if(Street.line(p.x,p.z,p.x,p.z+dz))p.z+=dz;
  p.heading=Math.atan2(dx,dz);
}
function tick(dt){
  const pressed=(a,b)=>Number(held.has(a)||held.has(b));
  const u=pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft'),v=pressed('KeyS','ArrowDown')-pressed('KeyW','ArrowUp');
  const a=view.yaw,speed=dt*(held.has('ShiftLeft')||held.has('ShiftRight')?4.3:2.55);
  walking=false;
  if(u||v){
    route=[];walking=true;const k=speed/hypot(u,v);move(k*(cos(a)*u+sin(a)*v),k*(cos(a)*v-sin(a)*u));
  }else if(route.length){
    const [x,z]=route[0],d=dist(route[0]),k=min(1,speed/(d||1));
    const dx=(x-hero.x)*k,dz=(z-hero.z)*k;
    if(Street.line(hero.x,hero.z,hero.x+dx,hero.z+dz)){
      hero.heading=Math.atan2(dx,dz);hero.x+=dx;hero.z+=dz;
      if(d<=speed+.001)route.shift();walking=true;
    }else route=[];
  }
  if(walking)hero.walk+=dt*12;
  const f=min(1,dt*7.5),cut=explore&&inside();
  const want=abs(hero.x)<1.05&&abs(hero.z-.15)<1.2?1:0;
  door+=(want-door)*min(1,dt*14);
  view.zoom+=(zoom-view.zoom)*f;
  view.pitch+=((cut?max(autoPitch,.89):autoPitch)-view.pitch)*f;
  const follow=explore?clamp((view.zoom-1)*1.48,0,1):0;
  view.x+=(hero.x*follow-view.x)*f;view.z+=(hero.z*follow-view.z)*f;
  view.y+=(1.61-.74*follow-view.y)*f;
  if(!hidden&&performance.now()>deadline&&!explore)hud.classList.add('hide');
  refresh();
}
const keys=['KeyW','KeyS','KeyA','KeyD','ArrowLeft','ArrowUp','ArrowDown','ArrowRight','ShiftLeft','ShiftRight'];
addEventListener('keydown',e=>{
  if(note.open||e.ctrlKey||e.metaKey)return;
  if(keys.includes(e.code)){e.preventDefault();enter();held.add(e.code);return}
  if(e.repeat)return;
  if(e.code==='KeyE')interact();
  if(e.code==='Escape')home();
  if(e.code==='KeyH'){hidden=!hidden;wake()}
});
addEventListener('keyup',e=>held.delete(e.code));
addEventListener('blur',()=>{held.clear();pointers.clear()});
const gap=()=>{const [a,b]=pointers.values();return hypot(a.x-b.x,a.y-b.y)};
const magnify=q=>{zoom=clamp(zoom*q,.68,5)};
canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.001));wake()};
canvas.onpointerdown=e=>{
  wake();canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,d:0});
  if(pointers.size>1)for(const p of pointers.values())p.d=10;
};
canvas.onpointermove=e=>{
  const p=pointers.get(e.pointerId);
  if(!p){if(e.movementX||e.movementY)wake();return}
  const dx=e.clientX-p.x,dy=e.clientY-p.y,g=pointers.size===2?gap():0;
  p.x=e.clientX;p.y=e.clientY;p.d+=hypot(dx,dy);
  if(g>0)magnify(gap()/g);
  else if(pointers.size===1&&p.d>4){
    view.yaw-=dx*.008;autoPitch=clamp(autoPitch+dy*.006,.24,1.34);
  }
};
canvas.onpointercancel=e=>pointers.delete(e.pointerId);
function hitCat(x,y){
  const [u,v]=project(-2.42,.32,.68);
  return hypot(u-x,v-y)<scale*.37;
}
canvas.onpointerup=e=>{
  const p=pointers.get(e.pointerId);pointers.delete(e.pointerId);
  if(!p||p.d>6)return;
  
  if(hidden){hidden=false;wake();return}
  if(hitCat(p.x,p.y)){
    if(dist([-2.42,.68])<1.22&&!inside())show(W.shop,'屋檐下的常客','小猫把尾巴绕到脚边，往屋檐里面挪了半步，给你留了个位置。');
    else go(-2.28,1.23);
    return;
  }
  const hit=(pt,r)=>hypot(p.x-pt[0],p.y-pt[1])<r;
  if(!explore&&hit(project(hero.x,.76,hero.z),max(24,scale*.79)))return enter();
  if(stage<3&&hit(project(spots[stage][0],.8,spots[stage][1]),max(24,scale*.77))){
    if(explore&&near())interact();else go(...spots[stage]);return;
  }
  if(hit(project(0,1.19,.2),scale*.8)&&!inside())return go(0,-.86);
  go(...ground(p.x,p.y));
};
function figure(t){
  const {x,z,heading:a}=hero;
  const pt=(u,y,v)=>[x+cos(a)*u+sin(a)*v,y,z+cos(a)*v-sin(a)*u];
  const step=walking?sin(hero.walk):0,bob=abs(step)*.045;
  ball(x,z>2.71||x>4.44?-.054:.025,z,.34,.014,.255,'353049');
  for(const i of [-1,1]){
    const k=i*step;
    rod(pt(i*.105,.48,0),pt(i*.12,.14,.16*k),.084,navy);
    ball(...pt(i*.12,.127,.16*k+.026),.099,.102,.145,'573847');
    rod(pt(i*.196,.74+bob,0),pt(i*.27,.49+bob,-.11*k),.083,W.coat);
    ball(...pt(i*.27,.47+bob,-.11*k),.075,.08,.075,'ffc5a1');
  }
  pole(x,.34+bob,z,.269,.468,W.coat,10,.18);
  ball(...pt(0,.95+bob,0),.326,.338,.32,W.coat);
  ball(...pt(0,.942+bob,.143),.256,.242,.208,'ffcba6');
  ball(...pt(0,1.104+bob,.093),.274,.132,.252,'553335');
  for(const i of [-1,1])ball(...pt(i*.098,.959+bob,.336),.023,.04,.025,'271c36',6);
  pole(x,1.14+bob,z,.393,.082,W.coat,14,.31);
  ball(x,1.194+bob,z,.289,.168,.29,W.coat);
  ball(...pt(0,.606+bob,-.217),.217,.244,.12,'a35035');
  if(stage===1||stage===2&&inside())rod(pt(.28,.19,.03),pt(.28,.77,.03),.031,W.umbrella,8,.091);
  if(stage===2&&!inside())umbrella(x,1.52,z,.77,W.umbrella);
}
function renderActors(t,cut){
  start();
  if(!cut)doors(door);
  if(stage===0)umbrella(2.48,.46,1.36,.54,W.umbrella);
  if(stage===3)umbrella(-1.38,1.025,.66,.55,W.umbrella);
  figure(t);
  // Shop cat.
  ball(-2.42,.22,.68,.21,.23,.27,'db874e');
  ball(-2.4,.46,.76,.204,.194,.185,'ffa865');
  for(const d of [-1,1]){
    pole(-2.4+.117*d,.56,.76,.09,.16,'e58349',5,.009);
    ball(-2.4+.077*d,.48,.93,.022,.027,.02,navy,5);
  }
  wire([[-2.56,.17,.65],[-2.77,.19,.52],[-2.87,.32+.064*sin(3*t),.59]],.043,'f4ae69');
  finish('actors',true);draw('actors');
}
const drops=Array.from({length:620},()=>[rnd()*11.8-5.9,rnd()*11.8-5.9,rnd()]);
function atmosphere(t,cut){
  ctx.clearRect(0,0,width,height);
  ctx.globalCompositeOperation='screen';
  function glow(x,y,z,r,c){c='#'+c;
    const [u,v]=project(x,y,z);r*=scale;
    const g=ctx.createRadialGradient(u,v,0,u,v,r);g.addColorStop(0,c+'78');g.addColorStop(.32,c+'38');g.addColorStop(1,c+'00');
    ctx.fillStyle=g;ctx.fillRect(u-r,v-r,r*2,r*2);
  }
  if(!cut&&cos(view.yaw)>0){
    for(const x of [-3.45,-1.46,.35,1.9])glow(x,2.36,.54,1.71,'ffad41');
    glow(3.18,1.37,.46,1.55,'47d6ff');
  }
  glow(-4.53,3.7,2.28,1.55,'ffb862');glow(4,3.46,2.24,.92,'ffa85c');
  ctx.lineWidth=1;
  for(let i=0;i<drops.length*W.rain;i++){
    const [x,z,k]=drops[i],f=(t*(1.12+k*.42)+k*37)%1,h=6.4*(1-f);
    if(x>-4.94&&x<2.85&&z<1.05&&z>-5&&(h<3.8||cut))continue;
    const [u,v]=project(x+h*.068,h,z);
    ctx.beginPath();
    if(f>.94){
      if(z<.38||x<-4.6||x>4.48)continue;
      ctx.strokeStyle='rgba(178,220,254,.34)';
      const [a,b]=project(x,0,z),r=scale*(f-.94)*2.36;
      ctx.ellipse(a,b,r,r*sin(view.pitch),0,0,TAU);
    }else{
      ctx.strokeStyle='rgba(181,213,251,'+(.105+.24*k)+')';
      ctx.moveTo(u,v);ctx.lineTo(...project(x+h*.068-.013,h-.12-.15*k,z));
    }
    ctx.stroke();
  }
  ctx.globalCompositeOperation='source-over';
  if(explore&&!hidden&&stage<3){
    const [x,z]=spots[stage],[u,v]=project(x,1.33+.07*sin(3*t),z);
    ctx.fillStyle='#fff1ad';ctx.shadowColor='#ff9d33';ctx.shadowBlur=9;
    ctx.beginPath();ctx.moveTo(u,v-7);ctx.lineTo(u+5,v);ctx.lineTo(u,v+7);ctx.lineTo(u-5,v);ctx.closePath();ctx.fill();ctx.shadowBlur=0;
  }
}
let last=performance.now();
function frame(now){
  const dt=clamp((now-last)/1000,0,.083),t=now/1000;last=now;
  tick(dt);beginFrame(t);
  // Hide the upper storey if the camera looks at the player through the shop.
  let cut=explore&&inside();
  if(explore&&!cut){
    const reach=3.15/Math.tan(view.pitch);
    for(let d=.08;d<reach;d+=.09){
      if(Street.inside(hero.x+sin(view.yaw)*d,hero.z+cos(view.yaw)*d)){cut=true;break}
    }
  }
  draw('floor');if(!cut)draw('roof');renderActors(t,cut);atmosphere(t,cut);
  requestAnimationFrame(frame);
}
wake();frame(last);canvas.dataset.ready='true';
