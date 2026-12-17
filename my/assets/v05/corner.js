// Each obstacle is recorded where its visual is built.
const {block}=Street,steel='465675',navy='232e4b',cream='fff0c4',snow='fff9dc',wood='bc6d46',gold='ffd277',red=W.accent,teal=W.trim;
const palette=[red,teal,cream,'f19450','e6c64c','789cbc','f2696b','81b988'];
const choice=()=>palette[Math.floor(rnd()*palette.length)];
function solid(x,y,z,w,h,d,c){box(x,y,z,w,h,d,c);block(x,z,w,d)}
function wire(points,r,c,n=6){for(let i=1;i<points.length;i++)rod(points[i-1],points[i],r,c,n)}
function tree(x,z,h){
  block(x,z,.45,.45);pole(x,0,z,.15,h*.73,'493a51',7,.065);
  for(let i=0;i<10;i++){
    let a=i*2.4,k=i/10;
    const u=x+cos(a)*(.58-.43*k),v=z+sin(a)*(.58-.43*k),y=h*(.54+k*.44);
    rod([x,y-.8,z],[u,y,v],.055,'443750',5);
    ball(u,y,v,.56,.57,.52,['184d62','216a69','318078','479583'][i%4],7);
  }
}
function planter(x,z,w){
  solid(x,.18,z,w,.36,.55,'995852');box(x,.35,z,w+.05,.08,.6,'dc9373');
  for(let i=0;i<w*7;i++){
    const u=x+(rnd()-.5)*(w-.18),v=z+(rnd()-.5)*.28;
    ball(u,.5,v,.2,.15+rnd()*.28,.21,i%2?'377965':'77a569',6);
    if(i%3===0)ball(u,.76,v,.09,.09,.09,'ff9b77',5);
  }
}
function umbrella(x,y,z,r,color){
  pole(x,y-.82*r,z,.023,1.26*r,'76404e');
  for(let i=0;i<10;i++){
    const edge=(k,l,h)=>[x+cos(k*TAU/10)*r*l,y+h*r,z+sin(k*TAU/10)*r*l];
    const a=edge(i,1,0),b=edge(i+1,1,0),c=edge(i+1,.58,.32),d=edge(i,.58,.32);
    tri([x,y+.43*r,z],c,d,color);quad(a,b,c,d,color,i%2?.88:1);rod(a,b,.012,'ffe0c9',4);
  }
}
function bike(x,z){
  block(x,z,1.75,.42);
  const frame='f69b57';
  for(const u of [x-.55,x+.55]){
    const ring=[];
    for(let i=0;i<=18;i++){
      const end=[u+.34*cos(i*TAU/18),.36+.34*sin(i*TAU/18),z];ring.push(end);
      if(i%3===0)rod([u,.36,z],end,.009,'90b2c6',4);
    }
    wire(ring,.04,'172238');wire(ring.map(([a,b,c])=>[a,b,c+.03]),.011,'afc0ca');
  }
  const A=[x-.55,.36,z],B=[x-.16,.38,z],C=[x-.26,.85,z],D=[x+.4,.83,z],E=[x+.55,.36,z];
  wire([A,B,C,A,B,D,C],.037,frame);wire([E,D,[x+.35,1.04,z],[x+.2,1.07,z]],.033,steel);
  box(x-.28,.9,z,.32,.09,.16,navy);box(x+.59,.9,z,.33,.25,.3,'a4704f');
}
function vending(x,z,hot){
  solid(x,1.03,z,1.04,2.06,.73,hot?'c74746':'396792');
  const f=z+.38;
  box(x,1.45,f,.94,1,.04,hot?'ffe3c3':'b2fbfe',true);
  for(let k=0;k<3;k++){
    for(let i=0;i<6;i++){
      const u=x-.37+i*.15;
      pole(u,1.02+.295*k,f+.052,.056,.18,choice(),7);
      pole(u,1.2+.295*k,f+.052,.045,.03,cream,7);
    }
    box(x,.99+k*.295,f+.054,.94,.045,.1,'527994');
  }
  box(x,.32,f,.65,.23,.055,navy);box(x,.31,f+.035,.53,.085,.02,'8297ac');
  box(x+.29,.72,f,.26,.32,.04,navy);box(x+.29,.78,f+.03,.17,.05,.01,'7cffbe',true);
  box(x-.18,.72,f,.4,.18,.04,cream,true);
}
function utility(x,z){
  block(x,z,.23,.23);pole(x,0,z,.112,5.35,steel);
  for(const y of [1,1.3,4.2,4.75,5.13]){
    pole(x,y,z,.13,.095,y<2?'ffc865':navy);
    if(y<4.6)continue;
    box(x,y,z,1.25,.08,.09,steel);
    for(const dx of [-.49,0,.49])pole(x+dx,y,z,.054,.16,'aec0bf');
  }
  pole(x+.23,3.6,z,.21,.61,'79869c');
  box(x,2.3,z+.122,.18,.58,.03,'bcdad6');
}
function rail(x,z,w,side=false){
  const p=(i,y)=>[x+(side?0:i*w),y,z+(side?i*w:0)];
  block(x+(side?0:w/2),z+(side?w/2:0),side?.1:w,side?w:.1);
  for(const i of [0,.5,1]){
    const [u,,v]=p(i,0);pole(u,0,v,.056,.69,'a7bdd2');pole(u,.58,v,.061,.09,gold);
  }
  for(const y of [.32,.63])rod(p(0,y),p(1,y),.048,'99b3c7');
}
function street(){
  block(-2.42,.68,.4,.4);
  box(0,-.52,0,11.78,.55,11.78,'19243f');
  box(0,-.27,0,11.97,.12,11.97,'526482');
  box(0,-.15,0,12,.18,12,'273653',false,true);
  for(let i=0;i<23;i++)for(let j=0;j<19;j++)
    box(-5.75+i*.445,-.04,-5.75+j*.445,.438,.08,.438,['546281','525e7b','505f7e'][Math.floor(rnd()*3)],false,true);
  for(let i=0;i<20;i++)box(-5.75+i*.51,-.029,2.67,.5,.079,.19,'8191a9',false,true);
  for(let i=0;i<16;i++)box(4.37,-.029,-5.73+i*.52,.18,.079,.5,'8191a9',false,true);
  for(let i=0;i<6;i++)box(3.02,-.054,2.99+i*.52,2.1,.012,.29,'abb8c8',false,true);
  for(let i=0;i<5;i++)box(4.63+i*.3,-.053,1.4,.16,.014,1.65,'a0b5c8',false,true);
  for(let i=0;i<4;i++)box(-5.32+i*1.94,-.055,4.55,1.1,.01,.08,'d4b575');
  box(-2.23,-.055,3.1,7.52,.01,.069,'9cacc5');
  box(1.32,-.055,4.47,.14,.01,2.7,'bbc5cd');
  for(const [x,z] of [[-4.2,2.95],[.22,2.95],[4.72,-3.11]]){
    box(x,-.053,z,.68,.012,.24,'17243c');
    for(let i=0;i<8;i++)box(x-.29+i*.082,-.044,z,.032,.008,.21,'5b6c86');
  }
  pole(-2.6,-.059,3.87,.44,.009,'17263c',22);pole(-2.6,-.05,3.87,.36,.009,'475675',20);
  for(let i=-2;i<=2;i++)box(-2.6+i*.102,-.037,3.87,.03,.009,.48,navy);
  for(let i=0;i<16;i++)box(-5.28+i*.44,.007,2.22,.426,.014,.23,'ca9749');
  rail(-5.36,2.58,2.93);rail(4.25,-3.9,2.6,true);
  utility(-5.48,2.28);utility(-5.45,-5.35);utility(4.11,-5.39);
  for(const d of [-.49,0,.49]){
    const a=[],b=[];
    for(let i=0;i<=20;i++){
      let k=i/20,y=5.28-(d+.75)*.82*4*k*(1-k);
      a.push([-5.48+d,y,2.28-7.63*k]);b.push([-5.45+d+9.56*k,y,-5.35]);
    }
    wire(a,.017,'151829',5);wire(b,.017,'151829',5);
  }
  wire([[-5.45,3.46,2.28],[-5.03,3.91,2.28],[-4.53,3.91,2.28]],.061,steel);
  box(-4.53,3.87,2.28,.68,.15,.32,navy);box(-4.53,3.79,2.28,.53,.085,.26,'ffdf9b',true);
  tree(-5.24,-2.8,3.96);tree(-5.28,-4.58,3.45);tree(3.28,-4.43,3.91);
  planter(-4.7,.58,1.35);planter(3.4,-3.23,1.49);planter(-5.2,-1,.95);
  bike(-3.48,1.51);
  vending(3.15,-.07,false);vending(3.15,-.92,true);
  for(const z of [-1.72,-2.32]){
    solid(3.04,.48,z,.76,.96,.54,'697e8f');box(3.04,.94,z,.8,.15,.56,'b9ced3');box(3.26,1.025,z,.2,.02,.35,navy);
  }
  // A separate illuminated street sign.
  block(4,2.24,.2,.2);pole(4,0,2.24,.076,3.67,steel);
  box(4,3.53,2.24,1.41,1.06,.27,navy);
  box(4,3.53,2.24,1.34,.97,.29,cream,true);
  sign(4,3.6,2.395,1.31,.53,2);
  box(4,3.17,2.39,1.34,.13,.03,teal,true);
  for(const x of [-1.82,-1.04])pole(x,0,.58,.035,.7,steel);
  block(-1.43,.58,.9,.42);
  for(const y of [.14,.64])box(-1.43,y,.58,.86,.064,.36,'987051');
  for(const x of [-1.72,-1.56]){
    pole(x,.18,.58,.04,.55,x< -1.6?teal:gold,7,.082);pole(x,.72,.58,.017,.15,navy);
  }
}
function shelf(x,z,w,levels){
  solid(x,.13,z,w,.26,.59,'ac6642');
  box(x,levels*.2+.13,z-.26,w,levels*.4,.065,'ffda92',true);
  for(let j=0;j<levels;j++){
    const y=.24+j*.38;
    box(x,y,z,w,.075,.62,cream,true);box(x,y-.022,z+.316,w,.043,.02,'cb7545');
    const n=Math.floor(w/.188);
    for(let i=0;i<n;i++){
      const X=x+(i-(n-1)/2)*.187,c=choice(),h=.19+rnd()*.139;
      box(X,y+.035+h/2,z+.115,.156,h,.22,c,true);
      box(X,y+.07+h*.48,z+.229,.114,.05,.012,cream,true);
    }
  }
}
function store(){
  label(0,'☂   '+[...W.shop].join(' ')+'     24 h',cream,'#253754','900 107px "Microsoft YaHei",sans-serif');
  label(1,'O P E N     •     2 4 H','#d84835','#fff3d7');
  label(2,'2 4',cream,'#ea5237','900 125px Arial');
  label(3,'温 か い   お 弁 当','#f6b551','#693540');
  label(4,'お に ぎ り','#127e81','#fff6d9');
  label(5,'HOT    COFFEE','#713d37','#ffdeb3');upload();
  for(let i=0;i<14;i++)for(let j=0;j<9;j++)box(-4.31+i*.5,.009,-4.25+j*.5,.497,.497*.038,.497,(i+j)%2?'f5ca94':'f8d59e');
  for(const [x,z,w,d] of [[-4.6,-2.26,.17,4.75],[-1.05,-4.6,7.26,.18],[2.5,-2.26,.17,4.75],[-2.7,.1,3.98,.13],[1.63,.1,1.87,.13]])
    solid(x,.22,z,w,.44,d,'b68268');
  box(0,.026,.42,1.42,.036,.74,'204659');
  for(let j=0;j<8;j++)box(0,.046,.15+j*.08,1.31,.01,.027,'407584');
  shelf(-3.13,-4.1,2.48,5);shelf(.22,-4.1,3.86,5);
  shelf(1.47,-2.06,1.19,3);shelf(1.47,-.53,1.18,3);
  solid(-2.42,.5,-1.62,2.94,1,.68,'b46643');
  box(-2.42,1,-1.62,3,.1,.77,'ffe2a5');
  for(let i=0;i<14;i++)box(-3.78+i*.204,.52,-1.27,.045,.83,.04,'f29256');
  box(-2.95,1.21,-1.63,.75,.32,.47,navy);box(-2.95,1.31,-1.385,.65,.14,.02,'9cf6db',true);
  box(-1.55,1.1,-1.6,.53,.11,.3,red);box(-1.55,1.16,-1.6,.54,.04,.32,gold);
  shelf(-3.49,-.36,1.64,2);
  // Night clerk with apron.
  block(-2.38,-2.45,.43,.4);
  box(-2.38,.77,-2.45,.5,.87,.39,teal);
  ball(-2.38,1.45,-2.45,.293,.32,.28,'ffc794');
  ball(-2.38,1.63,-2.48,.32,.22,.32,navy);
  for(const x of [-2.48,-2.28])ball(x,1.45,-2.19,.026,.045,.03,navy,5);
  box(-2.38,1.03,-2.23,.23,.095,.02,cream);
  startRoof();
}
function startRoof(){
  finish('floor');start();
  box(-1.05,1.59,-4.6,7.26,2.37,.18,'c3885e');
  box(-4.6,1.59,-2.26,.17,2.37,4.75,'a07160');
  for(let i=0;i<8;i++)box(-4.7,1.5,-4.34+i*.56,.055,2.19,.045,steel);
  for(let i=0;i<3;i++)box(-3.8+i*2.64,2.44,-4.49,1.36,.32,.05,'ffedb2',true);
  for(let i=0;i<3;i++)sign(-3.8+i*2.64,2.44,-4.45,1.32,.3,i+3);
  // Window mullions and display lights frame real shelves behind the glass.
  for(const x of [-4.6,-3.25,-1.98,-.74,.74,1.62,2.5])box(x,1.51,.115,.084,2.98,.148,steel);
  for(const z of [-4.6,-3.4,-2.23,-1.04,.105])box(2.5,1.56,z,.16,2.93,.079,steel);
  for(const [x,w] of [[-2.71,3.83],[1.62,1.8]]){
    for(const y of [.48,1.04,2.53])box(x,y,.12,w,.065,.13,steel);
    box(x,1.14,.2,w,.066,.032,teal,true);
  }
  for(const y of [.48,1.04,2.53])box(2.5,y,-2.24,.13,.059,4.76,steel);
  box(2.58,1.14,-2.25,.035,.066,4.79,teal,true);
  for(const x of [-4.09,-2.63,1.98]){
    box(x,1.86,.198,.64,.76,.04,cream,true);
    const i=x<-3?3:x<0?4:5;sign(x,2.1,.224,.626,.19,i);
    ball(x,1.79,.24,.19,.17,.025,i===4?teal:red);
    box(x,1.554,.232,.4,.038,.02,'823d31');
  }
  for(let i=0;i<4;i++)box(-1.05,2.64,-.06-i*1.22,6.89,.078,.12,'fff4ca',true);
  // Slender bands of window glare, broken across the mullions.
  for(const x of [-3.71,-1.72,.89]){
    for(const shift of [0,.12]){
      const a=x+shift,w=shift?.024:.063;
      quad([a,1.31,.216],[a+w,1.31,.216],[a+.48+w,2.4,.216],[a+.48,2.4,.216],'ffeeb9');
    }
  }
  box(-1.06,2.73,-1.98,7.76,.14,5.98,'694859');
  box(-1.06,2.637,.792,7.42,.058,.132,'fff6c1',true);
  box(-1.06,3.21,-1.98,7.77,.91,5.99,cream,true);
  for(const [y,h,c] of [[2.83,.113,teal],[3.49,.101,red],[3.59,.048,'ffc343']])
    box(-1.06,y,-1.98,7.8,h,6.02,c,true);
  sign(-1.06,3.18,1.04,4.44,.51,0);sign(2.856,3.18,-1.96,3.8,.5,0,true);
  box(-1.06,3.69,-1.98,7.88,.125,6.11,steel);
  box(-1.06,3.76,-1.98,7.6,.055,5.85,'344263');
  for(let i=0;i<17;i++)box(-4.65+i*.45,3.8,-1.98,.027,.035,5.7,'536284');
  for(let i=0;i<2;i++){
    const x=-3.58+i*1.44;
    box(x,4.07,-3.63,1.26,.56,1.17,'74879b');box(x,4.37,-3.63,1.33,.08,1.21,'96a8b6');
    pole(x,4.42,-3.63,.43,.036,navy,20);
    for(let k=-3;k<=3;k++)box(x+.096*k,4.46,-3.63,.029,.022,.74,'8595a4');
    for(let k=0;k<4;k++)box(x,3.96+k*.09,-3.038,.98,.038,.03,navy);
  }
  for(const x of [-2.93,-1.51])wire([[x,4.07,-3.55],[x,3.92,-2.41],[x+2.7,3.92,-2.41],[x+2.7,3.92,-4.59]],.054,'718099');
  finish('roof');
}
start();street();store();
function doors(amount){
  for(const side of [-1,1]){
    const x=side*(.36+.72*amount);
    for(const u of [-.344,.344])box(x+u,1.28,.235,.042,2.53,.061,'739498');
    for(const y of [.11,1.12,2.46])box(x,y,.238,.72,.063,.065,y===1.12?teal:steel);
    if(side===1)sign(x,1.59,.274,.59,.21,1);
  }
}
