'use strict';
// Floor coordinates are in metres. Use the same inflated footprints for taps and keys.
const Street = (() => {
  const blocks = [], radius = .215, inside = (x,z)=>x>-4.6&&x<2.5&&z<.12&&z>-4.6;
  function block(x,z,w,d){blocks.push([x-w/2-radius,z-d/2-radius,x+w/2+radius,z+d/2+radius])}
  function free(x,z){
    return Math.abs(x)<5.72 && Math.abs(z)<5.72 && !blocks.some(([l,b,r,t])=>x>l&&x<r&&z>b&&z<t);
  }
  function line(x,z,X,Z){
    const n=Math.ceil(Math.hypot(X-x,Z-z)/.05);
    for(let i=1;i<=n;i++)if(!free(x+(X-x)*i/n,z+(Z-z)*i/n))return false;
    return true;
  }
  function path(x,z,X,Z){
    if(!free(x,z))return [];
    if(free(X,Z)&&line(x,z,X,Z))return [[X,Z]];
    const size=77, N=size*size, coord=i=>i*.15-5.7;
    const parent=new Int32Array(N).fill(-1), queue=[];
    let best=-1,dist=Infinity;
    for(let i=0;i<N;i++){
      const u=coord(i%size),v=coord(Math.floor(i/size));
      if(Math.hypot(u-x,v-z)<.27&&line(x,z,u,v)){parent[i]=i;queue.push(i)}
    }
    for(let j=0;j<queue.length;j++){
      const i=queue[j],u=coord(i%size),v=coord(Math.floor(i/size)),d=(X-u)**2+(Z-v)**2;
      if(d<dist){best=i;dist=d}
      if(d<.012)break;
      for(const k of [i-1,i+1,i-size,i+size]){
        if(parent[k]!==-1||Math.abs(i%size-k%size)>1)continue;
        const a=coord(k%size),b=coord(Math.floor(k/size));
        if(free(a,b)&&line(u,v,a,b)){parent[k]=i;queue.push(k)}
      }
    }
    if(best<0||dist>1.35**2)return [];
    const out=[];
    for(let i=best;;i=parent[i]){
      out.unshift([coord(i%size),coord(Math.floor(i/size))]);
      if(i===parent[i])break;
    }
    if(free(X,Z)&&line(...out[out.length-1],X,Z))out.push([X,Z]);
    const steps=[];
    for(let i=0;i<out.length;){
      let j=out.length-1;
      while(j>i&&!line(x,z,...out[j]))j--;
      [x,z]=out[j];steps.push([x,z]);i=j+1;
    }
    return steps;
  }
  return {free,inside,path,line,block,blocks};
})();
if(typeof module!=='undefined')module.exports=Street;
