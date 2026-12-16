(()=>{
'use strict';
const $=id=>document.getElementById(id), canvas=$('view');
const field=new GlazeField();let name='Meiping',points=initialProfile(name),scene;
try{scene=new WheelScene(canvas,field,points);}catch(e){$('fallback').hidden=false;document.querySelectorAll('button,input').forEach(el=>el.disabled=true);console.error(e);return;}
let phase='shape',rpm=3,resumeRpm=3,level=.55,brush=2,clock=0,accum=0,contact=null,guide=false;
let beforeFire=null,beforeAngle=0,heat=0,finish=0,strokeHistory=[],shelf=[],frameTime,toastTimer;
const shelfKey='kinetic-kiln.shelf.v1';
try{const saved=JSON.parse(localStorage.getItem(shelfKey)||'[]');if(Array.isArray(saved))shelf=saved.filter(x=>typeof x?.image==='string'&&x.image.startsWith('data:image/jpeg;base64,')).slice(0,6);}catch{}
const modes={
  shape:['Throwing','Shape the clay','Drag the clay sideways to press in a waist or pull out a shoulder.','Apply glaze'],
  glaze:['Glazing','Brush on cobalt','Paint directly on the turning vessel. Pause the wheel and hold in one spot to pool the glaze.','Light the kiln'],
  fire:['Firing','Catch the run','Watch the cobalt melt. Stop the firing when a trail reaches the height you like.','Stop firing'],
  done:['Fired porcelain','Out of the kiln','Drag sideways to turn your piece. Fire the same brushwork again and compare the results on your shelf.','Fire the same glaze again']
};
const tips={
 shape:'Drag the left or right wall. With the wheel focused, ↑ / ↓ selects a height and ← / → adjusts its radius. X toggles geometry; Space pauses the wheel.',
 glaze:'Drag to paint. On the focused wheel, ↑ / ↓ selects a height and B applies a dab at the front. “Brush a full ring” paints one even band at that height. Space pauses rotation.',
 fire:'Press Enter on “Stop firing” or press F to stop. The kiln cuts off automatically at 14 seconds.',
 done:'Open Shelf to compare your last six firings. Drag the finished pot, or use ← / → on the wheel to rotate it.'
};
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function toast(message){$('status').textContent=message;$('status').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('status').classList.remove('show'),2000);}
function displayShelf(){
  $('count').textContent=shelf.length;$('pieces').replaceChildren();
  $('shelfNote').textContent=shelf.length?'Your latest firings on this device.':'Your fired pieces will appear here for comparison.';
  for(const item of shelf){
    const f=document.createElement('figure'),im=document.createElement('img'),cap=document.createElement('figcaption');
    im.src=item.image; im.alt=item.name+' fired for '+item.time+' seconds';cap.textContent=item.name+' · '+item.time+' s';f.append(im,cap);$('pieces').append(f);
  }
}
function setSpin(value){
  rpm=Number(value);$('speed').value=rpm;$('speedRead').textContent=rpm+' RPM';
  $('spin').textContent=rpm?'Ⅱ':'▷';$('spin').setAttribute('aria-label',rpm?'Pause wheel':'Start wheel');
  $('wheelState').textContent=phase==='fire'?'Kiln alight':rpm?'Wheel running':'Wheel paused';$('stage').classList.toggle('paused',!rpm);
}
function toggleSpin(){if(rpm){resumeRpm=rpm;setSpin(0);}else setSpin(resumeRpm||3);}
function setGuide(on){guide=on;scene.guide.visible=on;$('guide').setAttribute('aria-pressed',on);}
function ui(){
  $('mend').hidden=phase!=='done';
  const m=modes[phase];['phaseLabel','heading','hint','primary'].forEach((id,i)=>$(id).textContent=m[i]);$('keyText').textContent=tips[phase];
  $('shapeControls').hidden=phase!=='shape';$('glazeControls').hidden=phase!=='glaze';$('fireControls').hidden=!['fire','done'].includes(phase);
  $('wheelControls').hidden=phase==='fire';$('spin').hidden=phase==='fire';$('primary').disabled=phase==='glaze'&&field.painted<.01;
  $('secondary').hidden=phase!=='glaze'&&phase!=='done';$('secondary').textContent=phase==='done'?'Rework this glaze':'Back to shaping';
  $('reset').hidden=!['shape','done'].includes(phase);$('reset').textContent=phase==='done'?'Start a new vessel':'Reset form';$('undoPaint').disabled=!strokeHistory.length;
  $('fireNote').textContent=phase==='done'?'Firing stopped. This piece is on your shelf.':'Automatic cutoff at 14 seconds.';
  $('vesselName').textContent=name;$('tabShape').disabled=phase==='fire'||phase==='done';$('tabGlaze').disabled=phase==='fire';$('tabFire').disabled=true;
  for(const [p,id] of [['shape','tabShape'],['glaze','tabGlaze'],['fire','tabFire']]){if(p===phase||(phase==='done'&&p==='fire'))$(id).setAttribute('aria-current','step');else $(id).removeAttribute('aria-current');}
  for(const el of $('forms').children)el.setAttribute('aria-pressed',el.dataset.name===name);
  scene.painting.value=phase==='shape'?0:1;setSpin(rpm);
}
function nextMode(p){contact=null;phase=p;ui();}
function selectForm(next,clearPaint=true){
  name=next;points=initialProfile(name);level=.55;scene.rebuild(points,level);
  if(clearPaint){field.clear();strokeHistory=[];}ui();
}
for(const form of Object.keys(FORMS)){
  const button=document.createElement('button'),icon=document.createElement('canvas'),label=document.createElement('span');
  icon.width=84;icon.height=68;icon.setAttribute('aria-hidden','true');const c=icon.getContext('2d'),samples=Spline.sample(Spline.segments(initialProfile(form)),6);
  c.fillStyle='#796958';c.beginPath();for(const [r,y] of samples)c.lineTo(42+r*21,62-y*21);
  for(const [r,y] of [...samples].reverse())c.lineTo(42-r*21,62-y*21);c.closePath();c.fill();
  button.className='form';button.dataset.name=form;label.textContent=form;button.append(icon,label);button.onclick=()=>selectForm(form);$('forms').append(button);
}
function rememberStroke(){if(strokeHistory.length>=12)strokeHistory.shift();strokeHistory.push(field.mass.slice());$('undoPaint').disabled=false;}
function paint(u,v,amount){field.deposit(u,v,brush,amount);$('primary').disabled=false;}
function editShape(base,where,delta){
  points=base.map(([r,y])=>[clamp(r+delta*Math.exp(-.5*((y/HEIGHT-where)/.115)**2),.17,1.38),y]);
  scene.rebuild(points,where);
}
function beginFiring(repeat=false){
  if(!repeat){if(field.painted<.01)return;beforeFire=field.mass.slice();beforeAngle=scene.wheel.rotation.y;}
  else{field.restore(beforeFire);scene.wheel.rotation.y=beforeAngle;}
  heat=finish=clock=accum=0;scene.finish.value=0;scene.heat.value=0;setGuide(false);nextMode('fire');updateClock();
}
function updateClock(){$('kilnTime').textContent=clock.toFixed(1)+' s';$('heat').value=clock;}
function stopFiring(){
  if(phase!=='fire')return;
  nextMode('done');setSpin(0);heat=0;finish=1;scene.heat.value=0;scene.finish.value=1;field.upload();updateClock();
  shelf.unshift({name,time:clock.toFixed(1),image:scene.snapshot()});shelf=shelf.slice(0,6);
  try{localStorage.setItem(shelfKey,JSON.stringify(shelf));}catch{toast('Shelf is available for this session.');}displayShelf();
}
function rework(){field.restore(beforeFire);scene.wheel.rotation.y=beforeAngle;heat=finish=clock=0;scene.finish.value=scene.heat.value=0;nextMode('glaze');}
function newVessel(){beforeFire=null;heat=finish=clock=0;scene.heat.value=scene.finish.value=0;scene.wheel.rotation.y=0;setSpin(3);nextMode('shape');selectForm('Meiping');}
$('primary').onclick=()=>{if(phase==='shape')nextMode('glaze');else if(phase==='glaze')beginFiring();else if(phase==='fire')stopFiring();else beginFiring(true);};
$('secondary').onclick=()=>{if(phase==='done')rework();else if(phase==='glaze')nextMode('shape');};
$('tabShape').onclick=()=>nextMode('shape');$('tabGlaze').onclick=()=>phase==='done'?rework():nextMode('glaze');
$('reset').onclick=()=>{if(phase==='done'){newVessel();return;}selectForm(name,false);toast('Starting profile restored');};
$('mend').onclick=()=>{
  field.upload();
  const pigments=Uint8Array.from(field.mass,(_,i)=>field.pixels[4*i]);
  const vase=JSON.stringify({points,angle:scene.wheel.rotation.y,pigment:btoa(String.fromCharCode(...pigments))});
  if(location.protocol==='file:'){
    location.href='../index.html#vase='+encodeURIComponent(vase);
    return;
  }
  try {
    sessionStorage.setItem('afterfire.porcelain',vase);
    location.href='../index.html';
  } catch {
    location.href='../index.html#vase='+encodeURIComponent(vase);
  }
};
$('spin').onclick=toggleSpin;$('speed').oninput=e=>setSpin(e.target.value);
$('brush').oninput=e=>{brush=+e.target.value;$('brushRead').textContent=['','Fine','Medium','Broad'][brush];};
$('guide').onclick=()=>setGuide(!guide);
$('undoPaint').onclick=()=>{if(strokeHistory.length)field.restore(strokeHistory.pop());ui();};
$('ring').onclick=()=>{rememberStroke();for(let i=0;i<field.w;i++)paint(i/field.w,level,.155);toast('Cobalt band applied');};
$('shelfOpen').onclick=()=>{$('shelf').showModal();};$('shelfClose').onclick=()=>$('shelf').close();
$('shelf').addEventListener('click',e=>{if(e.target===$('shelf')){const r=$('shelf').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('shelf').close();}});
canvas.addEventListener('pointerdown',e=>{
  if(contact||phase==='fire'||e.button!==0)return;
  canvas.focus({preventScroll:true});
  const hit=scene.hit(e.clientX,e.clientY);
  if(!hit&&phase!=='done')return;
  canvas.setPointerCapture(e.pointerId);
  contact={id:e.pointerId,mode:phase,x:e.clientX,y:e.clientY,start:e.clientX,startAngle:scene.wheel.rotation.y,hit,base:points.map(p=>[...p]),lastUV:null};
  if(hit)level=hit.v;
  if(phase==='glaze'){rememberStroke();paint(hit.u,hit.v,.32);contact.lastUV=hit;}
});
function stampTo(h,amount){
  const prev=contact.lastUV;
  if(prev){
    let du=h.u-prev.u;du-=Math.round(du);
    const dv=h.v-prev.v,dist=Math.hypot(du*field.w,dv*field.h);
    const samples=Math.max(1,Math.ceil(dist/2));
    for(let i=1;i<=samples;i++)paint(prev.u+du*i/samples,prev.v+dv*i/samples,amount/samples);
  }else paint(h.u,h.v,amount);
  contact.lastUV=h;
}
canvas.addEventListener('pointermove',e=>{
  if(!contact||contact.id!==e.pointerId)return;
  contact.x=e.clientX;contact.y=e.clientY;
  if(phase==='shape'){
    const sign=contact.hit.x<0?-1:1,scale=(scene.camera.right-scene.camera.left)/canvas.clientWidth;
    editShape(contact.base,level,(e.clientX-contact.start)*scale*sign);
  }else if(phase==='done'){
    scene.wheel.rotation.y=contact.startAngle+(e.clientX-contact.start)*.012;
  }else if(phase==='glaze'){
    const h=scene.hit(contact.x,contact.y);if(h){stampTo(h,.18);level=h.v;}else contact.lastUV=null;
  }
});
for(const e of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(e,ev=>{if(contact?.id===ev.pointerId)contact=null;});
window.addEventListener('blur',()=>{contact=null;});
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||$('shelf').open||['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName))return;
  const k=e.key.toLowerCase();
  if(k==='x'){setGuide(!guide);return;}
  if(k==='f'&&phase==='fire'){stopFiring();return;}
  if(e.target!==canvas)return;
  if(k===' '&&phase!=='fire'){e.preventDefault();toggleSpin();return;}
  if(phase==='fire')return;
  if(k.startsWith('arrow'))e.preventDefault();
  if(k==='arrowup'||k==='arrowdown'){level=clamp(level+(k==='arrowup'?.05:-.05),.04,.96);scene.rebuildGuides(points,level);toast('Working height '+Math.round(level*100)+'%');}
  if(k==='arrowleft'||k==='arrowright'){const d=k==='arrowright'?1:-1;if(phase==='shape')editShape(points,level,d*.06);else scene.wheel.rotation.y+=d*.15;}
  if(k==='b'&&phase==='glaze'){rememberStroke();const u=(-scene.wheel.rotation.y/(Math.PI*2)%1+1)%1;paint(u,level,1.3);}
});
function frame(now){
  const dt=frameTime===undefined?0:Math.min(.12,(now-frameTime)/1000);frameTime=now;
  if(!document.hidden){
    if(phase!=='fire'&&!(phase==='done'&&contact))scene.wheel.rotation.y+=dt*rpm*Math.PI/30;
    if(phase==='glaze'&&contact){
      const h=scene.hit(contact.x,contact.y);if(h)stampTo(h,dt*4.1);else contact.lastUV=null;
    }
    if(phase==='fire'){
      accum+=dt;while(accum>=1/60&&clock<14){clock+=1/60;field.step(1/60,clock);accum-=1/60;}
      clock=Math.min(clock,14);heat=Math.min(1,clock*.85);scene.heat.value=heat;scene.finish.value=Math.min(1,clock*.65);updateClock();
      if(clock>=14)stopFiring();
    }
    field.upload();scene.draw();
  }
  requestAnimationFrame(frame);
}
displayShelf();ui();requestAnimationFrame(frame);
})();
