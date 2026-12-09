// All textures are generated locally. The painted porcelain is a periodic UV
// drawing so the brushwork wraps once around the entire vessel without a seam.
function paintedSlip(glaze) {
  const canvas = document.createElement('canvas');
  const w = canvas.width = 2048, h = canvas.height = 1024;
  const c = canvas.getContext('2d');
  c.fillStyle = glaze.base;
  c.fillRect(0,0,w,h);
  const period = Math.PI*2;
  function crest(u) {
    const a = period*u;
    return .44 + .145*Math.sin(2*a+.35) + .08*Math.sin(a-.1) + .047*Math.sin(4*a-.9);
  }
  function waterline(u, layer) {
    const a = period*u;
    return crest(u) - layer*(.43 + .11*Math.sin(2*a+.6))
      + .065*Math.sin(layer*Math.PI)*Math.sin(3*a-3*layer+.2);
  }
  function path(f) {
    c.beginPath();
    for (let x = 0; x <= w; x+=2) {
      const y = h*(1-f(x/w));
      if (x===0) c.moveTo(x,y); else c.lineTo(x,y);
    }
  }
  function stroke(f,color,width) { path(f); c.strokeStyle=color; c.lineWidth=width; c.stroke(); }
  function flood(f,color) {
    path(f); c.lineTo(w,h); c.lineTo(0,h); c.closePath(); c.fillStyle=color; c.fill();
  }
  // Broad bands and finer parallel brush lines follow the same winding crest.
  flood(u => crest(u)+.053, glaze.mid);
  flood(u => crest(u)+.036, glaze.base);
  stroke(u => crest(u)+.070,glaze.dark,2.2);
  flood(crest,glaze.dark);
  for (let i=1; i<=36; i++) {
    const layer=i/38;
    const wobble=(u) => .0015*Math.sin(period*12*u+i*.45);
    const color = i%7===0 ? glaze.base : i%3===0 ? glaze.light : glaze.mid;
    stroke(u => waterline(u,layer)+wobble(u),color,i%7===0?4.2:i%3===0?2.6:1.9);
  }
  flood(u=>.083+.006*Math.sin(period*2*u),glaze.base);
  for (const [y, color, width] of [[.096,glaze.dark,3],[.081,glaze.mid,2],[.057,glaze.dark,5],[.932,glaze.mid,2],[.945,glaze.dark,4],[.982,glaze.dark,13],[.995,glaze.mid,4]]) {
    stroke(u => y+.00065*Math.sin(period*5*u+.9), color, width);
  }
  // A deterministic dither and throwing rings add grain to the pale body too.
  const pixels=c.getImageData(0,0,w,h), bytes=pixels.data;
  let seed=1837;
  for (let y=0; y<h; y++) {
    const ring=.7*Math.sin(.82*y)+.6*Math.sin(.19*y);
    for (let x=0; x<w; x++) {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const u=seed/4294967296;
      const shading=(u-.5)*11+ring-(u>.996?28:0);
      const j=4*(y*w+x);
      bytes[j]+=shading; bytes[j+1]+=shading; bytes[j+2]+=shading;
    }
  }
  c.putImageData(pixels,0,0);
  const tex=new THREE.CanvasTexture(canvas);
  tex.colorSpace=THREE.SRGBColorSpace; tex.wrapS=THREE.RepeatWrapping; tex.anisotropy=4;
  return tex;
}
function makeStudio(canvas) {
  const T=THREE, renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1,1.8));
  renderer.shadowMap.enabled=true; renderer.shadowMap.type=T.VSMShadowMap;
  renderer.toneMapping=T.ACESFilmicToneMapping; renderer.toneMappingExposure=.99;
  const scene=new T.Scene(); scene.background=new T.Color(0xe6ddcc);
  const cam=new T.OrthographicCamera(-3,3,3,-3,.05,160);
  const pm=new T.PMREMGenerator(renderer), room=new T.RoomEnvironment(), env=pm.fromScene(room,.028);
  scene.environment=env.texture; scene.environmentIntensity=.37;
  room.dispose(); pm.dispose();
  const hemi=new T.HemisphereLight(0xfff5df,0xa58e78,.76); scene.add(hemi);
  const sun=new T.DirectionalLight(0xffecd9,2.5);
  sun.position.set(-4.7,7.9,4.2); sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-4.7,right:4.7,top:4.7,bottom:-4.7,near:.4,far:22});
  sun.shadow.mapSize.set(1024,1024); sun.shadow.normalBias=.012; sun.shadow.bias=-.00012;
  sun.shadow.radius=5; sun.shadow.blurSamples=10; scene.add(sun);
  const glint=new T.DirectionalLight(0xe5edff,.85); glint.position.set(3,5,-3); scene.add(glint);
  const floorMat=new T.MeshStandardMaterial({color:0xd3cbbd,roughness:.95});
  const floor=new T.Mesh(new T.PlaneGeometry(180,180),floorMat);
  floor.rotation.x=-Math.PI/2; floor.position.y=-.25; floor.receiveShadow=true; scene.add(floor);
  function lathe(points, material) {
    const mesh=new T.Mesh(new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),144),material);
    mesh.castShadow=true; mesh.receiveShadow=true; scene.add(mesh); return mesh;
  }
  const wheelMaterial=new T.MeshStandardMaterial({color:0xb79d80,roughness:.85});
  lathe([[.01,-.246],[1.43,-.246],[1.49,-.22],[1.52,-.20],[1.52,-.15],
    [1.50,-.14],[1.52,-.12],[1.52,-.05],[1.49,-.014],[1.44,-.005],[.001,-.005]],wheelMaterial);
  const pot=new T.Group(); scene.add(pot);
  const finish=new T.MeshStandardMaterial({roughness:.30,metalness:.035,envMapIntensity:.88});
  const inside=new T.MeshStandardMaterial({roughness:.48,vertexColors:true,side:T.DoubleSide});
  const rimMat=new T.MeshStandardMaterial({roughness:.29,metalness:.025,side:T.DoubleSide});
  const cobalt={base:'#f2e5ca',dark:'#14365e',mid:'#355e85',light:'#93afbd'};
  finish.map=paintedSlip(cobalt);
  rimMat.color.set(cobalt.dark);
  const outer=new T.Mesh(undefined,finish), inner=new T.Mesh(undefined,inside), rim=new T.Mesh(undefined,rimMat);
  for (const mesh of [outer,inner,rim]) {mesh.castShadow=true;mesh.receiveShadow=true;pot.add(mesh);}
  const ringMaterial=new T.MeshBasicMaterial({color:0xb6522a,toneMapped:false});
  const ring=new T.Mesh(undefined,ringMaterial);
  pot.add(ring);
  function markJoin(point, visible) {
    const [r,h]=point;
    const hoop=[];
    for (let i=0;i<=10;i++) {
      const a=2*Math.PI*i/10;
      hoop.push(new T.Vector2(r/10+.006+.009*Math.cos(a),h/10+.009*Math.sin(a)));
    }
    replace(ring,new T.LatheGeometry(hoop,144));
    ring.visible=visible;
    invalidate();
  }
  function replace(mesh,geometry) {mesh.geometry.dispose(); mesh.geometry=geometry;}
  function rebuild(curves) {
    const steps=12, n=144, samples=Spline.sample(curves,steps), H=samples.at(-1)[1];
    const pos=[],normal=[],uv=[],idx=[],insidePoints=[];
    for (let j=0;j<samples.length;j++) {
      const [rc,yc]=samples[j], r=rc/10,y=yc/10;
      const k=Math.min(Math.floor(j/steps),curves.length-1);
      const [dr,dy]=Spline.evaluate(curves[k],(j-k*steps)/steps,Spline.derivative);
      const l=Math.hypot(dr,dy);
      for (let i=0;i<=n;i++) {
        const a=2*Math.PI*i/n,s=Math.sin(a),c=Math.cos(a);
        pos.push(r*s,y,r*c); normal.push(s*dy/l,-dr/l,c*dy/l);uv.push(i/n,yc/H);
        if (j>0&&i>0) {
          const b=j*(n+1)+i; idx.push(b-n-2,b-n-1,b,b-n-2,b,b-1);
        }
      }
      if (y>.075) insidePoints.push([r-.052,y]);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);replace(outer,geo);
    const end=samples.at(-1), R=end[0]/10, Y=end[1]/10;
    const cap=[];
    for (let i=0;i<=12;i++) {const a=i*Math.PI/12;cap.push(new T.Vector2(R-.026+.026*Math.cos(a),Y+.026*Math.sin(a)));}
    replace(rim,new T.LatheGeometry(cap,n));
    insidePoints.reverse();insidePoints.push([Math.max(.06,samples[0][0]/10-.052),.07],[.001,.07]);
    const innerGeo=new T.LatheGeometry(insidePoints.map(p=>new T.Vector2(...p)),n),colors=[];
    const coords=innerGeo.attributes.position, porcelain=new T.Color(0xe7d7b9);
    for (let i=0;i<coords.count;i++) {
      const depth=Y-coords.getY(i),shade=.085+.86*Math.exp(-7.5*depth/Math.max(.22,R));
      colors.push(porcelain.r*shade,porcelain.g*shade,porcelain.b*shade);
    }
    innerGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3));replace(inner,innerGeo);
    height=Y; invalidate();
  }
  let yaw=.25, pitch=.225, zoom=1, height=2.64,scheduled=false;
  function invalidate() {if (!scheduled) {scheduled=true;requestAnimationFrame(frame);}}
  function frame() {
    scheduled=false;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if (!w||!h) return;
    const dpr=renderer.getPixelRatio();
    if (Math.abs(canvas.width-w*dpr)>1||Math.abs(canvas.height-h*dpr)>1) renderer.setSize(w,h,false);
    const aspect=w/h;
    const span=Math.max(3.8,3.65/aspect)/zoom;
    cam.left=-span*aspect/2;cam.right=-cam.left;cam.top=span/2;cam.bottom=-cam.top;
    const targetY=height*.42, D=11;
    cam.position.set(D*Math.sin(yaw)*Math.cos(pitch),targetY+D*Math.sin(pitch),D*Math.cos(yaw)*Math.cos(pitch));
    cam.lookAt(0,targetY,0);cam.updateProjectionMatrix();renderer.render(scene,cam);
  }
  new ResizeObserver(invalidate).observe(canvas);
  let pointer=null;
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0 || pointer) return;
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);canvas.classList.add('moving');
  });
  canvas.addEventListener('pointermove',e=>{
    if(pointer?.id!==e.pointerId) return;
    yaw-=(e.clientX-pointer.x)*.008; pitch=Math.max(.11,Math.min(1.13,pitch+(e.clientY-pointer.y)*.005));
    pointer.x=e.clientX;pointer.y=e.clientY;invalidate();
  });
  function release(e){if(pointer?.id===e.pointerId){pointer=null;canvas.classList.remove('moving');}}
  canvas.addEventListener('pointerup',release);canvas.addEventListener('lostpointercapture',release);
  function zoomBy(f) {zoom=Math.max(.79,Math.min(1.42,zoom*f));invalidate();}
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoomBy(Math.exp(-Math.max(-100,Math.min(100,e.deltaY))*.0018));},{passive:false});
  canvas.addEventListener('keydown',e=>{
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home'].includes(e.key)) e.preventDefault(); else return;
    if(e.key==='Home') resetView();
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight') yaw+=e.key==='ArrowLeft'?-.12:.12;
    else if(e.key==='ArrowUp'||e.key==='ArrowDown') pitch=Math.max(.11,Math.min(1.13,pitch+(e.key==='ArrowUp'?.08:-.08)));
    else zoomBy(e.key==='-'?1/1.1:1.1); invalidate();
  });
  function resetView(){yaw=.25;pitch=.225;zoom=1;pot.rotation.y=0;invalidate();}
  return {rebuild, markJoin, resetView};
}
