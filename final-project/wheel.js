const FORMS={
  Meiping:[.44,.46,.55,.71,.89,1.02,1.04,.95,.72,.37,.30,.37],
  'Moon jar':[.47,.55,.77,.95,1.09,1.15,1.14,1.08,.98,.77,.54,.52],
  Gourd:[.42,.57,.9,.96,.84,.53,.37,.54,.64,.53,.30,.23]
};
const HEIGHT=2.55;
const initialProfile=name=>FORMS[name].map((r,i,a)=>[r,HEIGHT*i/(a.length-1)]);
function vesselGeometry(points){
  const T=THREE, n=96, steps=6, segs=Spline.segments(points), rows=[];
  for(let j=0;j<=segs.length*steps;j++){
    const k=Math.min(segs.length-1,Math.floor(j/steps)), t=j/steps-k;
    const [r,y]=Spline.evaluate(segs[k],t), [dr,dy]=Spline.evaluate(segs[k],t,Spline.derivative);
    rows.push({r,y,dr,dy,v:y/HEIGHT});
  }
  const path=[...rows];
  const top=rows.at(-1), lip=.041;
  // A rounded lip connects the outside to a hollow, darkened inner wall.
  for(let k=1;k<=8;k++){
    const a=k*Math.PI/8;
    path.push({r:top.r-lip+lip*Math.cos(a),y:top.y+lip*Math.sin(a),dr:-Math.sin(a),dy:Math.cos(a),v:1});
  }
  for(let j=rows.length-2;j>=2;j--){
    const p=rows[j];path.push({r:Math.max(.06,p.r-2*lip),y:p.y,dr:-p.dr,dy:-p.dy,v:0});
  }
  path.push({r:.001,y:rows[2].y,dr:-1,dy:0,v:0});
  const pos=[],nor=[],uv=[],idx=[];
  path.forEach((p,j)=>{
    const l=Math.hypot(p.dr,p.dy)||1;
    for(let i=0;i<=n;i++){
      const u=i/n,a=2*Math.PI*u,s=Math.sin(a),c=Math.cos(a);
      pos.push(p.r*s,p.y,p.r*c);nor.push(s*p.dy/l,-p.dr/l,c*p.dy/l);uv.push(u,p.v);
      if(j<path.length-1&&i<n){const q=j*(n+1)+i;idx.push(q,q+1,q+n+1,q+1,q+n+2,q+n+1);}
    }
  });
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('normal',new T.Float32BufferAttribute(nor,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);
  geo.userData.outerTriangles=(rows.length-1)*n*2;
  return geo;
}
class WheelScene {
  constructor(canvas,field,points){
    const T=THREE;this.canvas=canvas;
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
    this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.0;
    this.scene=new T.Scene();this.camera=new T.OrthographicCamera(-3,3,3,-3,.1,80);
    this.camera.position.set(0,4.08,10);this.camera.lookAt(0,.98,0);
    const gen=new T.PMREMGenerator(this.renderer),room=new T.RoomEnvironment(),env=gen.fromScene(room,.035);
    this.scene.environment=env.texture;this.scene.environmentIntensity=.47;room.dispose();gen.dispose();
    const hemi=new T.HemisphereLight(0xfff4e6,0x67584a,.74);this.scene.add(hemi);
    this.sun=new T.DirectionalLight(0xffe9d1,2.25);this.sun.position.set(-3.8,6.2,3.1);this.sun.castShadow=true;
    const sh=this.sun.shadow;Object.assign(sh.camera,{left:-4,right:4,top:4,bottom:-4,near:.1,far:16});sh.mapSize.set(1024,1024);sh.bias=-.00045;sh.normalBias=.008;this.scene.add(this.sun);
    const edge=new T.DirectionalLight(0xffe9d9,.75);edge.position.set(3.4,2.3,-1);this.scene.add(edge);
    this.wheel=new T.Group();this.scene.add(this.wheel);
    const std=(c,roughness,metalness=0)=>new T.MeshStandardMaterial({color:c,roughness,metalness});
    const cylinder=(parent,rt,rb,h,y,mat)=>{
      const m=new T.Mesh(new T.CylinderGeometry(rt,rb,h,112),mat);m.position.y=y;m.castShadow=m.receiveShadow=true;parent.add(m);return m;
    };
    const wood=std(0x684734,.56), steel=std(0x524c41,.42,.65),rim=std(0xb49c7f,.42,.56);
    cylinder(this.scene,1.45,1.53,.27,-.50,wood);cylinder(this.scene,1.32,1.42,.09,-.32,steel);
    cylinder(this.wheel,1.63,1.57,.15,-.18,steel);cylinder(this.wheel,1.63,1.63,.025,-.096,rim);
    const wheelFace=std(0xa58f77,.57,.16);
    wheelFace.onBeforeCompile=s=>{
      s.vertexShader='varying vec3 wheelP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwheelP=position;');
      s.fragmentShader='varying vec3 wheelP;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat r=length(wheelP.xz); diffuseColor.rgb*=.91+.065*sin(r*160.)+.025*sin(r*410.)+.025*cos(atan(wheelP.x,wheelP.z)*3.+r*64.);');
    };
    cylinder(this.wheel,1.61,1.61,.085,-.048,wheelFace);
    for (const rad of [1.15,1.31,1.49,1.57]){
      const g=new T.TorusGeometry(rad,.007,6,132),m=new T.Mesh(g,steel);
      m.rotation.x=-Math.PI/2;m.position.y=-.003;this.wheel.add(m);
    }
    const bench=std(0xbcaa96,.94);
    // Sunlight through the workshop window, in fixed world coordinates on the bench.
    bench.onBeforeCompile=s=>{
      s.vertexShader='varying vec2 benchP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbenchP=position.xy;');
      s.fragmentShader='varying vec2 benchP;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float lightBand=dot(benchP,vec2(.86,.40));
        float litArea=smoothstep(-4.8,-2.4,lightBand)*(1.-smoothstep(-1.7,.5,lightBand));
        float rail=.12*exp(-pow((lightBand+3.15)/.12,2.));
        float grain=.013*sin(benchP.x*61.+.5*sin(benchP.y*5.));
        diffuseColor.rgb*=.68+.37*litArea-rail+grain;
      `);
    };
    const floor=new T.Mesh(new T.PlaneGeometry(100,100),bench);floor.rotation.x=-Math.PI/2;floor.position.y=-.639;floor.receiveShadow=true;this.scene.add(floor);
    // A broad contact shadow softens the join between the wheel and the bench.
    const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=256;
    const ctx=shadowCanvas.getContext('2d'),grad=ctx.createRadialGradient(128,128,45,128,128,128);
    grad.addColorStop(0,'rgba(41,26,18,.48)');grad.addColorStop(.64,'rgba(41,26,18,.24)');grad.addColorStop(1,'rgba(41,26,18,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,256,256);
    const contact=new T.Mesh(new T.PlaneGeometry(4.5,4.0),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}));
    contact.rotation.x=-Math.PI/2;contact.position.set(.15,-.635,-.02);this.scene.add(contact);
    this.heat={value:0};this.finish={value:0};this.painting={value:0};
    this.material=std(0xffffff,.55);
    this.material.onBeforeCompile=s=>{
      s.uniforms.glazeMap={value:field.texture};s.uniforms.kHeat=this.heat;s.uniforms.kFinish=this.finish;s.uniforms.kPaint=this.painting;
      s.vertexShader='varying vec3 kPos; varying vec2 kUv; varying float kInner;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nkPos=position;kUv=uv;kInner=smoothstep(.0,.8,-dot(normal.xz,normalize(position.xz)));');
      const fn=`
        uniform sampler2D glazeMap; uniform float kHeat,kFinish,kPaint;
        varying vec3 kPos; varying vec2 kUv; varying float kInner;
        float khash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
        float knoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(mix(khash(i),khash(i+vec3(1,0,0)),f.x),mix(khash(i+vec3(0,1,0)),khash(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(khash(i+vec3(0,0,1)),khash(i+vec3(1,0,1)),f.x),mix(khash(i+vec3(0,1,1)),khash(i+vec3(1)),f.x),f.y),f.z);}
      `;
      s.fragmentShader=fn+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float n=knoise(kPos*4.5);float grain=knoise(kPos*120.);
        float ridge=sin(210.*kPos.y+2.7*n+.6*sin(kPos.y*41.));
        float raw=texture2D(glazeMap,kUv).r;
        float pigment=clamp(raw*(1.+.28*(n-.5)),0.,1.);
        vec3 clay=vec3(.435,.247,.143)*(.94+.11*n+.044*grain+.046*ridge);
        vec3 slip=vec3(.78,.715,.577)*(.98+.022*ridge+.035*(grain-.5));
        vec3 base=mix(clay,slip,max(kFinish,kPaint*.84));
        vec3 blue=mix(vec3(.034,.13,.34),vec3(.003,.013,.078),pigment);
        float veins=knoise(kPos*vec3(54.,15.,54.)+5.*n);
        blue*=.79+.36*veins;
        diffuseColor.rgb=mix(base,blue,smoothstep(.008,.72,pigment));
        diffuseColor.rgb*=1.-kInner*(.58-.24*kPos.y/2.55);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.65,.67,.31)+vec3(.38,.070,.008),kHeat*.79);
      `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(.52-.25*kFinish-.13*pigment+.05*(grain-.5),.19,.64);
      `);
    };
    this.pot=new T.Mesh(vesselGeometry(points),this.material);this.pot.castShadow=this.pot.receiveShadow=true;this.wheel.add(this.pot);
    this.guide=new T.Group();this.guide.visible=false;this.scene.add(this.guide);
    this.ray=new T.Raycaster();this.pointer=new T.Vector2();this.rebuildGuides(points,.55);
    this.resize();new ResizeObserver(()=>this.resize()).observe(canvas.parentElement);
  }
  resize(){const w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(!w||!h)return;
    const aspect=w/h,half=Math.max(2.05,1.94/aspect); Object.assign(this.camera,{left:-half*aspect,right:half*aspect,top:half,bottom:-half});this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false);}
  rebuild(points,level){this.pot.geometry.dispose();this.pot.geometry=vesselGeometry(points);this.rebuildGuides(points,level);}
  rebuildGuides(points,level){
    const T=THREE,group=this.guide;
    for(const c of [...group.children]){group.remove(c);c.geometry.dispose();c.material.dispose();}
    const line=(arr,color)=>{const geo=new T.BufferGeometry().setFromPoints(arr.map(v=>new T.Vector3(...v)));const m=new T.LineBasicMaterial({color,depthTest:false});const l=new T.Line(geo,m);l.renderOrder=8;group.add(l);};
    const curves=Spline.segments(points),profile=Spline.sample(curves,10);
    line(points.map(p=>[-p[0],p[1],.02]),0x3d281a);
    line(profile.map(p=>[p[0],p[1],.02]),0x00565e);
    points.forEach(([r,y])=>{const a=[];for(let k=0;k<=12;k++){const t=k*Math.PI/6;a.push([-r+.027*Math.cos(t),y+.027*Math.sin(t),.025]);}line(a,0xfff3cd);});
    const k=Math.min(curves.length-1,Math.floor(level*curves.length)),t=level*curves.length-k;
    const [r,y]=Spline.evaluate(curves[k],t),[dr,dy]=Spline.evaluate(curves[k],t,Spline.derivative),len=Math.hypot(dr,dy);
    line([[r-.26*dr/len,y-.26*dy/len,.02],[r+.26*dr/len,y+.26*dy/len,.02]],0x00736f);
    line([[r,y,.02],[r+.32*dy/len,y-.32*dr/len,.02]],0xad331c);
  }
  hit(x,y){const rect=this.canvas.getBoundingClientRect();this.pointer.set(2*(x-rect.left)/rect.width-1,1-2*(y-rect.top)/rect.height);
    this.scene.updateMatrixWorld(true);this.camera.updateMatrixWorld();this.ray.setFromCamera(this.pointer,this.camera);
    const hit=this.ray.intersectObject(this.pot,false).find(h=>h.faceIndex<this.pot.geometry.userData.outerTriangles);
    return hit?{u:hit.uv.x,v:hit.uv.y,x:hit.point.x}:null;}
  draw(){this.renderer.render(this.scene,this.camera);}
  snapshot(){
    this.draw();const c=document.createElement('canvas');c.width=420;c.height=320;
    const w=this.canvas.width,h=this.canvas.height,sw=Math.min(w,h*420/320),sh=sw*320/420;
    c.getContext('2d').drawImage(this.canvas,(w-sw)/2,(h-sh)/2,sw,sh,0,0,420,320);return c.toDataURL('image/jpeg',.80);
  }
}
