// V0.6 model studies. One set of primitives, composed from the public scene only.
let scene,sea,forest,roof,leaf,soil,light,inkBlue='32495a';
const white='ffefc8',wood='a16a49',brick='d66042',gold='ffc862';
function disk(x,y,z,r,h,col,n=24){pole(x,y,z,r,h,col,n)}
function beam(x,y,z,X,Y,Z,r,c){rod([x,y,z],[X,Y,Z],r,c,6)}
function conifer(x,z,h){
  pole(x,0,z,h*.062,h*.62,wood,6);
  for(let j=0;j<3;j++)pole(x,(.17+j*.215)*h,z,h*(.28-.046*j),h*.44,leaf[j],8,.012);
}
function maple(x,z,h){
  pole(x,0,z,.084,h*.7,wood,6);
  for(let k=0;k<4;k++){
    const a=k*2.36;
    ball(x+.27*cos(a),h*(.6+.092*k),z+.27*sin(a),h*.264,h*.29,h*.25,leaf[k%3],7);
  }
}
function pathDist(x,z){
  let d=Infinity;
  for(const [i,j] of scene.paths){
    const [a,b]=scene.places[i].stop,[u,v]=scene.places[j].stop,dx=u-a,dz=v-b;
    const t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1);
    d=min(d,hypot(x-a-dx*t,z-b-dz*t));
  }
  return d;
}
function clearSite(x,z,r){
  return pathDist(x,z)>r+.38&&scene.places.every(({at:[a,b],stop:[u,v]})=>
    hypot(x-a,z-b)>1.36+r&&hypot(x-u,z-v)>.47+r);
}
function terrain(){
  const ridge=scene.terrain==='ridge';
  if(sea){
    disk(0,-1.01,0,7.39,.22,'375773',54);
    disk(0,-.8,0,7.35,.47,'3893a8',54);
    disk(0,-.345,0,7.28,.065,'61c4c3',54);
    for(let i=0;i<190;i++){
      const a=rnd()*TAU,r=7.09*Math.sqrt(rnd());
      box(r*cos(a),-.272,r*sin(a),.09+rnd()*.42,.012,.035,i%4?'98ded0':'eef9dc');
    }
    for(const {at:[x,z],stop:[u,v]} of scene.places){
      for(const [a,b,r] of [[x,z,1.71],[u,v,1.03]]){
        pole(a,-.29,b,r+.34,.18,'f0d69e',14,r+.18);
        pole(a,-.11,b,r+.135,.109,soil,14,r);
      }
    }
    for(let i=0;i<19;i++){
      const a=rnd()*TAU,r=5.86+rnd()*.71,u=r*cos(a),v=r*sin(a);
      if(clearSite(u,v,.34))ball(u,-.3,v,.34,.33,.29,'72888c',6);
    }
  }else{
    const c=forest?'8e674b':'98634d';
    pole(0,-1.28,0,6.9,.19,'65483e',36,7.02);
    pole(0,-1.1,0,7.02,.81,c,36,7.12);
    disk(0,-.89,0,7.09,.075,'bc8a63',36);
    pole(0,-.3,0,7.18,.3,soil,36,7.08);
    if(ridge||forest){
      for(let i=0;i<11;i++){
        const a=(i-5)*.185,x=6.14*sin(a),z=-6.14*cos(a);
        if(!clearSite(x,z,.12))continue;
        if(forest){conifer(x,z,1.8+rnd()*1.95);continue}
        const h=1.46+2.29*rnd();
        pole(x,0,z,1.04,h*.78,'897483',7,.31);
        pole(x,h*.78,z,.315,h*.22,'ffe9cb',7,.025);
      }
    }
    for(let i=0;i<43;i++){
      const a=rnd()*TAU,r=6.7*Math.sqrt(rnd()),x=r*cos(a),z=r*sin(a);
      if(clearSite(x,z,.65)){
        const h=(z>1?1.01:1.68)+rnd()*.9;
        if(forest||i%4===0)conifer(x,z,h);else maple(x,z,h);
      }
    }
    for(let i=0;i<125;i++){
      const a=rnd()*TAU,r=6.74*Math.sqrt(rnd()),x=r*cos(a),z=r*sin(a);
      if(clearSite(x,z,.12)){
        const h=.045+rnd()*.12;
        ball(x,h*.5,z,h*1.24,h,h,i%5?leaf[2]:white,5);
      }
    }
  }
  for(const [a,b] of scene.paths){
    const [x,z]=scene.places[a].stop,[u,v]=scene.places[b].stop;
    const d=hypot(u-x,v-z),dx=(u-x)/d,dz=(v-z)/d,n=Math.ceil(d/(sea?.275:.37));
    const p=(i,j,y)=>[x+dx*d*i/n+dz*j,y,z+dz*d*i/n-dx*j];
    for(let i=0;i<n;i++){
      const h=.045;
      quad(p(i,-.37,h),p(i,.37,h),p(i+.97,.37,h),p(i+.97,-.37,h),
        sea?(i%2?'dfaa70':'eabb82'):forest?'eacb8f':i%3?'ebc491':'f6d4ae');
      if(sea&&i%5===1)for(const j of [-.35,.35]){
        const [a,,b]=p(i,j,0);pole(a,-.31,b,.054,.61,wood);pole(a,.28,b,.06,.072,white);
      }
    }
    if(sea)for(const j of [-.29,.29])rod(p(0,j,-.034),p(n,j,-.034),.077,wood,5);
  }
  for(const {stop:[x,z],at:[u,v]} of scene.places){
    disk(x,.008,z,.529,.052,'ffde9f',14);
    disk(x,.06,z,.384,.018,'be8861',14);
    disk(u,.004,v,1.27,.063,sea?'eace92':forest?'b5b962':'d88857',12);
  }
}
function house(x,z,m,i){
  const c=roof[i%roof.length],h=m==='school'?1.67:m==='library'?1.49:1.21;
  box(x,.17,z,2.03,.21,1.57,wood);
  box(x,h/2+.26,z,1.87,h,1.43,m==='photo'?'e58663':white);
  for(const u of [-.84,.84])for(const v of [-.65,.65])box(x+u,h/2+.24,z+v,.102,h+.1,.18,wood);
  for(const u of [-.54,.54]){
    box(x+u,.84,z+.725,.456,.54,.055,inkBlue);
    for(const k of [-1,1])box(x+u+.095*k,.84,z+.759,.151,.42,.022,light,true);
    for(const s of [-1,1]){
      box(x+s*.939,.84,z+u*.65,.05,.54,.415,wood);
      box(x+s*.968,.84,z+u*.65,.017,.42,.322,light,true);
    }
  }
  box(x,.69,z+.747,.458,.862,.06,wood);box(x,.816,z+.79,.33,.48,.025,inkBlue);
  box(x,.164,z+.883,.68,.164,.29,'e0af7c');
  const y=h+.29;
  if(m==='lab'||m==='photo'||m==='studio'){
    box(x,y,z,2.15,.18,1.74,c);
    box(x,y+.13,z,1.93,.1,1.55,'edbe88');
    for(let j=0;j<8;j++)box(x-.8+j*.23,1.325,z+.86,.23,.09,.39,j%2?white:c);
    if(m==='lab'){
      disk(x,y+.21,z,.59,.18,inkBlue);
      ball(x,y+.35,z,.588,.47,.588,'80c9d4',14);
      beam(x,y+.59,z,x+.64,y+.99,z+.27,.104,inkBlue);
    }else if(m==='photo'){
      box(x,y+.53,z,1.08,.66,.54,inkBlue);box(x,y+.91,z,.42,.17,.43,inkBlue);
      for(const [r,v,col] of [[.32,.3,white],[.255,.37,inkBlue],[.155,.43,'5bb1bd']])
        rod([x,y+.57,z+v],[x,y+.57,z+v+.075],r,col,14);
    }else{
      for(let k=0;k<3;k++)box(x-.59+k*.59,y+.27,z,.46,.16,1.12,'86aba9');
      box(x+.71,y+.54,z-.5,.25,.67,.3,brick);
    }
  }else{
    for(const s of [-1,1]){
      const ridgeA=[x-1.105,y+.64,z],ridgeB=[x+1.105,y+.64,z];
      quad(ridgeA,ridgeB,[x+1.105,y,z+s*.94],[x-1.105,y,z+s*.94],c,s===1?.97:.79);
      beam(x-1.12,y,z+s*.94,x+1.12,y,z+s*.94,.055,wood);
      for(let j=0;j<=10;j++)beam(x-1.105+j*.221,y+.65,z,x-1.105+j*.221,y,z+s*.94,.026,c);
      tri([x+s*.94,y,z-.89],[x+s*.94,y+.59,z],[x+s*.94,y,z+.89],white,.85);
    }
    beam(x-1.13,y+.65,z,x+1.13,y+.65,z,.049,c);
    box(x-.59,y+.48,z-.35,.26,.75,.3,wood);
  }
  if(m==='school'){
    box(x,y+.44,z,.61,.85,.67,white);pole(x,y+.852,z,.575,.48,c,4,.014);
    rod([x,y+.57,z+.34],[x,y+.57,z+.4],.212,inkBlue,14);
    rod([x,y+.57,z+.41],[x,y+.57,z+.43],.181,white,14);
    beam(x,y+.72,z+.45,x,y+.57,z+.45,.018,inkBlue);
    beam(x,y+.57,z+.45,x+.095,y+.57,z+.45,.018,inkBlue);
  }else if(m==='library'){
    for(let k=0;k<8;k++)box(x-.82+k*.087,.47,z+.858,.076,.29+.13*(k%3),.15,[brick,gold,inkBlue][k%3]);
  }else if(m==='post'){
    box(x+.61,.49,z+.96,.34,.81,.34,brick);box(x+.61,.698,z+1.141,.242,.062,.022,inkBlue);
  }
}
function landmark(p,i){
  const [x,z]=p.at,m=p.motif;
  if(m==='beacon'){
    for(let j=0;j<5;j++)pole(x,.07+j*.53,z,.65-j*.072,.53,j%2?brick:white,14,.578-j*.072);
    disk(x,2.74,z,.59,.107,inkBlue);disk(x,2.85,z,.334,.52,gold);
    for(let k=0;k<6;k++)pole(x+.36*cos(k*TAU/6),2.85,z+.36*sin(k*TAU/6),.032,.53,inkBlue);
    pole(x,3.375,z,.54,.41,brick,12,.06);pole(x,3.74,z,.033,.34,inkBlue);
  }else if(m==='pier'){
    for(let k=0;k<9;k++)box(x-.93+k*.23,.144,z,.211,.16,1.32,wood);
    pole(x,.22,z,.058,2.33,inkBlue);
    tri([x,2.45,z],[x,.66,z],[x-.9,.72,z],white);
    tri([x+.08,2.12,z],[x+.08,.75,z],[x+.8,.75,z],brick);
    box(x,.43,z,1.87,.32,.57,inkBlue);box(x,.57,z,2.03,.097,.58,white);
  }else if(m==='court'){
    box(x,.1,z,2.18,.087,1.53,'4c9184');
    for(const v of [-.675,.675])box(x,.147,z+v,2.042,.015,.032,white);
    for(const u of [-1,0,1])box(x+u,.147,z,.032,.015,1.381,white);
    for(const u of [-.96,.96]){
      pole(x+u,.14,z,.04,1.17,inkBlue);
      box(x+u,1.22,z,.077,.49,.72,white);
      disk(x+u*.77,1.096,z,.148,.039,brick);
      disk(x+u*.77,1.138,z,.107,.01,'664832');
    }
    ball(x-.24,.29,z+.23,.144,.144,.144,'ff913c');
  }else if(m==='garden'||m==='greenhouse'){
    for(let j=-1;j<=1;j++){
      box(x,.163,z+j*.55,1.94,.18,.428,wood);
      for(let k=-2;k<=2;k++){
        const u=x+k*.36,v=z+j*.55,y=.51+.19*rnd();
        pole(u,.235,v,.023,y-.235,'43815c',5);
        ball(u,y-.105,v,.161,.09,.105,'86ac44',6);
        ball(u,y,v,.099,.111,.096,k%2?gold:brick,6);
      }
    }
    if(m==='greenhouse'){
      for(const u of [-1,-.33,.33,1])for(const v of [-.77,.77]){
        beam(x+u,.24,z+v,x+u,1.17,z+v,.033,white);
        beam(x+u,1.17,z+v,x+u,1.66,z,.036,white);
      }
      beam(x-1,1.66,z,x+1,1.66,z,.058,white);
    }
  }else house(x,z,m,i);
  if(p.kind==='goal'){
    pole(x-.88,.12,z+.77,.027,1.79,inkBlue);
    tri([x-.88,1.91,z+.77],[x-.88,1.53,z+.77],[x-.36,1.77,z+.77],gold);
  }
}
function buildLand(){
  sea=scene.terrain==='coast';forest=scene.terrain==='grove';
  roof=sea?['295975','467f90','df6553']:forest?['bf5a35','c78b44','3b776e']:['a34331','47686e','514f70'];
  leaf=forest?['20594a','357b55','70a45c']:['ae4832','e58137','fab553'];
  soil=sea?'9aca94':forest?'9fc471':'e8a768';
  light=scene.daylight==='dusk'?'ffbe58':scene.daylight==='morning'?'abdbd0':'a8d9e0';
  seed=843;start();terrain();scene.places.forEach(landmark);finish('town');
}
