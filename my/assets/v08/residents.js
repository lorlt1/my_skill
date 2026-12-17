// Each actor has a home stop. Outdoor walks follow validated corridors and pause for visitors.
let hosts=[];
const coats=['c95038','34807d','61568c','bb7543','3973aa'];
function coat(p){return coats[(p.variant+scene.places.indexOf(p))%coats.length]}
function makeHosts(){
  hosts=[];
  scene.places.forEach((p,i)=>{
    if(p.room&&i!==scene.spawn)return;
    const [x,z]=p.stop;
    const candidates=[[x+1,z],[x-1,z],[x+.67,z+.65],[x-.67,z+.65],[x,z+.8]];
    const anchor=candidates.find(q=>outdoor.line(p.stop,q))||p.junction;
    let end=anchor;
    for(const q of [...scene.places.map(p=>p.junction),...candidates]){
      const d=dist(q,anchor);
      if(d<1.3)continue;
      const tip=anchor.map((v,k)=>v+(q[k]-v)*min(1,2.7/d));
      if(outdoor.line(anchor,tip)){end=tip;break}
    }
    hosts.push({p,i,anchor,end,pos:[...anchor]});
  });
}
function actor(p,x,z,yaw,beat,greeting){
  const c=cos(yaw),s=sin(yaw),color=coat(p),hair=['513829','423540','715338','46372c'][p.variant];
  const bob=.021*sin(t*3+p.variant),y=room?.02:.084;
  const pos=(u,h,v)=>[x+u*c+v*s,y+h+bob,z-u*s+v*c];
  disk(x,y,z,.259,.013,'71513e',10);
  for(const k of [-1,1]){
    rod(pos(k*.085,.35,0),pos(k*.093,.109,k*beat),.076,'344956',6);
    ball(...pos(k*.09,.067,k*beat+.04),.083,.071,.123,hair,6);
    const hand=k===1&&greeting?pos(.32+.06*sin(t*6),.79+.032*cos(t*6),.09):pos(k*.212,.376,-k*beat);
    rod(pos(k*.145,.569,0),hand,.065,color,6);ball(...hand,.069,.07,.067,'efad80',6);
  }
  pole(...pos(0,.258,0),.22,.396,color,8,.153);
  ball(...pos(0,.813,0),.239,.237,.226,'ffc28c',8);
  ball(...pos(0,.911,-.056),.249,.202,.21,hair,8);
  for(const k of [-1,1]){
    ball(...pos(k*.087,.82,.209),.022,.029,.017,'392c24',6);
    ball(...pos(k*.144,.767,.177),.032,.016,.013,'e98869',5);
  }
  if(['garden','greenhouse','pier','beacon'].includes(p.motif)){
    disk(...pos(0,1.01,0),.332,.036,'ffd18a',12);
    pole(...pos(0,1.021,0),.206,.133,'eeb35b',10,.158);
  }else if(p.motif==='studio'||p.motif==='library'){
    for(const k of [-1,1]){
      rod(pos(k*.086,.82,.219),pos(k*.086,.82,.235),.067,hair,9);
      rod(pos(k*.086,.82,.236),pos(k*.086,.82,.244),.048,'d1e8ea',9);
    }
    ball(...pos(0,1.085,-.097),.119,.116,.124,hair,6);
  }else{
    disk(...pos(0,1.013,0),.239,.043,color);
    ball(...pos(0,1.028,0),.221,.106,.215,color);
  }
  rod(pos(-.142,.639,.122),pos(.146,.639,.122),.047,visited.has(p.id)?tint(p,true):white,7);
}
function cast(time){
  if(room){
    const p=scene.places[current],near=dist(player,[-1.79,-.76])<2.8;
    actor(p,-1.79,-.76,clamp(Math.atan2(player[0]+1.79,player[1]+.76),-1.26,1.26),0,near);
    if(visited.has(p.id)){
      const dye=tint(p);
      // A little ceramic plaque on the desk keeps the chosen finish when the player returns.
      disk(1.061,1.122,-.68,.131,.057,white);
      disk(1.061,1.183,-.68,.105,.03,dye);
      if(p.motif==='cat')disk(0,1.475,-.96,.27,.065,dye);
    }
    return;
  }
  for(const h of hosts){
    const {p,i,anchor,end,pos}=h,near=dist(player,p.stop)<1.95;
    const f=near?0:.5-.5*cos(time*.69+i);
    const goal=anchor.map((q,k)=>q+(end[k]-q)*f);
    const d=dist(goal,pos);
    if(d>.001){
      const step=min(1,frameDelta*1.23/d);
      const next=pos.map((v,k)=>v+step*(goal[k]-v));
      if(dist(next,player)>.57||dist(next,player)>dist(pos,player))h.pos=next;
    }
    const [x,z]=h.pos,look=near?player:goal;
    if(dist(player,h.pos)>.43)
      actor(p,x,z,Math.atan2(look[0]-x,look[1]-z),d>.016?.109*sin(time*7):0,near);
  }
}
function souvenir(p){
  const [x,z]=p.at,ink=tint(p),shine=tint(p,true);
  if(p.room){
    // The matching porch lantern is visible before the room opens.
    const u=x-.86,v=z+1;
    pole(u,.13,v,.032,1.44,wood,6);pole(u,1.26,v,.166,.3,shine,8,.15);
    disk(u,1.23,v,.181,.043,ink,9);pole(u,1.56,v,.207,.154,ink,8,.036);
    if(p.motif==='studio'||p.motif==='home')for(const a of [-.54,.54])
      box(x+a,.84,z+.781,.369,.406,.04,shine,true);
  }
}
function talkAt(x,y){
  const hit=(u,v)=>{
    const [a,b]=project(u,.7,v);return hypot(x-a,y-b)<max(15,scale*.49);
  };
  if(room){
    if(hit(-1.79,-.76)){examine();return true}
  }else for(const h of hosts)if(hit(...h.pos)){visit(h.i);return true}
  return false;
}
