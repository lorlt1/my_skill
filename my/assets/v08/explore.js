const types={experience:'经历',habit:'日常',relationship:'陪伴',interest:'兴趣',goal:'未来愿望',invention:'创作想象'};
const held=new Set(),pointers=new Map(),note=$('note'),go=$('go'),worldList=$('worlds');
const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
let current=0,room=null,player,space,outdoor,route=[],arrival=null;
let visited,storageKey,quiet=false,transient=false,zoom=1,overview=1,stamp=0,t=0,heading=.4,gait=0;
let axis=[0,0],finger,flash='',until=0,tagHits=[],previousCamera,selected=-1,sceneIndex;
const session=new Map();
let frameDelta=0;
function message(text){
  flash=text;until=t+2.6;
}
function nearest(){
  let best=-1,limit=1.02;
  scene.places.forEach((p,i)=>{
    const d=dist(p.stop,player);
    if(d<limit&&space.line(player,p.stop)){best=i;limit=d}
  });return best;
}
function update(){
  const n=scene.places.length,i=room?current:nearest(),next=scene.places.findIndex(p=>!visited.has(p.id));
  const p=scene.places[i],touch=width<=690||matchMedia('(pointer:coarse)').matches;
  let tip=touch?'摇杆行走 · 点地标前往 · 双指缩放':'WASD 行走 · Shift 奔跑 · E 互动 · 拖动旋转';
  let label='前往 '+scene.places[next<0?0:next].name;
  if(room){
    label=p.action;
    tip='走近'+room.title+'，或点击下方按钮';
    if(dist(player,room.target)<.8)tip=room.title+' · '+types[p.kind];
    if(visited.has(p.id))label='重温 · '+p.name;
    if(!route.length)tip=p.encounter.role+' · '+(visited.has(p.id)?'欢迎回来':'点我或'+room.title+'开始');
  }else if(i>=0){
    label=p.room?'进入 '+p.name:p.action;
    if(visited.has(p.id)&&next>=0){
      label='下一站 · '+scene.places[next].name;
      tip=touch?'点当前地标可再次访问':'按 E 再次访问 · 点击下方按钮前往下一站';
    }
  }
  if(route.length){label='停止前往';tip=selected>=0?'前往 '+scene.places[selected].name:'正在行走'}
  if(t<until)tip=flash;
  if(go.textContent!==label)go.textContent=label;
  if($('tips').textContent!==tip)$('tips').textContent=tip;
  const info=(room?scene.places[current].name:scene.landscape)+'   '+visited.size+' / '+n+(transient?' · 仅本次':'');
  if($('count').textContent!==info){
    $('count').textContent=info;
    $('dots').replaceChildren(...scene.places.map(p=>{
      const dot=document.createElement('i');dot.className=visited.has(p.id)?'lit':'';return dot;
    }));
  }
  Object.assign(canvas.dataset,{land:scene.terrain,discovered:visited.size,indoor:room?scene.places[current].id:'',moving:!!route.length,x:player[0].toFixed(2),z:player[1].toFixed(2)});
}
function reset(){
  zoom=1;view.yaw=room?.28:.39;view.pitch=room?.71:.64;
  view.x=0;view.y=room?.95:.77;view.z=0;
}
function cancel(){route=[];arrival=null;selected=-1}
function release(){held.clear();pointers.clear();axis=[0,0];finger=null;$('stick').style.transform=''}
function selectScene(i){
  cancel();release();if(note.open)note.close();
  sceneIndex=i;scene=W.choices[i];room=null;until=0;tagHits=[];current=scene.spawn;
  storageKey='my/v08/'+scene.world_id;transient=false;
  if(!session.has(storageKey)){
    let entries=[];
    try{entries=JSON.parse(localStorage.getItem(storageKey)||'[]')}catch{transient=true}
    const checked=new Map();
    if(Array.isArray(entries))for(const row of entries){
      if(Array.isArray(row)&&scene.places.some(p=>p.id===row[0])&&[0,1].includes(row[1]))checked.set(row[0],row[1]);
    }
    session.set(storageKey,checked);
  }
  visited=session.get(storageKey);
  player=[...scene.places[current].junction];outdoor=space=walkingSpace(scene);
  if(!space.free(...player))player=[...scene.places[current].stop];
  document.body.dataset.land=scene.terrain;document.title=scene.title;$('title').textContent=scene.title;$('title').title=scene.title;
  $('label').textContent='MY   /   '+(scene.fictional?'重逢 · 虚构样本  ':'记忆重逢  ')+String(i+1).padStart(2,'0');
  [...worldList.children].forEach((b,k)=>b.setAttribute('aria-pressed',k===i));
  $('leave').hidden=true;reset();outside();makeHosts();update();
}
function enter(i){
  const p=scene.places[i];
  if(room||!p.room||dist(player,p.stop)>1.02||!space.line(player,p.stop))return;
  release();cancel();current=i;room=p.room;until=0;tagHits=[];
  previousCamera=[view.yaw,view.pitch,zoom];
  space=walkingSpace(scene,room);player=[...room.entry];heading=PI;
  insideModel({...room,fixtures:room.fixtures.filter(([kind])=>kind!=='resident')},p);reset();$('leave').hidden=false;update();
}
function exitRoom(){
  if(!room)return;
  release();cancel();room=null;space=outdoor;tagHits=[];until=0;
  player=[...scene.places[current].stop];heading=.1;
  [view.yaw,view.pitch,zoom]=previousCamera;view.x=0;view.y=.77;view.z=0;
  $('leave').hidden=true;update();
}
function reveal(i){
  const p=scene.places[i],spot=room?room.target:p.stop;
  if(dist(player,spot)>1.02||!space.line(player,spot)||Boolean(room)!==Boolean(p.room))return;
  cancel();release();current=i;
  note.showModal();
  beginActivity(p,visited.has(p.id)?'again':'play');update();
}
function navigate(point,callback=null,i=-1){
  if(note.open)return;
  cancel();until=0;
  const steps=space.path(player,point);
  if(!steps){message('这里走不到，试试旁边的空地');return}
  route=steps;arrival=callback;selected=i;update();
}
function visit(i){
  if(room)return;
  const p=scene.places[i],done=()=>p.room?enter(i):reveal(i);
  if(nearest()===i)done();else navigate(p.stop,done,i);
}
function examine(){
  if(!room)return;
  if(dist(player,room.target)<.79&&space.line(player,room.target))reveal(current);
  else navigate(room.target,()=>reveal(current),current);
}
function action(){
  if(route.length){cancel();update();return}
  if(room)return examine();
  const i=nearest(),j=scene.places.findIndex(p=>!visited.has(p.id));
  if(i>=0&&(!visited.has(scene.places[i].id)||j<0))visit(i);
  else visit(j>=0?j:0);
}
function walk(dt){
  if(note.open)return;
  const pressed=(a,b)=>Number(held.has(a)||held.has(b));
  const u=pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft')+axis[0];
  const v=pressed('KeyS','ArrowDown')-pressed('KeyW','ArrowUp')+axis[1];
  const before=player;
  if(hypot(u,v)>.08){
    cancel();
    const a=view.yaw,k=dt*(held.has('ShiftLeft')||held.has('ShiftRight')||hypot(...axis)>.9?5.9:3.33)/max(1,hypot(u,v));
    player=space.slide(player,k*(u*cos(a)+v*sin(a)),k*(v*cos(a)-u*sin(a)));
    if(room&&abs(player[0])<.66&&player[1]>2.59&&player[1]>before[1])return exitRoom();
  }else if(route.length){
    const target=route[0],d=dist(target,player),k=min(1,dt*4.75/(d||1));
    const step=player.map((x,i)=>x+k*(target[i]-x));
    if(!space.line(player,step)){cancel();message('前方有障碍');return}
    player=step;
    if(d<.001||k===1){
      player=[...route.shift()];
      if(!route.length){const done=arrival;cancel();if(done){done();return}}
    }
  }
  if(dist(before,player)>.00001){
    heading=Math.atan2(player[0]-before[0],player[1]-before[1]);gait+=dist(before,player)*3.98;
  }
}
function person(){
  const [x,z]=player,s=sin(heading),c=cos(heading),color=sea?'ee6244':forest?'dd7045':'33598a';
  const step=held.size||route.length||hypot(...axis)>.08?sin(gait):0;
  const base=room?.032:.082,bob=.036*abs(step);
  const at=(a,b,d)=>[x+c*a+s*d,b+base,z-s*a+c*d];
  disk(x,base,z,.251,.014,'69534a',12);
  for(const i of [-1,1]){
    const a=i*.091;
    rod(at(a,.303,0),at(a,.093,i*step*.133),.072,'36405a',7);
    ball(...at(a,.061,i*step*.133+.035),.077,.067,.113,'604139',6);
    rod(at(i*.117,.504+bob,0),at(i*.197,.314+bob,-i*step*.096),.071,color,7);
    ball(...at(i*.197,.291+bob,-i*step*.096),.055,.069,.063,'f6b78a',5);
  }
  pole(x,base+.231+bob,z,.194,.342,color,10,.153);
  ball(...at(0,.72+bob,0),.221,.235,.216,'ffca93');
  ball(...at(0,.788+bob,-.047),.232,.206,.211,'523637');
  ball(...at(0,.412+bob,-.165),.151,.17,.096,'b15f3b');
  for(const i of [-1,1])ball(...at(i*.079,.717+bob,.198),.019,.027,.019,'331f31',5);
  disk(x,base+.837+bob,z,.287,.052,color,14);ball(...at(0,.895+bob,0),.223,.119,.221,color);
  ball(...at(0,1.027+bob,0),.042,.039,.042,gold,5);
}
function animated(time){
  gl.uniform3f(U.walker,0,0,0);
  start();person();cast(time);
  if(route.length){
    const dest=route[route.length-1];disk(dest[0],.095,dest[1],.165+.036*sin(time*6),.027,'fff0ad',12);
  }
  if(room){
    const p=scene.places[current];
    if(note.open&&activity?.phase==='play'&&p.motif==='studio'&&activity.fraction>0){
      const glow=activity.fraction;
      const color=glow>.65?'fff6ba':glow>.33?'ffd684':'edb77a';
      pole(0,1.715,-.96,.41,.38,color,12,.226);
      for(const k of [-1,1])ball(.52*k,1.74+.08*sin(time*4),-.96,.08*glow,.1*glow,.08*glow,color,6);
    }else if(visited.has(p.id)){
      if(room.object==='lamp'){
        pole(0,1.715,-.96,.408,.382,tint(p,true),12,.225);
        disk(0,1.715,-.96,.419,.042,'fffcd5');
      }else if(room.object==='camera'){
        for(let j=-1;j<=1;j++){
          const x=.7*j;
          box(x,1.69,-2.54,.55,.68,.075,white);
          box(x,1.73,-2.49,.446,.438,.043,tint(p));
          if(j===0&&/鞋|shoes?/i.test(p.caption)){
            for(const u of [-.1,.1]){
              box(u,1.74,-2.448,.074,.158,.024,inkBlue);
              box(u+.029,1.68,-2.448,.132,.062,.041,inkBlue);
            }
          }else disk(x,1.7,-2.452,.054,.141,gold);
        }
      }else if(room.object==='seed'){
        for(let j=-1;j<=1;j++)for(let k=0;k<5;k++){
          const a=k*TAU/5+time*.36;
          ball(j*.71+.125*cos(a),1.775+.12*sin(a),-.96,.078,.086,.071,j?tint(p,true):tint(p),6);
        }
      }
      for(let k=0;k<4;k++){
        const a=time*2+k*PI*.5;
        ball(.63*cos(a),1.77+.13*sin(3*a),-.98+.47*sin(a),.052,.076,.052,gold,5);
      }
    }
  }else effects(time);
  finish('people',true);draw('people');
}
function effects(t){
  scene.places.forEach((p,i)=>{
    const [a,b]=p.at,[r,s]=p.stop,done=visited.has(p.id);
    disk(r,.087,s,.388,.007,done?'ffdf59':'f9e6b5',14);
    if(p.motif==='cat'){
      const j=a-.58+.08*sin(t*2);
      ball(j,.32,b+1,.16,.21,.15,'ffab47');
      ball(j,.55,b+1,.151,.143,.145,'ffab47');
      for(const h of [-.094,.094])pole(j+h,.62,b+1,.069,.133,'e77a31',5,.004);
    }
    if(!done){
      if(note.open&&activity?.phase==='play'&&activity.p===p&&p.motif==='pier'){
        const y=.62+activity.fraction*1.28;
        pole(a+.75,.18,b+.7,.031,1.74,wood);
        tri([a+.75,y,b+.7],[a+.75,y-.35,b+.7],[a+1.21,y-.18,b+.7+.12*sin(t*3)],gold);
      }
      return;
    }
    souvenir(p);
    if(p.effect==='beam'){
      const q=t*.9;
      beam(a,3.1,b,a+2*cos(q),3.15,b+2*sin(q),.047,tint(p,true));
    }else if(p.effect==='basket'){
      const k=(t*.56)%1;
      ball(a-.78+1.56*k,1.26+3.7*k*(1-k),b,.13,.13,.13,tint(p));
    }else if(p.effect==='bloom'){
      for(let k=-2;k<=2;k++)ball(a+k*.37,.89+.04*sin(t+k),b,.148,.145,.15,tint(p),6);
    }else if(p.effect==='flag'){
      pole(a+.75,.18,b+.7,.031,1.74,wood);
      tri([a+.75,1.9,b+.7],[a+.75,1.55,b+.7],[a+1.21,1.72,b+.7+.12*sin(t*3)],tint(p));
    }else{
      const h=p.motif==='school'?3.65:2.78;
      for(let k=0;k<3;k++){
        const ang=k*TAU/3+t;
        ball(a+.39*cos(ang),h+.11*sin(ang*2),b+.39*sin(ang),.079,.1,.075,gold,6);
      }
    }
  });
}
function labels(){
  ctx.clearRect(0,0,width,height);tagHits=[];
  if(quiet||note.open)return;
  const compact=width<600||scene.places.length>7;
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='600 '+(compact?11:13)+'px "Microsoft YaHei",sans-serif';
  function tag(point,y,name,i,active=false,seen=false,offset=22){
    const [x,v]=project(point[0],y,point[1]);
    if(x<0||x>width||v<0||v>height)return;
    const w=ctx.measureText(name).width+22,h=compact?23:27;
    const u=clamp(x,w/2+4,width-w/2-4);
    let b=v+offset;
    const [px,py]=project(player[0],.58,player[1]);
    if(abs(px-u)<w/2+.31*scale&&abs(py-b)<h/2+.54*scale)b=py+.6*scale+h/2+4;
    for(let k=0;k<10&&tagHits.some(r=>abs(r.u-u)<(w+r.w)/2+4&&abs(r.v-b)<h+3);k++){
      b=v+offset+(k%2?-1:1)*(h+4)*(1+Math.floor(k/2));
    }
    if(b<h/2||b>height-h/2)return;
    ctx.beginPath();ctx.moveTo(x,v);ctx.lineTo(u,b);ctx.strokeStyle='#39291985';ctx.stroke();
    ctx.fillStyle=active?'#223d44':seen?'#ffe399':'#fffcefef';
    ctx.beginPath();ctx.roundRect(u-w/2,b-h/2,w,h,h/2);ctx.fill();
    ctx.fillStyle=active?'#fff4c6':'#273937';ctx.fillText(name,u,b+1);
    tagHits.push({i,u,v:b,w});
  }
  if(room){
    tag([0,-.99],1.79,room.title,-1,true,false,-27);
    tag([-1.79,-.76],1.23,scene.places[current].encounter.role,-3,false,false,-22);
    tag(room.entry,.08,'出口',-2);
  }else{
    const i=nearest();
    scene.places.forEach((p,k)=>{
      tag(p.stop,.11,p.name,k,i===k,visited.has(p.id));
    });
  }
}
function focusAt(x,y){
  if(quiet){toggle();return}
  const hit=tagHits.find(r=>abs(x-r.u)<r.w/2+4&&abs(y-r.v)<16);
  if(hit){
    if(hit.i===-1||hit.i===-3)return examine();
    if(hit.i===-2)return navigate(room.entry,exitRoom);
    return visit(hit.i);
  }
  if(talkAt(x,y))return;
  if(room){
    const [a,b]=project(0,1,-.96);
    if(abs(a-x)<1.29*scale&&abs(b-y)<.7*scale)return examine();
  }else{
    let target=-1,best=Infinity;
    scene.places.forEach((p,k)=>{
      const [u,v]=project(p.at[0],.94,p.at[1]),d=hypot(x-u,y-v);
      if(d<max(18,scale*1.12)&&d<best){best=d;target=k}
    });
    if(target>=0)return visit(target);
  }
  navigate(ground(x,y));
}
function toggle(){
  quiet=!quiet;release();document.body.classList.toggle('quiet',quiet);
}
function closer(factor){zoom=clamp(zoom*factor,.74,room?2.05:4.3)}
function gap(){const [a,b]=pointers.values();return hypot(a.x-b.x,a.y-b.y)}
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,d:0});
  if(pointers.size>1)for(const p of pointers.values())p.d=10;
};
canvas.onpointermove=e=>{
  const p=pointers.get(e.pointerId);if(!p)return;
  const dx=e.clientX-p.x,dy=e.clientY-p.y,g=pointers.size===2?gap():0;
  p.x=e.clientX;p.y=e.clientY;p.d+=hypot(dx,dy);
  if(g>0)closer(gap()/g);
  else if(p.d>4){view.yaw-=dx*.008;view.pitch=clamp(view.pitch+dy*.006,room?.46:.29,1.33)}
};
canvas.onpointerup=e=>{
  const p=pointers.get(e.pointerId);pointers.delete(e.pointerId);
  if(p&&p.d<6)focusAt(p.x,p.y);
};
canvas.onpointercancel=e=>pointers.delete(e.pointerId);
canvas.onwheel=e=>{e.preventDefault();closer(Math.exp(-e.deltaY*.001))};
const pad=$('pad');
pad.onpointermove=e=>{
  if(e.pointerId!==finger)return;
  const rect=pad.getBoundingClientRect(),a=e.clientX-rect.left-rect.width/2,b=e.clientY-rect.top-rect.height/2;
  const d=max(rect.width*.32,hypot(a,b));
  axis=[a/d,b/d];$('stick').style.transform='translate('+axis[0]*27+'px,'+axis[1]*27+'px)';
};
pad.onpointerdown=e=>{
  if(finger!=null)return;
  if(!room&&zoom<1.13)zoom=width<600?2.46:1.61;
  finger=e.pointerId;pad.setPointerCapture(finger);pad.onpointermove(e);
};
pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{
  if(e.pointerId===finger){finger=null;axis=[0,0];$('stick').style.transform=''}
};
addEventListener('keydown',e=>{
  if(note.open||e.ctrlKey||e.altKey||e.metaKey)return;
  if(/^(Key[WASD]|Arrow(Up|Down|Left|Right)|Shift(Left|Right))$/.test(e.code)){
    e.preventDefault();held.add(e.code);
    if(!e.code.startsWith('Shift')){cancel();if(!room&&zoom<1.13)zoom=width<600?2.46:1.61}
    return;
  }
  if(e.repeat)return;
  if(e.code==='KeyH')toggle();
  if(e.code==='Escape'){cancel();if(quiet)toggle();else if(room)exitRoom();else reset()}
  if(e.code==='KeyE'){
    const i=room?-1:nearest();
    if(i>=0&&!route.length)visit(i);else action();
  }
  if(e.code==='KeyQ')view.yaw-=.28;
  if(e.code==='KeyR')view.yaw+=.28;
});
addEventListener('keyup',e=>held.delete(e.code));
addEventListener('blur',release);
$('reset').onclick=reset;$('hide').onclick=toggle;$('leave').onclick=()=>navigate(room.entry,exitRoom);
$('plus').onclick=()=>closer(1.2);$('minus').onclick=()=>closer(1/1.2);
$('close').onclick=()=>note.close();go.onclick=action;
worldList.hidden=W.choices.length===1;
W.choices.forEach((w,i)=>{
  const btn=document.createElement('button');btn.textContent=w.landscape;
  btn.onclick=()=>selectScene(i);worldList.append(btn);
});
function frame(now){
  const dt=clamp((now-stamp)/1000,0,.085);stamp=now;t+=dt;frameDelta=dt;playTick(dt);
  walk(dt);
  const r=scene.radius,fit=room?min(width/10.2,height/10.65):min(width/(2*r+2.7),height/((2*r+1.6)*sin(view.pitch)+6.85*cos(view.pitch)+3.84));
  overview=fit/min(width/18.1,height/(16.98*sin(view.pitch)+6.18*cos(view.pitch)+2.4));
  const targetZoom=note.open?(room?.94:2.25):zoom;
  view.zoom=overview*targetZoom;
  const follow=clamp((targetZoom-1)*1.51,0,1);
  view.x+=(follow*player[0]-view.x)*min(1,dt*9);
  view.z+=(follow*player[1]-view.z)*min(1,dt*9);
  beginFrame(t);if(room)renderInside();else renderOutside();
  animated(t);labels();update();requestAnimationFrame(frame);
}
selectScene(0);frame(0);canvas.dataset.ready='true';
