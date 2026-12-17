// Shared miniature kit. A motif chooses a silhouette and optional roof accessories.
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
  }else {
    house(x,z,m,p.variant);
    details(x,z,m,p.variant);
  }
  if(p.kind==='goal'){
    pole(x-.88,.12,z+.77,.027,1.79,inkBlue);
    tri([x-.88,1.91,z+.77],[x-.88,1.53,z+.77],[x-.36,1.77,z+.77],gold);
  }
}
function details(x,z,m,i){
  for(const a of [-1,1]){
    const u=x+a*.56;
    if(m!=='post'&&m!=='library'){
      box(u,.49,z+.827,.49,.115,.15,wood);
      for(let j=-1;j<=1;j++)ball(u+.14*j,.601,z+.864,.083,.11,.081,j===0?'fb9175':'83a653',6);
    }
    box(x+.93*a,.411,z,.124,.192,1.59,'d19563');
  }
  box(x,.675,z+.797,.356,.69,.04,roof[i]);
  box(x,.77,z+.822,.24,.301,.014,'ffdc88',true);
  ball(x+.129,.55,z+.858,.037,.038,.036,gold,5);
  if(m==='cat'){
    for(const a of [-1,1])pole(x+a*.4,2,z+.22,.28,.633,'de7542',4,.023);
    for(const a of [-1,1])box(x+a*.2,1.77,z+.595,.08,.12,.108,inkBlue);
  }else if(m==='library'){
    for(let j=0;j<3;j++){
      box(x+.15*j,2.483+j*.14,z,.98,.128,.55,[brick,white,inkBlue][j]);
      box(x+.15*j,2.488+j*.14,z+.255,.901,.081,.051,white);
    }
  }else if(m==='post'){
    box(x,1.556,z+.812,.856,.44,.062,brick);
    for(const a of [-1,1])beam(x+.36*a,1.69,z+.85,x,1.48,z+.85,.02,white);
  }else if(m==='music'){
    for(let j=-4;j<=4;j++){
      box(x+j*.18,1.403,z+.85,.165,.32,.1,white);
      if(j%3!==0)box(x+j*.18-.08,1.47,z+.922,.071,.19,.061,inkBlue);
    }
  }else if(m==='studio'){
    for(let j=-1;j<=1;j++){
      const a=x+j*.296;pole(a,1.746,z+.21,.122,.68+j*.16,[brick,gold,inkBlue][j+1],6);
      pole(a,2.426+j*.16,z+.21,.13,.25,'ffe6b1',6,.014);
    }
  }
}
