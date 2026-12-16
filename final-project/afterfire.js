(() => {
  'use strict';
  const T=THREE, $=id=>document.getElementById(id);
  const art=$('art'), stage=$('stage'), cameraDistance=8;
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  const v3=(...a)=>new T.Vector3(...a);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  makePaperGrain();
  let studioPiece=null;
  try {
    const stored=location.hash.startsWith('#vase=')?decodeURIComponent(location.hash.slice(6)):sessionStorage.getItem('afterfire.porcelain');
    if(stored){
      const p=JSON.parse(stored);
      if(p.points.length===12&&p.points.every(([r,y])=>Number.isFinite(r)&&r>=.17&&r<=1.38&&Number.isFinite(y))
         && Number.isFinite(p.angle)&&atob(p.pigment).length===40960)studioPiece=p;
    }
  }catch{}
  let renderer;
  try{
    renderer=new T.WebGLRenderer({canvas:art,antialias:true,alpha:true});
  }catch{
    $('unavailable').hidden=false;
    $('title').textContent='Afterfire';
    $('hint').textContent='A porcelain puzzle in three dimensions.';
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.04;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(27,1,.1,60);
  camera.position.z=cameraDistance;
  const environment=new T.PMREMGenerator(renderer), room=new T.RoomEnvironment();
  const lighting=environment.fromScene(room,.026);
  scene.environment=lighting.texture; scene.environmentIntensity=.65;
  room.dispose();environment.dispose();
  scene.add(new T.HemisphereLight(0xd6edff,0x92724c,.9));
  function light(color,brightness,position){
    const l=new T.DirectionalLight(color,brightness);
    l.position.set(...position);scene.add(l);return l;
  }
  light(0xfff3df,2.04,[-3.8,4.5,3.0]);
  light(0x9accff,1.55,[2.1,1.5,-2.6]);
  light(0xffcf83,1.4,[-1.8,2.5,-2.1]);
  const flash=light(0xffbb58,0,[1,0,4]);
  const orbit=new T.Group();
  scene.add(orbit);
  orbit.rotation.order='YXZ';
  const travel={value:-1};
  const mats={
    glaze:new T.MeshStandardMaterial({roughness:.185,metalness:.045}),
    inner:new T.MeshStandardMaterial({color:0xb8c2bf,roughness:.56,side:T.DoubleSide}),
    rim:new T.MeshStandardMaterial({color:0xf4c572,metalness:.67,roughness:.24,side:T.DoubleSide}),
    gold:new T.MeshStandardMaterial({color:0xffbd3c,metalness:.66,roughness:.23,side:T.DoubleSide})
  };
  // Every vertex on a given camera ray has the same image coordinates.
  // At the matching view, sort overlapping fragments by their unbroken depth
  // so the back of the ceramic cannot cover the painted front.
  const orderBlend={value:0}, originalDepth={value:v3(0,0,1)};
  function depthOrder(shader) {
    shader.uniforms.orderBlend=orderBlend;
    shader.uniforms.originalDepth=originalDepth;
    shader.vertexShader='uniform float orderBlend; uniform vec3 originalDepth;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
       float depth=dot(originalDepth,position)-8.0;
       vec4 projected=projectionMatrix*vec4(0.,0.,depth,1.);
       gl_Position.z=mix(gl_Position.z,projected.z*gl_Position.w/projected.w,orderBlend);`
    );
  }
  for(const m of [mats.glaze,mats.inner,mats.rim])m.onBeforeCompile=depthOrder;
  mats.gold.onBeforeCompile=shader=>{
    shader.uniforms.kTravel=travel;
    shader.vertexShader='varying float distanceFromImpact;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ndistanceFromImpact=uv.x;');
    shader.fragmentShader='uniform float kTravel; varying float distanceFromImpact;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       float age=kTravel-distanceFromImpact;
       if(age<0.)discard;
       totalEmissiveRadiance+=vec3(1.,.48,.075)*(.32+3.2*exp(-age*7.));`);
  };
  function haloTexture(){
    const paper=document.createElement('canvas');
    paper.width=paper.height=128;
    const c=paper.getContext('2d'),grad=c.createRadialGradient(64,64,0,64,64,64);
    grad.addColorStop(0,'#fff');grad.addColorStop(.35,'#ffffff7a');grad.addColorStop(1,'#ffffff00');
    c.fillStyle=grad;c.fillRect(0,0,128,128);
    return new T.CanvasTexture(paper);
  }
  const halo=haloTexture();
  const shadow=new T.Mesh(new T.PlaneGeometry(3,.34),new T.MeshBasicMaterial({color:0x000713,map:halo,transparent:true,opacity:.83,depthWrite:false}));
  shadow.position.set(0,-1.48,-.1);scene.add(shadow);
  const rng=randomSeed(7125);
  function dust(count,size,opacity){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(3*count),3));
    const m=new T.PointsMaterial({color:0xffda86,map:halo,size,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending});
    const cloud=new T.Points(geo,m);cloud.frustumCulled=false;scene.add(cloud);return cloud;
  }
  const motes=dust(156,.021,.7),sparks=dust(280,.048,0);
  const particles=Array.from({length:280},()=>({a:rng()*Math.PI*2,s:.34+rng()*1.75,t:rng(),z:rng()*2-1}));
  const dots=motes.geometry.attributes.position;
  for(let i=0;i<dots.count;i++)dots.setXYZ(i,(rng()-.5)*6.2,(rng()-.5)*3.9,-.6-1.6*rng());
  const impact=v3();
  function animateSparks(age,repaired=false) {
    const attribute=sparks.geometry.attributes.position;
    sparks.visible=age>=0&&age<1.65&&!reduced;
    if(!sparks.visible)return;
    sparks.material.opacity=1.15*(1-ease((age-.17)/1.45));
    const burst=1-Math.exp(-age*2.9);
    for(let j=0;j<particles.length;j++){
      const {a,s,t,z}=particles[j];
      if(repaired)attribute.setXYZ(j,Math.cos(a)*(.4+burst*s*.58),-1.4+2.7*t+age*.65,Math.sin(a)*(.4+burst*s*.58));
      else attribute.setXYZ(j,impact.x+Math.cos(a)*s*burst,impact.y+Math.sin(a)*s*burst+.27*age-age*age*.57,impact.z+z*burst*.76);
    }
    attribute.needsUpdate=true;
  }

  let audio=null, audible=true;
  function unlock(){
    if(!audible)return;
    try {
      if(!audio)audio=new AudioContext();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
    }catch{audible=false;}
  }
  function chime(frequency,duration,volume,delay=0){
    if(!audio||!audible)return;
    const start=audio.currentTime+delay;
    for(const [ratio,amp] of [[1,1],[2.65,.26],[4.13,.115]]){
      const osc=audio.createOscillator(), gain=audio.createGain();
      osc.frequency.value=frequency*ratio;
      gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(volume*amp,start+.006);
      gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
      osc.connect(gain);gain.connect(audio.destination);osc.start(start);osc.stop(start+duration+.04);
    }
  }
  function breakSound(){
    chime(302,.7,.085);
    for(let j=0;j<16;j++)chime(765+Math.random()*1850,.09+Math.random()*.38,.027,Math.random()**2*.34);
  }
  $('sound').onclick=()=>{
    audible=!audible;
    if(!audible&&audio)audio.suspend().catch(()=>{});
    if(audible){unlock();chime(675,.8,.055);}
    $('soundText').textContent=audible?'Sound on':'Sound off';
    $('sound').setAttribute('aria-pressed',audible);
  };

  const copy={
    whole:['Break the','porcelain.','Tap the vase where you want the first crack to appear.'],
    burst:['Find the','angle.','Drag the fragments until the painted landscape lines up.'],
    puzzle:['Find the','angle.','Drag in any direction to bring the pieces into alignment.'],
    aligned:['Looks','whole?','You found the one view where the pieces fit. Look from the side to see the gaps.', 'See the side view'],
    side:['Still in','pieces.','The shards are floating at different depths. Bring them home and seal the cracks with gold.', 'Mend with gold'],
    mending:['Follow','the gold.','The seams spread from the spot you struck.'],
    finish:['One of','a kind.','Drag to turn the vase. Break it somewhere else to make a new pattern.', 'Break it again']
  };
  let mode,elapsed=0,form,points,intact,gold,spin=0,tilt=.238,contact=null;
  let shards=[],sideSign,oldAngle,returnAngle,showClue=false,alignedAt=null,zoom=1;
  const angles={x:0,y:0};
  let manualView=false,rayGroup=null;
  function toggleRays(){
    if(mode!=='side'||!rayGroup)return;
    rayGroup.visible=!rayGroup.visible;
    $('rays').setAttribute('aria-pressed',rayGroup.visible);
    $('hint').textContent=rayGroup.visible?'Gold marks a shifted point. Blue marks its original position. Slide to 0° and watch each pair overlap.':copy.side[2];
    $('rays').firstChild.textContent=rayGroup.visible?'Hide rays ':'Show rays ';
  }
  function buildRays(){
    rayGroup=new T.Group();
    const eye=v3(0,0,cameraDistance);
    const samples=shards.filter(item=>Math.abs(item.depth)>.45)
      .sort((a,b)=>a.home.y-b.home.y);
    if(samples.length){
      for(let i=0;i<Math.min(5,samples.length);i++){
        const index=Math.round(i*(samples.length-1)/Math.max(1,Math.min(5,samples.length)-1));
        const {home,depth}=samples[index];
        const actual=home.clone().lerp(eye,depth/cameraDistance);
        const axis=eye.clone().sub(home).normalize();
        const ends=[home.clone().addScaledVector(axis,-2.1),home.clone().addScaledVector(axis,2.35)];
        const line=new T.Line(new T.BufferGeometry().setFromPoints(ends),new T.LineBasicMaterial({
          color:0xffbe51,transparent:true,opacity:.85,depthTest:false,depthWrite:false
        }));
        line.renderOrder=7;rayGroup.add(line);
        for(const [point,color] of [[home,0x54ddfb],[actual,0xff9e12]]){
          const dot=new T.Points(new T.BufferGeometry().setFromPoints([point]),new T.PointsMaterial({
            color,size:.155,map:halo,alphaTest:.31,depthTest:false,depthWrite:false,transparent:true,toneMapped:false
          }));
          dot.renderOrder=8;rayGroup.add(dot);
        }
      }
    }
    rayGroup.visible=false;orbit.add(rayGroup);
  }
  function displayAngle(degrees){
    const radians=degrees*Math.PI/180;
    const side=sideSign;
    orbit.rotation.set(-.065*radians/1.14,side*radians,0);
    const f=ease(radians/1.14);
    zoom=1-(camera.aspect<1?.44:.31)*f;
    shadow.material.opacity=.77-.55*f;
    $('angle').value=Math.round(degrees);
    $('degrees').textContent=Math.round(degrees)+'°';
  }
  $('angle').oninput=e=>{manualView=true;displayAngle(+e.target.value);};
  $('rays').onclick=toggleRays;
  const initialView={x:0,y:0};
  const nameList=Object.keys(FORMS);
  if(studioPiece)nameList.unshift('My vase');
  function updateUI(next){
    mode=next;elapsed=0;alignedAt=null;contact=null;
    const [start,end,hint,action]=copy[mode];
    $('title').replaceChildren(start+' ',Object.assign(document.createElement('em'),{textContent:end}));
    $('hint').textContent=hint;
    $('actions').hidden=!action;
    $('advance').textContent=action||'';
    $('again').hidden=mode!=='finish';$('again').textContent='Choose a vase';
    $('forms').hidden=mode!=='whole';$('gameTools').hidden=!['burst','puzzle','aligned','side'].includes(mode);
    $('match').hidden=mode!=='puzzle';
    $('anglePanel').hidden=mode!=='side';
    if(mode==='side'){
      manualView=false;buildRays();
      $('rays').setAttribute('aria-pressed','false');
      $('rays').firstChild.textContent='Show rays ';
    } else if(rayGroup) {
      rayGroup.traverse(item=>item.material?.dispose());
      dispose(rayGroup);rayGroup=null;
    }
    $('impact').hidden=true;
    art.style.cursor=['puzzle','finish'].includes(mode)?'grab':'default';
    art.setAttribute('aria-label',hint+' '+(action||''));
    if(mode==='puzzle')readout();
  }
  function readout(){
    const distance=Math.hypot(angles.x,angles.y);
    const percent=Math.min(99,Math.max(0,Math.round(100-100*distance/1.42)));
    $('fill').style.transform='scaleX('+percent/100+')';
    $('percent').textContent=percent+'% aligned';
    const step=[];
    if(Math.abs(angles.y)>.045)step.push(angles.y>0?'left':'right');
    if(Math.abs(angles.x)>.045)step.push(angles.x>0?'up':'down');
    $('direction').textContent=step.length?'Drag '+step.join(' and ')+'.':'Almost there. Release to lock.';
    $('direction').hidden=!showClue;
    $('clue').textContent=showClue?'Hide hint':'Show hint';
  }
  $('clue').onclick=()=>{showClue=!showClue;readout();};
  function dispose(node){
    if(!node)return;
    node.removeFromParent();
    node.traverse(m=>{if(m.geometry)m.geometry.dispose();});
  }
  function clearPieces(){
    for(const item of shards)dispose(item.node);
    shards=[];dispose(gold);gold=null;travel.value=-1;
    orbit.rotation.set(0,0,0);orbit.position.set(0,0,0);flash.intensity=0;
    angles.x=angles.y=0;zoom=1;sparks.visible=false;shadow.material.opacity=.83;
    showClue=false;
  }
  function select(name){
    clearPieces();
    form=name;spin=0;
    dispose(intact);
    points=name==='My vase'?studioPiece.points:initialProfile(name);
    mats.glaze.map?.dispose();
    mats.glaze.map=name==='My vase'?studioTexture(studioPiece):landscape(name);
    mats.glaze.needsUpdate=true;
    intact=Fracture.whole(points,mats);
    intact.rotation.set(tilt,spin,0);orbit.add(intact);
    for(const btn of $('forms').children)btn.setAttribute('aria-pressed',btn.textContent===name);
    updateUI('whole');
  }
  for(const key of nameList){
    const btn=document.createElement('button'),icon=document.createElement('canvas');
    icon.width=74;icon.height=94;icon.setAttribute('aria-hidden','true');
    const c=icon.getContext('2d');
    const rows=Spline.sample(Spline.segments(key==='My vase'?studioPiece.points:initialProfile(key)),8);
    c.fillStyle='#f1d39d';c.beginPath();
    for(const [r,y] of rows)c.lineTo(37+28*r,85-30*y);
    for(const [r,y] of rows.reverse())c.lineTo(37-28*r,85-30*y);
    c.fill();btn.append(icon,key);btn.onclick=()=>select(key);$('forms').append(btn);
  }
  function startOver(){
    clearPieces();intact.visible=true;intact.rotation.set(tilt,spin,0);
    updateUI('whole');
  }
  $('restart').onclick=startOver;
  $('again').onclick=startOver;
  function split(uv,hit){
    unlock();breakSound();
    const rand=randomSeed(Math.floor(uv.x*1e6)^Math.floor(uv.y*1e7)^Math.floor(Math.random()*1e8));
    const pieces=Fracture.shatter(points,uv,mats,rand);
    impact.copy(hit);intact.visible=false;
    originalDepth.value.set(0,0,1).applyQuaternion(intact.quaternion.clone().invert());
    gold=pieces.gold;gold.rotation.copy(intact.rotation);orbit.add(gold);gold.visible=false;
    for(const fragment of pieces.parts){
      const node=new T.Group();
      fragment.rotation.copy(intact.rotation);
      node.add(fragment);orbit.add(node);
      fragment.children[0].geometry.computeBoundingSphere();
      const center=fragment.children[0].geometry.boundingSphere.center.clone().applyQuaternion(fragment.quaternion);
      const direction=center.clone().sub(hit);
      direction.z*=.4;
      direction.normalize().multiplyScalar(.5+rand()*.95);
      direction.z+=rand()*.6;
      const depth=(rand()-.5)*3.3+center.z*.7;
      shards.push({node,home:center,depth,direction,axis:v3(rand()-.5,rand()-.5,rand()-.5).normalize(),angle:(rand()-.5)*2.2});
    }
    initialView.x=(.24+.26*rand())*(rand()<.5?1:-1);
    initialView.y=(.48+.26*rand())*(rand()<.5?1:-1);
    Object.assign(angles,initialView);
    updateUI('burst');
  }
  // A homothety about the pinhole preserves the projected x/z and y/z
  // of every vertex. Rotate around the vessel to reveal the depth offsets.
  function pose(spread,burst=0){
    for(const item of shards){
      const {node,depth,direction,axis,angle}=item;
      const offset=depth*spread;
      node.scale.setScalar(1-offset/cameraDistance);
      node.position.set(0,0,offset).addScaledVector(direction,burst);
      node.quaternion.setFromAxisAngle(axis,angle*burst);
    }
  }
  function solve(){
    if(mode!=='puzzle')return;
    oldAngle={...angles};updateUI('aligned');
    [554,831,1109].forEach((f,i)=>chime(f,1.3,.044,.1*i));
  }
  function advance(){
    unlock();
    if(mode==='aligned'){
      sideSign=initialView.y>0?1:-1;
      updateUI('side');
    }else if(mode==='side'){
      returnAngle={x:orbit.rotation.x,y:orbit.rotation.y,zoom};
      updateUI('mending');
      [330,494,659,831,988].forEach((f,i)=>chime(f,2,.04,.25*i+.49));
    }else if(mode==='finish'){
      spin=orbit.rotation.y+spin;
      startOver();
    }
  }
  $('advance').onclick=advance;
  const ray=new T.Raycaster(),pointer=new T.Vector2();
  function cast(x,y){
    const box=art.getBoundingClientRect();
    pointer.set((x-box.left)/box.width*2-1,1-(y-box.top)/box.height*2);
    camera.updateMatrixWorld();scene.updateMatrixWorld(true);
    ray.setFromCamera(pointer,camera);
    return ray.intersectObject(intact.children[0],false)[0];
  }
  function moveView(x,y) {
    angles.x=clamp(x,-1.12,1.12);angles.y=clamp(y,-1.35,1.35);
    orbit.rotation.set(angles.x,angles.y,0);readout();
  }
  art.onpointerdown=e=>{
    if(e.button!==0||contact)return;
    unlock();
    if(mode==='whole'){
      const hit=cast(e.clientX,e.clientY);
      if(hit)split(hit.uv,hit.point);
      return;
    }
    if(mode!=='puzzle'&&mode!=='finish')return;
    art.setPointerCapture(e.pointerId);art.style.cursor='grabbing';
    contact={id:e.pointerId,x:e.clientX,y:e.clientY,ax:orbit.rotation.x,ay:orbit.rotation.y};
  };
  art.onpointermove=e=>{
    if(mode==='whole'&&e.pointerType!=='touch'){
      const hit=cast(e.clientX,e.clientY),box=art.getBoundingClientRect();
      art.style.cursor=hit?'none':'default';
      $('impact').hidden=!hit;
      $('impact').style.left=(e.clientX-box.left)+'px';$('impact').style.top=(e.clientY-box.top)+'px';
    }
    if(!contact||e.pointerId!==contact.id)return;
    const scale=2.28/Math.min(art.clientWidth,art.clientHeight);
    const x=contact.ax+(e.clientY-contact.y)*scale,y=contact.ay+(e.clientX-contact.x)*scale;
    if(mode==='puzzle')moveView(x,y);
    else if(mode==='finish')orbit.rotation.set(clamp(x,-.48,.48),y,0);
  };
  art.onpointerleave=()=>{$('impact').hidden=true;};
  function release(e){
    if(!contact||contact.id!==e.pointerId)return;
    contact=null;art.style.cursor='grab';
    if(mode==='puzzle'&&Math.hypot(angles.x,angles.y)<.091)solve();
  }
  for(const type of ['pointerup','lostpointercapture','pointercancel'])art.addEventListener(type,release);
  window.addEventListener('blur',()=>{contact=null;});
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.key.toLowerCase()==='x'&&!e.repeat){toggleRays();return;}
    if(e.target.closest('input'))return;
    if(e.target.closest('button,a')&&(e.key==='Enter'||e.key===' '))return;
    if(e.key==='Enter'||e.key===' '){
      e.preventDefault();if(e.repeat)return;
      if(mode==='whole'){
        const b=art.getBoundingClientRect();
        const hit=cast(b.left+b.width/2,b.top+b.height/2);
        if(hit)split(hit.uv,hit.point);
      }else advance();
    }
    if(mode!=='puzzle'&&mode!=='finish')return;
    const delta={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]}[e.key];
    if(!delta)return;
    e.preventDefault();
    if(mode==='finish'){orbit.rotation.y+=delta[1]*.14;orbit.rotation.x=clamp(orbit.rotation.x+delta[0]*.07,-.48,.48);return;}
    moveView(angles.x+delta[0]*.055,angles.y+delta[1]*.055);
    if(Math.hypot(angles.x,angles.y)<.083)solve();
  });
  function resize(){
    const w=art.clientWidth,h=art.clientHeight;
    if(!w||!h)return;
    renderer.setSize(w,h,false);camera.aspect=w/h;
    camera.fov=2*Math.atan(Math.max(1.82,1.55/camera.aspect)/cameraDistance)*180/Math.PI;
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
  }
  new ResizeObserver(resize).observe(stage);
  let then=performance.now(),time=0;
  function loop(now){
    const dt=Math.min(.065,(now-then)/1000);then=now;elapsed+=dt;time+=dt;
    const t=reduced?elapsed*3:elapsed;
    if(!reduced){
      motes.rotation.z=.045*Math.sin(time*.27);motes.position.y=Math.sin(time*.53)*.075;
    }
    if(mode==='whole'){
      orbit.position.y=reduced?0:.023*Math.sin(time*1.22);
      intact.rotation.y=spin+(reduced?0:.075*Math.sin(time*.54));
      shadow.material.opacity=.81-orbit.position.y*2;
    }else if(mode==='burst'){
      const p=ease(t/1.12),bounce=Math.sin(Math.PI*Math.pow(clamp(t/1.12,0,1),.63));
      orbit.position.y=0;
      pose(p,reduced?0:bounce);
      orbit.rotation.set(initialView.x*p,initialView.y*p,0);
      zoom=1-(camera.aspect<1?.36:.22)*ease(t/.52);
      flash.intensity=reduced?0:2*(1-ease(t/.37));
      shadow.material.opacity=.76-.53*p;
      animateSparks(t);
      if(t>=1.12)updateUI('puzzle');
    }else if(mode==='puzzle'){
      animateSparks(1.12+t);
      if(Math.hypot(angles.x,angles.y)<.065){
        if(alignedAt===null)alignedAt=elapsed;
        if(elapsed-alignedAt>.25)solve();
      }else alignedAt=null;
    }else if(mode==='aligned'){
      sparks.visible=false;
      const settle=1-ease(t/.36);
      orbit.rotation.set(oldAngle.x*settle,oldAngle.y*settle,0);
      zoom=1-(camera.aspect<1?.36:.22)*(1-ease(t/.65));
      shadow.material.opacity=.23+.54*ease(t/.65);
    }else if(mode==='side'){
      if(!manualView)displayAngle(66*ease(t/1.16));
    }else if(mode==='mending'){
      const q=1-ease(t/1.18);
      pose(1-ease(t/1.06));
      orbit.rotation.set(returnAngle.x*q,returnAngle.y*q,0);
      zoom=1-(1-returnAngle.zoom)*q;
      shadow.material.opacity=.77-.55*q;
      gold.visible=t>=1.06;travel.value=(t-1.06)*1.76;
      animateSparks(t-1.16,true);
      flash.intensity=.76*Math.max(0,Math.sin(Math.PI*clamp((t-1.05)/1.57,0,1)));
      if(t>3.1){
        sparks.visible=false;flash.intensity=0;travel.value=5;
        // Use the seamless body beneath the raised gold once the parts meet.
        for(const item of shards)dispose(item.node);
        shards=[];intact.visible=true;updateUI('finish');
      }
    }else if(mode==='finish'&&!contact&&!reduced)orbit.rotation.y+=dt*.16;
    if(camera.zoom!==zoom){camera.zoom=zoom;camera.updateProjectionMatrix();}
    const orbitAngle=Math.hypot(orbit.rotation.x,orbit.rotation.y);
    orderBlend.value=shards.length&&mode!=='burst'?1-ease(orbitAngle/.28):0;
    renderer.render(scene,camera);requestAnimationFrame(loop);
  }
  select(nameList[0]);resize();requestAnimationFrame(loop);
})();
