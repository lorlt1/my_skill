// Interior furnishings and their colliders use the same fixture list.
const paint=['d55b3a','327d7e','f6b746','fce4b7','576785','99b455'];
function shelfBooks(x,y,z,w){
  const n=Math.floor(w/.119);
  for(let j=0;j<n;j++){
    const h=.235+.14*rnd(),u=x+(j-(n-1)/2)*.117;
    box(u,y+h/2,z,.103,h,.21,paint[Math.floor(rnd()*paint.length)]);
    box(u,y+.081,z+.109,.082,.021,.016,white);
  }
}
function plant(x,y,z,r=.31){
  pole(x,y,z,.73*r,r*1.15,'be5c3c',9,r);disk(x,y+r,z,r*1.08,.075,'e28356',9);
  for(let i=0;i<6;i++){
    const a=i*2.4;
    ball(x+r*.76*cos(a),y+r*(1.98+.15*i),z+r*.76*sin(a),r*.46,r*(1+.12*i),r*.45,i%2?'66a052':'34765b',6);
  }
}
function pages(x,y,z){
  box(x,y,z,.78,.07,.48,brick);
  for(const s of [-1,1]){
    box(x+.181*s,y+.056,z,.35,.074,.434,white);
    for(let i=0;i<4;i++)box(x+.181*s,y+.096,z-.14+i*.085,.235,.009,.018,'9c7e66');
  }
}
function insideModel(r,p){
  seed=scene.seed+p.variant;start();
  const accent=p.motif==='photo'?'954347':forest?'417760':sea?'376178':'96533c';
  box(0,-.31,0,r.width+.14,.49,r.depth+.14,'764830');
  box(0,-.105,0,r.width+.2,.066,r.depth+.2,'eab879');
  for(let j=0;j<16;j++){
    const z=-2.8125+j*.375;
    box(0,-.041,z,7.6,.084,.369,['d99a65','dfa976','e7b17a'][j%3]);
    for(const a of [-1,1])box(a*(.86+(j%4)*.56),.003,z,.018,.004,.37,'b77748');
  }
  box(0,.045,2.28,1.67,.053,.95,inkBlue);
  for(const s of [-1,1]){
    box(s*1.386,.014,.62,.068,.014,1.66,accent);
  }
  box(0,.009,.66,2.83,.011,1.8,accent);
  box(0,.016,.66,2.58,.009,1.53,'dda968');
  box(0,.023,.66,2.47,.007,1.44,accent);
  for(let i=-4;i<=4;i++)box(i*.174,.078,2.32,.073,.021,.57,'729598');
  for(const [kind,x,z,w,d] of r.fixtures){
    if(kind==='pot'){plant(x,0,z,.352);continue}
    if(kind==='stool'){
      for(const a of [-1,1])for(const b of [-1,1])box(x+.33*a,.22,z+.26*b,.08,.44,.08,wood);
      box(x,.48,z,w,.13,d,accent);box(x,.546,z,w-.09,.05,d-.1,'eda963');continue;
    }
    if(kind==='cabinet'){
      const dir=x>0?-1:1;
      box(x-dir*.398,1.08,z,.13,2.16,d,'75442e');
      for(const s of [-1,1])box(x,1.085,z+s*(d/2-.055),w,2.17,.1,wood);
      for(let j=0;j<5;j++){
        const y=.17+j*.48;box(x,y,z,w,.086,d,'ad744a');
        if(j===4){
          plant(x,y+.06,z-.65,.183);continue;
        }
        if(r.wall==='plants'){
          for(const k of [-1,0,1])plant(x,y+.06,z+k*.66,.105);
        }else if(r.wall==='shelves'||r.wall==='records'||r.wall==='board'){
          for(let l=0;l<14;l++){
            const h=.23+rnd()*.15;
            box(x+.31*dir,y+.05+h/2,z+(l-6.5)*.153,.27,h,.132,paint[(j*3+l)%6]);
          }
        }else{
          for(const k of [-1,0,1]){
            box(x+.13*dir,y+.214,z+k*.736,.636,.318,.662,['de9657','965747','809c91'][j%3]);
            box(x+.46*dir,y+.212,z+k*.736,.031,.095,.25,white);
          }
        }
      }
      continue;
    }
    box(x,.52,z,w-.16,.96,d-.144,kind==='piano'?inkBlue:wood);
    for(let k=-5;k<=5;k++)box(x+.206*k,.55,z+d*.435,.129,.773,.044,accent);
    box(x,1.01,z,w,.148,d,'f6c185');
    box(x,1.091,z,w-.073,.034,d-.08,'a26039');
    const y=1.123;
    switch(r.object){
      case 'camera':
        box(x,y+.21,z,.72,.448,.33,inkBlue);box(x,y+.48,z,.292,.15,.24,inkBlue);
        rod([x,y+.22,z+.16],[x,y+.22,z+.37],.21,white,14);rod([x,y+.22,z+.36],[x,y+.22,z+.4],.155,inkBlue,14);
        for(let k=0;k<4;k++)box(x+.68+k*.09,y+.018*k,z,.45,.042,.31,white);
        break;
      case 'scope':
        disk(x,y,z,.32,.105,inkBlue);
        beam(x,y,z,x,y+.62,z,.082,inkBlue);beam(x-.436,y+.413,z,x+.53,y+.852,z,.149,'438993');
        ball(x+.53,y+.85,z,.179,.18,.17,white);break;
      case 'bell':
        disk(x,y,z,.315,.074,wood);pole(x,y+.07,z,.287,.43,gold,12,.115);
        ball(x,y+.55,z,.073,.076,.076,wood);pages(x-.72,y+.05,z);break;
      case 'basket':
        disk(x,y,z,.44,.164,'dda355',12);
        ball(x,y+.286,z,.334,.226,.313,'ffab51');
        ball(x-.152,y+.486,z+.063,.23,.21,.205,'ffb86a');
        for(const s of [-1,1]){
          pole(x-.152+.12*s,y+.62,z+.063,.104,.17,brick,5,.01);
          ball(x-.152+.08*s,y+.496,z+.253,.022,.026,.022,inkBlue,5);
        }break;
      case 'notes':
        for(let k=-8;k<=8;k++){
          box(k*.139,y+.033,z,.133,.09,.72,white);
          if(k%4!==0)box(k*.139-.064,y+.112,z-.119,.078,.116,.48,inkBlue);
        }break;
      case 'letters':
        for(let k=0;k<6;k++)box(0,y+.027*k,z,.74,.032,.437,k%2?white:'f6ddaa');
        disk(0,y+.17,z,.085,.036,brick);break;
      case 'seed':
        for(const k of [-1,0,1])plant(k*.71,y,z,.203);break;
      case 'keepsake':
        box(x,y+.085,z,1.26,.17,.66,inkBlue);
        box(x,y+.218,z,1.21,.12,.61,brick);
        box(x,y+.173,z+.335,.17,.129,.025,gold);
        for(let j=0;j<7;j++){
          const a=TAU*j/7;ball(x+.22*cos(a),y+.35,z+.19*sin(a),.078,.073,.082,white,6);
        }
        break;
      case 'lamp':
        disk(0,y,z,.236,.087,inkBlue);pole(0,y,z,.043,.641,wood);
        pole(0,y+.593,z,.394,.376,'ffcf67',12,.209);
        pages(-.755,y+.041,z);break;
      default:pages(0,y+.046,z);shelfBooks(-.87,y,z,.61);
    }
  }
  finish('room');start();
  const tw=r.width,td=r.depth;
  box(0,1.52,-td/2,tw,.01+3.04,.189,'ffedc4');
  box(0,.51,-2.888,tw,1.02,.073,accent);
  box(0,3.041,-3,tw+.1,.155,.283,wood);
  for(const s of [-1,1]){
    box(s*2.648,1.873,-2.879,1.346,1.58,.097,wood);
    for(const a of [-1,1])for(const b of [-1,1])
      box(s*2.648+.304*a,1.873+.358*b,-2.81,.546,.651,.052,sea?'86d3df':'c7dcad');
  }
  box(0,1.878,-2.804,3.36,1.682,.14,wood);
  box(0,1.878,-2.721,3.16,1.499,.038,r.wall==='board'?'325f52':accent);
  if(r.wall==='board'){
    for(let k=0;k<4;k++)box(-.32,2.305-.24*k,-2.69,1.86-.21*k,.036,.022,white);
    disk(.878,1.192,-2.653,.066,.22,white);
  }else if(r.wall==='shelves'){
    for(let i=0;i<3;i++){box(0,1.225+.442*i,-2.56,3.15,.054,.286,wood);shelfBooks(0,1.26+.442*i,-2.535,2.95)}
  }else if(r.wall==='monitor'){
    box(0,1.94,-2.68,2.89,1.21,.07,'164152');
    for(let k=-11;k<=11;k++)box(k*.116,1.941+.3*sin(k*.7),-2.625,.101,.068,.02,'76eccf');
  }else for(let k=-2;k<=2;k++){
    const y=1.87+.14*cos(k*1.58);
    box(k*.594,y,-2.654,.475,.73,.098,white);box(k*.594,y+.052,-2.591,.391,.48,.027,paint[k+3]);
    box(k*.594,y+.356,-2.55,.053,.122,.047,wood);
  }
  finish('back');
  for(const s of [-1,1]){
    start();box(s*tw/2,1.51,0,.19,3.02,td,'efd59e');box(s*tw/2,3.024,0,.23,.133,td,wood);finish('side'+s);
  }
  start();
  for(const s of [-1,1]){
    box(s*2.248,.33,3,3.109,.66,.186,accent);box(s*2.248,.68,3,3.109,.074,.211,wood);
  }
  finish('front');
}
function renderInside(){
  draw('room');
  if(cos(view.yaw)>-.15)draw('back');
  if(sin(view.yaw)>.03)draw('side-1');
  if(sin(view.yaw)<-.03)draw('side1');
  if(cos(view.yaw)<.3)draw('front');
}
