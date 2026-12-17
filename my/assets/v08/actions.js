// The interactive part is local. A completed design is recorded only after an explicit choice.
let activity,synth;
function chime(i){
  if(!$('sound').checked)return;
  try{
    synth??=new AudioContext();
    if(synth.state==='suspended')synth.resume().catch(()=>{});
    const now=synth.currentTime;
    const tone=synth.createOscillator(),gain=synth.createGain();
    tone.frequency.value=[523.25,659.26,783.99][i];
    gain.gain.setValueAtTime(.001,now);
    gain.gain.linearRampToValueAtTime(.1,now+.016);
    gain.gain.exponentialRampToValueAtTime(.0001,now+.58);
    tone.connect(gain);gain.connect(synth.destination);tone.start(now);tone.stop(now+.62);
  }catch{$('sound').checked=false}
}
const slider=$('slider'),tile=$('tile'),brush=tile.getContext('2d');
const warm=['ffc15b','91e4ff'],vivid=['ea7750','468bc5'];
function tint(p,bright=false){return (bright?warm:vivid)[visited.get(p.id)??0]}
function button(parent,title,fn){
  const el=document.createElement('button');
  el.textContent=title;el.onclick=fn;$(parent).append(el);return el;
}
function beginActivity(p,phase){
  const e=p.encounter,mode=e.mechanic;
  activity={p,mode,phase,x:0,step:0,fraction:0,touch:null,held:false,hits:new Set(),clock:0};
  const a=activity,play=phase==='play',choose=phase==='choose',read=!play&&!choose;
  $('speaker').textContent=e.role+' · 虚构居民';
  $('speaker').style.setProperty('--coat','#'+coat(p));
  const finishLine=p.kind==='goal'?'这次预演的颜色，我帮你留在这里了。':({
    studio:'抬头看，桌上的光和门口的灯是同一个颜色了。',
    photo:'晾好了。回头看墙上，刚才那一张就在中间。',
    garden:'看，花已经开到小路边上了。',
    cat:'它戴上新项圈，又趴回窝里了。',
    court:'有空再来，球就留在场上。',
    pier:'旗子升起来了。现在，从海上也能认出这里。',
    post:'这一封就留在小镇里，等你下次再来。',
    library:'章盖好了。书就在这里，随时可以回来翻。'
  })[p.motif]||'我把你挑的颜色留在这儿了。下次见！';
  $('speech').textContent=play?e.hello:phase==='again'?e.again:choose?e.reply:finishLine;
  if(e.echo&&visited.has(e.echo.from)&&(play||phase==='again'))$('speech').textContent=e.echo.line+' '+$('speech').textContent;
  $('kind').textContent=types[p.kind]+'  /  '+p.action;
  $('name').textContent=p.name;
  $('story').textContent=read?p.caption:'';
  $('story').hidden=!read;$('buttons').hidden=!read;$('play').hidden=!play;
  $('choices').replaceChildren();$('controls').replaceChildren();
  $('token').textContent=read?(p.kind==='goal'?'愿望预演 · ':'留下了 · ')+e.options[visited.get(p.id)]:'';
  $('token').hidden=!read;
  $('hint').textContent=(p.kind==='goal'?'这里是一次想象，现实中的愿望仍待实现。':'')+(read&&transient?'浏览器未能存档，本次打开期间有效。':'');
  $('redo').onclick=()=>beginActivity(p,'play');
  $('dismiss').onclick=()=>note.close();
  note.scrollTop=0;
  if(read){$('close').focus();return}
  if(choose){
    e.options.forEach((title,i)=>button('choices',title,()=>{
      if(a!==activity)return;
      visited.set(p.id,i);
      try{localStorage.setItem(storageKey,JSON.stringify([...visited]))}catch{transient=true}
      beginActivity(p,'done');update();
    }));
    $('choices').firstChild.focus();return;
  }
  $('soundRow').hidden=mode!=='rhythm';
  $('instruction').textContent=e.prompt;
  $('status').textContent='';
  slider.hidden=!['polish','tune','raise','develop','stamp'].includes(mode);
  slider.value=0;tile.dataset.drag=!slider.hidden;
  const drag=ev=>{
    if(slider.hidden||!tile.hasPointerCapture(ev.pointerId))return;
    const box=tile.getBoundingClientRect();
    slider.value=clamp(((ev.clientX-box.left)/box.width*320-35)/2.5,0,100);
    slider.oninput();
  };
  tile.onpointerdown=ev=>{if(!slider.hidden){tile.setPointerCapture(ev.pointerId);drag(ev)}};
  tile.onpointermove=drag;
  const finish=()=>{if(a===activity&&a.phase==='play')beginActivity(p,'choose')};
  a.finish=finish;
  function status(line){$('status').textContent=line}
  const match=()=>Math.abs(a.x-.69)<=.08;
  slider.oninput=()=>{
    if(a!==activity)return;
    a.x=Number(slider.value)/100;
    if(mode==='polish'){
      if(a.step===0&&a.x>=.92)a.step=1;
      if(a.step===1&&a.x<=.08)a.step=2;
      a.fraction=(a.step+(a.step===1?1-a.x:a.x))/3;
      if(a.step===2&&a.x>=.92)return finish();
      status(['向右滑到底 →','← 向左滑回起点','再向右滑一次 →'][a.step]);
    }else if(mode==='tune'||mode==='stamp'){
      status(match()?'对齐了，按下方按钮':a.x<.69?'向右移一点 →':'← 往回一点');
      $('controls').firstChild.disabled=!match();
    }else{
      a.fraction=a.x;
      if(a.x>=.98)return finish();
      status(Math.round(a.x*100)+'% · 拖到最右端');
    }
    illustrate(a);
  };
  if(mode==='tune'||mode==='stamp'){
    button('controls',mode==='tune'?'接通信号':p.motif==='library'?'盖章':'盖邮戳',()=>{if(match())finish()});
  }else if(mode==='water'){
    ['左边','中间','右边'].forEach((label,i)=>{
      const b=button('controls',label,()=>{
        if(a.hits.has(i))return;
        a.hits.add(i);b.disabled=true;b.textContent='已发芽';
        a.fraction=a.hits.size/3;illustrate(a);
        status('发芽 '+a.hits.size+' / 3');
        if(a.hits.size===3)finish();
      });
    });
  }else if(mode==='rhythm'){
    const pattern=p.motif==='school'?[2,1,0]:[0,2,1,2],keys=['Do','Mi','Sol'];
    const show=()=>status('下一音 · '+keys[pattern[a.step]]+'　'+a.step+' / '+pattern.length);
    show();
    keys.forEach((label,i)=>button('controls',label,()=>{
      chime(i);
      if(i!==pattern[a.step]){status('再看一遍顺序，下一音是 '+keys[pattern[a.step]]);return}
      a.step++;a.fraction=a.step/pattern.length;
      if(a.step===pattern.length)return finish();
      show();illustrate(a);
    }));
    a.pattern=pattern;
  }else if(mode==='aim'){
    button('controls',p.motif==='court'?'投篮':'拍下这束光',()=>{
      if(Math.abs(a.x-.7)<.135)return finish();
      status('再试一次，等光点落入浅色区');a.clock=0;
    });
    button('controls','慢速',ev=>{
      a.slow=!a.slow;ev.currentTarget.textContent=a.slow?'常速':'慢速';
    });
  }else if(mode==='wait'){
    const b=button('controls','按住，静静等一等',()=>{});
    b.onpointerdown=ev=>{b.setPointerCapture(ev.pointerId);a.held=true};
    b.onkeydown=ev=>{if(['Space','Enter'].includes(ev.code)){ev.preventDefault();a.held=true}};
    b.onpointerup=b.onpointercancel=b.onlostpointercapture=b.onkeyup=b.onblur=()=>{a.held=false};
  }
  if(!slider.hidden)slider.oninput();
  illustrate(a);(slider.hidden?$('controls').firstChild:slider).focus();
}
function playTick(dt){
  const a=activity;
  if(!note.open||a?.phase!=='play')return;
  if(a.mode==='aim'){
    a.clock+=dt*(a.slow?.72:1.95);a.x=.5-.49*cos(a.clock);illustrate(a);
    if(Math.abs(a.x-.7)<.135)$('status').textContent='现在！';
    else if($('status').textContent==='现在！')$('status').textContent='等下一次经过';
  }else if(a.mode==='wait'){
    a.fraction=clamp(a.fraction+dt*(a.held?.78:-.46),0,1);
    if(a.fraction>=1)return a.finish();
    illustrate(a);
  }
}
// Tiny illustrated controls, drawn in logical coordinates at two times resolution.
function illustrate(a){
  const g=brush,m=a.mode,f=a.fraction,x=a.x*250+35;
  const cream='#fff1c9',orange='#f49c58',dark='#263b42',mint='#97ceb6';
  g.setTransform(2,0,0,2,0,0);
  function rect(x,y,w,h,c,r=0){g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}
  function circle(x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}
  function text(s,x,y,c,size=13){
    g.textAlign='center';g.textBaseline='middle';g.fillStyle=c;
    g.font='bold '+size+'px system-ui';g.fillText(s,x,y);
  }
  function line(x,y,u,v,c,w=2){
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=c;g.lineWidth=w;g.stroke();
  }
  rect(0,0,320,108,dark);
  if(m==='polish'){
    rect(20,15,280,78,'#a25935',10);
    const gradient=g.createRadialGradient(160,55,6,160,55,135);
    gradient.addColorStop(0,'#fff8c4');gradient.addColorStop(1,orange);
    g.globalAlpha=.13+.86*f;rect(20,15,280,78,gradient,10);g.globalAlpha=1;
    for(let i=0;i<10;i++){
      const y=28+i*6;
      g.beginPath();g.moveTo(28,y);g.bezierCurveTo(110,y-26,125,y+23,292,y-4);
      g.lineWidth=i%3===0?1.7:.8;g.strokeStyle='#74392266';g.stroke();
    }
    rect(x-23,34,46,40,'#74402d',5);rect(x-23,28,46,36,cream,5);
    for(let i=-1;i<=1;i++)rect(x+i*8-1,35,2,22,'#ceac7c');
  }else if(m==='develop'){
    rect(22,7,276,94,'#f9e7cb',3);rect(30,14,260,74,'#57352f');
    g.globalAlpha=.04+.96*f;
    rect(30,14,260,74,'#9bbfbe');circle(217,34,12,cream);
    rect(30,50,260,38,'#4b838f');
    for(let i=0;i<24;i++)rect(36+i*10,54+9*sin(i*8)+18*(i%2),14,1.5,'#c2e0d9');
    if(/鞋|shoes?/i.test(a.p.caption)){
      for(const u of [115,160]){
        rect(u,41,23,31,dark,5);rect(u,56,39,17,dark,7);rect(u,70,39,3,orange);
      }
    }
    g.globalAlpha=1;rect(30,14,260*(1-f),74,'#531f25a6');
  }else if(m==='water'){
    for(let i=0;i<3;i++){
      const u=55+i*105;
      rect(u-16,70,32,21,'#c46847',5);rect(u-20,66,40,7,orange,3);
      if(a.hits.has(i)){
        line(u,66,u,34,mint,3);circle(u-7,47,8,mint);circle(u+8,42,8,'#75b19b');
        for(let j=0;j<5;j++)circle(u+8*cos(j*TAU/5),28+8*sin(j*TAU/5),6,cream);
        circle(u,28,5,orange);
      }else{circle(u,51,5,cream);rect(u-1,30,2,11,mint)}
    }
  }else if(m==='aim'){
    rect(35,76,250,5,'#799197',3);rect(176.25,69,67.5,18,cream,7);
    if(a.p.motif==='court'){
      rect(236,11,6,39,cream);rect(184,33,54,4,orange);line(188,36,198,56,cream);line(233,36,223,56,cream);
      circle(x,59-40*sin(PI*a.x),11,orange);
    }else{
      rect(202,39,16,19,cream);rect(185,55,50,6,orange);rect(34,24,12,35,cream);
      line(40,25,x,60,'#ffe399aa',8);circle(40,24,7,orange);
    }
    circle(x,78,7,orange);
  }else if(m==='wait'){
    for(const s of [-1,1]){circle(160+s*25,31,14,orange);circle(160+s*25,31,8,'#db704a')}
    circle(160,56,37,orange);
    const u=138+22*f;
    for(const s of [-1,1])circle(u+s*12,53,4,dark);
    circle(u,64,4,'#8b4439');rect(58,98,204*f,3,cream);
  }else if(m==='rhythm'){
    a.pattern.forEach((key,i)=>{
      const u=160+(i-(a.pattern.length-1)/2)*64;
      rect(u-26,21,52,66,i<a.step?mint:i===a.step?orange:cream,7);
      rect(u-24,23,11,27,dark,3);text(['Do','Mi','Sol'][key],u,66,dark,15);
    });
  }else if(m==='tune'){
    for(const z of [.69,a.x])for(let i=0;i<274;i++){
      const wave=j=>54+28*sin(j*.055+z*6);
      line(i+22,wave(i),i+23,wave(i+1),z===a.x?orange:cream);
    }
  }else if(m==='stamp'){
    rect(12,12,296,84,cream,7);
    for(let i=0;i<3;i++)rect(44,40+12*i,109-11*i,2,'#baa676');
    g.setLineDash([4,4]);g.strokeStyle=dark;g.lineWidth=1.5;g.strokeRect(182,24,51,60);g.setLineDash([]);
    rect(x-21,28,42,52,'#be634b',2);circle(x,54,13,cream);circle(x,54,9,'#be634b');
  }else if(a.p.motif==='pier'){
    rect(0,86,320,22,'#427d88');rect(119,12,4,82,cream);
    rect(123,58-46*f,68,29,orange);circle(152,72-46*f,8,cream);
  }else{
    rect(56,12,208,85,'#94d0df',5);circle(160,48,21,cream);
    rect(56,12,104*(1-f),85,orange,4);rect(160+104*f,12,104*(1-f),85,orange,4);
  }
}
