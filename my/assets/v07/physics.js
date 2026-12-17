'use strict';
// All travel uses a swept disk, including diagonal keys and the smoothed click route.
function walkingSpace(scene, room=null){
  const pad=.204, radius=room?4:scene.radius, water=!room&&scene.terrain==='coast';
  const solids=[],circles=[],bridges=[],cell=1.6,bins=new Map();
  const hash=(i,j)=>i*512+j;
  function put(x,z,dx,dz,test){
    for(let i=Math.floor((x-dx)/cell);i<=Math.floor((x+dx)/cell);i++)
      for(let j=Math.floor((z-dz)/cell);j<=Math.floor((z+dz)/cell);j++){
        const k=hash(i,j);
        if(!bins.has(k))bins.set(k,[]);
        bins.get(k).push(test);
      }
  }
  function block(x,z,w,d){
    const a=w/2,b=d/2;solids.push([x,z,w,d]);
    put(x,z,a+pad,b+pad,(u,v)=>Math.max(0,Math.abs(u-x)-a)**2+Math.max(0,Math.abs(v-z)-b)**2<pad*pad);
  }
  function circle(x,z,r){
    circles.push([x,z,r]);
    put(x,z,r+pad,r+pad,(u,v)=>(u-x)**2+(v-z)**2<(r+pad)**2);
  }
  if(room)for(const [,x,z,w,d] of room.fixtures)block(x,z,w,d);
  else {
    for(const p of scene.places)block(...p.at,...p.footprint);
    for(const {model,at:[x,z],r} of scene.props){
      if(model==='fence'||model==='bench'||model==='hedge')block(x,z,2*r,model==='fence'?.12:.58);
      else if(model!=='flowers')circle(x,z,r);
    }
    if(water)for(const [[x,z],[u,v]] of scene.roads){
      const dx=u-x,dz=v-z,d2=dx*dx+dz*dz;
      if(d2>.0001)bridges.push([x,z,dx,dz,d2]);
    }
  }
  function shore(x,z){
    for(const [[a,b],r] of scene.islands)
      if((a-x)**2+(b-z)**2<(r-pad-.036)**2)return true;
    for(const [a,b,dx,dz,d2] of bridges){
      const t=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/d2));
      if((x-a-t*dx)**2+(z-b-t*dz)**2<(scene.bridge_width/2-pad-.09)**2)return true;
    }
    return false;
  }
  function free(x,z){
    if(!Number.isFinite(x+z))return false;
    if(room){
      if(Math.abs(x)>room.width/2-pad-.11||Math.abs(z)>room.depth/2-pad-.11)return false;
    }else if(x*x+z*z>(radius-pad-.07)**2||(water&&!shore(x,z)))return false;
    const nearby=bins.get(hash(Math.floor(x/cell),Math.floor(z/cell)));
    if(nearby)for(const hit of nearby)if(hit(x,z))return false;
    return true;
  }
  function line(a,b){
    const dx=b[0]-a[0],dz=b[1]-a[1],n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.043));
    for(let i=0;i<=n;i++)if(!free(a[0]+dx*i/n,a[1]+dz*i/n))return false;
    return true;
  }
  function slide(a,dx,dz){
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.045));
    let [x,z]=a;
    for(let i=0;i<n;i++){
      const u=x+dx/n,v=z+dz/n;
      if(free(u,v)){x=u;z=v}
      else if(free(u,z))x=u;
      else if(free(x,v))z=v;
    }
    return [x,z];
  }
  const step=.18,half=Math.ceil(radius/step),w=half*2+1;
  const pass=new Int8Array(w*w);
  const xy=k=>[(k%w-half)*step,(Math.floor(k/w)-half)*step];
  function path(a,b){
    if(!free(...a)||!free(...b))return null;
    if(line(a,b))return [b];
    const prev=new Int32Array(w*w).fill(-1),queue=[];
    const first=(Math.round(a[1]/step)+half)*w+Math.round(a[0]/step)+half;
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const k=first+i*w+j;
      if(k>=0&&k<prev.length&&line(a,xy(k))){prev[k]=k;queue.push(k)}
    }
    for(let q=0;q<queue.length;q++){
      const k=queue[q],p=xy(k);
      if(Math.hypot(p[0]-b[0],p[1]-b[1])<step*1.7&&line(p,b)){
        const points=[b];
        for(let j=k;;j=prev[j]){points.unshift(xy(j));if(j===prev[j])break}
        const route=[];let from=a;
        for(let j=0;j<points.length;){
          let t=points.length-1;
          while(t>j&&!line(from,points[t]))t--;
          from=points[t];route.push(from);j=t+1;
        }
        return route;
      }
      for(const j of [k+1,k-1,k+w,k-w,k+w+1,k+w-1,k-w-1,k-w+1]){
        if(prev[j]!==-1||pass[j]===-1||Math.abs(k%w-j%w)>1)continue;
        const next=xy(j);
        if(!pass[j])pass[j]=free(...next)?1:-1;
        if(pass[j]===1&&line(p,next)){prev[j]=k;queue.push(j)}
      }
    }
    return null;
  }
  return {free,line,path,slide,solids,circles};
}
if(typeof module!=='undefined')module.exports=walkingSpace;
