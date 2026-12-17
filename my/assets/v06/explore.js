let player,current,route,visited,storageKey,selection,transient=false,arrival=false;
let stamp=0,elapsed=0,zoom=1,quiet=false,sceneIndex=0;
const pointers=new Map(),note=$('note'),go=$('go');
const types={experience:'经历',habit:'日常',relationship:'陪伴',interest:'兴趣',goal:'未来愿望',invention:'创作想象'};
function update(){
  const n=scene.places.length,p=scene.places[current];
  $('progress').textContent=scene.landscape+'  /  '+visited.size+' 个地点已点亮，共 '+n+' 个'+(transient?' · 本次有效':'');
  go.textContent=route.length?'前往'+scene.places[selection].name+' …':visited.has(p.id)?(visited.size===n?'重温 · '+p.name:'去下一站  →'):p.name+'   ·   '+p.action;
  go.disabled=!!route.length;
  Object.assign(canvas.dataset,{at:current,discovered:visited.size,land:scene.terrain,moving:String(!!route.length)});
}
function selectScene(i){
  sceneIndex=i;scene=W.choices[i];current=scene.spawn;route=[];selection=current;arrival=false;
  player=[...scene.places[current].stop];storageKey='my/v06/'+scene.world_id;
  transient=false;visited=new Set();
  try{
    const ids=JSON.parse(localStorage.getItem(storageKey)||'[]');
    for(const p of scene.places)if(ids.includes(p.id))visited.add(p.id);
  }catch{transient=true}
  document.body.dataset.land=scene.terrain;document.title=scene.title;
  $('title').textContent=scene.title;
  $('label').textContent='MY   /   '+(scene.fictional?'虚构样本 ':'记忆地景 ')+String(i+1).padStart(2,'0');
  Array.from($('worlds').children).forEach((b,k)=>b.setAttribute('aria-pressed',k===i));
  reset();buildLand();update();
}
function reset(){view.yaw=.36;view.pitch=.66;view.y=.77;view.zoom=1;zoom=1}
function plan(from,to){
  const q=[[from,[]]],seen=new Set([from]);
  for(const [at,list] of q){
    if(at===to)return list;
    for(const [a,b] of scene.paths){
      if(at!==a&&at!==b)continue;
      const next=at===a?b:a;
      if(!seen.has(next)){seen.add(next);q.push([next,list.concat(next)])}
    }
  }
  return [];
}
function travel(i){
  if(i===current&&!route.length){openPlace();return}
  selection=i;
  const start=route.length?[route[0]]:[];
  route=start.concat(plan(start[0]??current,i));arrival=true;update();
}
function openPlace(){
  const p=scene.places[current];visited.add(p.id);
  try{localStorage.setItem(storageKey,JSON.stringify([...visited]))}catch{transient=true}
  $('kind').textContent=types[p.kind]+'   /   '+p.action;
  $('name').textContent=p.name;$('story').textContent=p.caption;
  note.showModal();update();
}
function action(){
  if(route.length)return;
  const i=scene.places.findIndex(p=>!visited.has(p.id));
  if(visited.has(scene.places[current].id)&&i>=0)travel(i);else openPlace();
}
function walk(dt){
  if(!route.length)return;
  const [x,z]=scene.places[route[0]].stop,dx=x-player[0],dz=z-player[1],d=hypot(dx,dz);
  const k=min(1,dt*5.6/(d||1));player[0]+=dx*k;player[1]+=dz*k;
  if(k===1||d<.001){
    current=route.shift();update();
    if(!route.length&&arrival){arrival=false;openPlace()}
  }
}
function marker(x,z,y,c){
  disk(x,.078,z,.192,.014,'705d48');
  pole(x,.125+y,z,.174,.381,c,8,.117);
  ball(x,.618+y,z,.183,.196,.185,'ffca93');
  ball(x,.746+y,z,.217,.119,.22,c);
  disk(x,.721+y,z,.263,.046,c,12);
  for(const u of [-1,1]){
    ball(x+.074*u,.638+y,z+.164,.021,.029,.022,inkBlue,6);
    ball(x+.089*u,.143+y,z,.066,.072,.102,inkBlue,6);
  }
}
function animated(t){
  start();
  const [x,z]=player;
  marker(x,z,route.length?.064*abs(sin(t*12)):0,sea?'e95a38':'345481');
  const [u,v]=scene.places[0].stop;
  marker(u-.35,v+.19,.016*sin(t*3),sea?'275979':'c54c38');
  scene.places.forEach((p,i)=>{
    const [a,b]=p.at,[r,s]=p.stop,done=visited.has(p.id);
    disk(r,.082,s,.388,.023,done?'ffdf59':'f9e6b5',14);
    if(p.motif==='cat'){
      const j=a-.58+.08*sin(t*2);
      ball(j,.32,b+1,.16,.21,.15,'ffab47');
      ball(j,.55,b+1,.151,.143,.145,'ffab47');
      for(const h of [-.094,.094])pole(j+h,.62,b+1,.069,.133,'e77a31',5,.004);
    }
    if(!done)return;
    if(p.effect==='beam'){
      const q=t*.9;
      beam(a,3.1,b,a+2*cos(q),3.15,b+2*sin(q),.047,'ffdc78');
    }else if(p.effect==='basket'){
      const k=(t*.56)%1;
      ball(a-.78+1.56*k,1.26+3.7*k*(1-k),b,.13,.13,.13,'fe9941');
    }else if(p.effect==='bloom'){
      for(let k=-2;k<=2;k++)ball(a+k*.37,.89+.04*sin(t+k),b,.148,.145,.15,'ffb4aa',6);
    }else if(p.effect==='flag'){
      pole(a+.75,.18,b+.7,.031,1.74,wood);
      tri([a+.75,1.9,b+.7],[a+.75,1.55,b+.7],[a+1.21,1.72,b+.7+.12*sin(t*3)],brick);
    }else{
      const h=p.motif==='school'?3.65:2.78;
      for(let k=0;k<3;k++){
        const ang=k*TAU/3+t;
        ball(a+.39*cos(ang),h+.11*sin(ang*2),b+.39*sin(ang),.079,.1,.075,gold,6);
      }
    }
  });
  finish('people',true);draw('people');
}
function labels(){
  ctx.clearRect(0,0,width,height);
  if(quiet)return;
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='600 '+(width<600?11:13)+'px "Microsoft YaHei",sans-serif';
  const rects=[];
  scene.places.forEach((p,i)=>{
    const [a,b]=p.stop,[x,y]=project(a,.13,b);
    const w=ctx.measureText(p.name).width+22,h=width<600?23:26;
    const u=clamp(x,w/2+5,width-w/2-5);
    let v=y+22;
    // On the back path, avoid covering the school clock with the garden tag.
    if(forest && b< -1.8)v=y-scale*2.05;
    for(let k=0;k<6&&rects.some(r=>abs(r.u-u)<(w+r.w)/2+4&&abs(r.v-v)<h+2);k++)v+=h+4;
    if(x<0||x>width||y>height||y<0)return;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.strokeStyle='#423b33aa';ctx.stroke();
    ctx.fillStyle=current===i?'#223a45':visited.has(p.id)?'#ffe593':'#fffbeaee';
    ctx.beginPath();ctx.roundRect(u-w/2,v-h/2,w,h,h/2);ctx.fill();
    ctx.fillStyle=current===i?'#fff7df':'#253e44';ctx.fillText(p.name,u,v+1);
    rects.push({i,u,v,w});
  });
  labels.rects=rects;
}
function focusAt(x,y){
  if(quiet){toggle();return}
  const hit=labels.rects.find(r=>abs(x-r.u)<r.w/2+4&&abs(y-r.v)<17);
  if(hit)return travel(hit.i);
  let which=-1,best=Infinity;
  scene.places.forEach((p,i)=>{
    for(const [a,b,h] of [[...p.at,1],[...p.stop,.18]]){
      const [u,v]=project(a,h,b),d=hypot(x-u,y-v);
      if(d<best&&d<max(23,scale*1.22)){which=i;best=d}
    }
  });
  if(which>=0)travel(which);
}
function toggle(){quiet=!quiet;document.body.classList.toggle('quiet',quiet)}
function closer(k){zoom=clamp(zoom*k,.73,2.65)}
function gap(){const [a,b]=pointers.values();return hypot(a.x-b.x,a.y-b.y)}
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,d:0});
  if(pointers.size>1)for(const p of pointers.values())p.d=12;
};
canvas.onpointermove=e=>{
  const p=pointers.get(e.pointerId);if(!p)return;
  const dx=e.clientX-p.x,dy=e.clientY-p.y,g=pointers.size===2?gap():0;
  p.x=e.clientX;p.y=e.clientY;p.d+=hypot(dx,dy);
  if(g>0)closer(gap()/g);
  else if(p.d>4){view.yaw-=dx*.008;view.pitch=clamp(view.pitch+dy*.006,.24,1.37)}
};
canvas.onpointerup=e=>{
  const p=pointers.get(e.pointerId);pointers.delete(e.pointerId);
  if(p&&p.d<6)focusAt(p.x,p.y);
};
canvas.onpointercancel=e=>pointers.delete(e.pointerId);
canvas.onwheel=e=>{e.preventDefault();closer(Math.exp(-e.deltaY*.001))};
addEventListener('keydown',e=>{
  if(note.open||e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.code==='KeyH')toggle();
  if(e.code==='Escape'){reset();if(quiet)toggle()}
  if(e.code==='KeyE')action();
  if(e.code==='ArrowLeft'||e.code==='ArrowRight')view.yaw+=e.code==='ArrowLeft'?.12:-.12;
  if(e.code==='ArrowUp'||e.code==='ArrowDown')closer(e.code==='ArrowUp'?1.08:.92);
});
$('reset').onclick=reset;$('hide').onclick=toggle;
$('plus').onclick=()=>closer(1.2);$('minus').onclick=()=>closer(1/1.2);
$('close').onclick=()=>note.close();go.onclick=action;
$('worlds').hidden=W.choices.length===1;
W.choices.forEach((w,i)=>{
  const btn=document.createElement('button');btn.textContent=w.landscape;
  btn.onclick=()=>selectScene(i);$('worlds').append(btn);
});
function frame(now){
  const dt=clamp((now-stamp)/1000,0,.1);stamp=now;elapsed+=dt;
  walk(dt);
  view.zoom+=(zoom-view.zoom)*min(1,dt*9);
  const follow=clamp((view.zoom-1)*1.31,0,1);
  view.x+=(follow*player[0]-view.x)*min(1,dt*8);
  view.z+=(follow*player[1]-view.z)*min(1,dt*8);
  beginFrame(elapsed);draw('town');animated(elapsed);labels();requestAnimationFrame(frame);
}
upload();selectScene(0);frame(0);canvas.dataset.ready='true';
