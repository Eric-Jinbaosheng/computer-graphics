// Paint the landscape directly in cylindrical coordinates, using repeatable
// brush marks so the same view survives fracturing and reassembly.
function randomSeed(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function makePaperGrain() {
  const paper = document.createElement('canvas');
  paper.width = paper.height = 180;
  const brush = paper.getContext('2d');
  const image = brush.createImageData(180, 180);
  for (let i = 0; i < image.data.length; i += 4) {
    const gray = Math.random()*255;
    image.data.set([gray, gray, gray, 255], i);
  }
  brush.putImageData(image, 0, 0);
  document.body.style.setProperty('--grain', 'url(' + paper.toDataURL() + ')');
}

function landscape(name) {
  const rand = randomSeed({'Meiping':314, 'Moon jar':317, 'Gourd':65}[name]);
  const palettes = {
    'Meiping':['#fcf6e4','#5f92bc','#295792','#12366e','#081e4c','#d38832'],
    'Moon jar':['#e1f1df','#78a899','#35837e','#10575e','#063641','#df8631'],
    'Gourd':['#fff1da','#d09877','#a15236','#833731','#451d27','#d7913f']
  };
  const [ivory, mist, sky, blue, ink, gold] = palettes[name];
  const art=document.createElement('canvas');
  art.width=3072; art.height=1536;
  const c=art.getContext('2d');
  c.scale(1.5,1.5);
  c.fillStyle=ivory; c.fillRect(0,0,2048,1024);
  const brush=(color,width,opacity=1)=>{
    c.globalAlpha=opacity; c.lineWidth=width; c.strokeStyle=color;
    c.lineCap='round'; c.lineJoin='round'; c.beginPath();
  };
  function path(points,color,width,opacity=1) {
    brush(color,width,opacity);
    for(const [x,y] of points)c.lineTo(x,y);
    c.stroke();
  }
  function band(y,h,color,opacity=1) {
    c.globalAlpha=opacity; c.fillStyle=color; c.fillRect(0,y,2048,h);
  }
  function pine(x,y,size,color,opacity=1) {
    const tilt=(rand()-.5)*.23;
    c.save();c.translate(x,y);c.scale(size,size);c.rotate(tilt);
    path([[0,0],[.025,-.48],[-.012,-1]],color,.027,opacity);
    for(let j=0;j<14;j++){
      const t=j/14, sign=j%2?1:-1, b=(1-t)*(.11+rand()*.18)*sign;
      const row=-.18-.76*t, tip=row-.04+rand()*.056;
      path([[0,row],[b*.55,row-.043],[b,tip]],color,.019,opacity);
      for(let k=0;k<7;k++) {
        const u=rand();
        const px=b*(.44+u*.6), py=tip-.024*rand();
        path([[px-.044,py],[px,py-.018-rand()*.04],[px+.037,py]],color,.019,opacity*.87);
      }
    }
    c.restore();
  }
  function mountain(base,depth,peak,width,shade,opacity,seed,forest) {
    const height=x=>{
      const d=Math.min(Math.abs(x-peak),2048-Math.abs(x-peak));
      let ridges=.74+.13*Math.cos(x*.057+seed)+.07*Math.cos(x*.103)+.028*Math.sin(x*.28-seed)+.015*Math.sin(x*.73);
      ridges+=.075*Math.sin(x*.021+seed)+.052*Math.sin(x*.036+seed);
      return base-depth*Math.exp(-((d/width)**2))*ridges;
    };
    const grad=c.createLinearGradient(0,base-depth,0,base);
    grad.addColorStop(0,shade);grad.addColorStop(.51,shade);grad.addColorStop(1,ivory);
    c.fillStyle=grad;c.globalAlpha=opacity;c.beginPath();c.moveTo(0,base);
    for(let x=0;x<=2048;x++)c.lineTo(x,height(x));
    c.lineTo(2048,base);c.closePath();c.fill();
    for(let k=0;k<360;k++){
      const x=peak+(rand()-.5)*width*2.6,y=height(x);
      const len=(base-y)*rand()*.6, slant=(x-peak)/width*.32;
      path([[x,y],[x+slant*len*.5+rand()*4,y+.44*len],[x+slant*len+rand()*6,y+len]],shade,.4+rand()*2,opacity*rand()*.44);
    }
    if(forest) for(let k=0;k<105;k++){
      const x=peak+(rand()-.5)*width*2, y=height(x);
      if(y<base-15)pine(x,y+4,5+rand()*27,shade,opacity*(.5+.5*rand()));
    }
    return height;
  }
  function pavilion(x,y,size) {
    c.save();c.translate(x,y);c.scale(size,size);
    for(let j=0;j<4;j++){
      const w=23-j*3, top=-j*16;
      c.globalAlpha=.96;c.fillStyle=ink;c.fillRect(-w*.54,top-12,w*1.08,13);
      c.fillStyle=ivory;
      for(let k=-1;k<=1;k++)c.fillRect(k*5-1.1,top-8,2.2,5);
      c.fillStyle=ink;c.beginPath();c.moveTo(-w-3,top-16);
      c.quadraticCurveTo(-w*.7,top-7,0,top-24);c.quadraticCurveTo(w*.65,top-8,w+3,top-16);
      c.lineTo(w*.72,top-10);c.lineTo(-w*.72,top-10);c.closePath();c.fill();
    }
    path([[0,-66],[0,-84]],ink,2);
    c.restore();
  }
  // A copper sun is softened at the waterline by fine, horizontal washes.
  const sunX=1093, sunY=347;
  c.globalAlpha=.98;c.fillStyle=gold;c.beginPath();c.ellipse(sunX,sunY,52,92,0,0,Math.PI*2);c.fill();
  for(let k=0;k<42;k++){
    const y=sunY+rand()*94;
    path([[sunX-65+rand()*50,y],[sunX+35+rand()*36,y]],ivory,.5+rand()*2,.2+rand()*.4);
  }
  mountain(574,270,1220,166,mist,.55,1,false);
  mountain(576,334,938,137,mist,.6,3,false);
  mountain(616,289,877,156,sky,.64,7,false);
  mountain(649,279,1194,141,blue,.84,2,true);
  mountain(684,214,813,156,blue,.96,8,true);
  mountain(615,308,320,240,sky,.8,6,true);
  mountain(680,370,1650,200,blue,.78,3,true);
  for(let i=0;i<580;i++) {
    const x=rand()*2048,y=590+rand()*248;
    path([[x,y],[x+2+rand()*96,y]],i%3?sky:mist,.6+rand()*2,rand()*.42);
  }
  const bank=mountain(804,240,921,85,ink,.96,6,true);
  pavilion(961,bank(961)+14,1.1);
  pine(924,bank(924)+28,132,ink);
  pine(899,bank(899)+15,82,blue);
  pine(1003,bank(1003)+9,50,ink);
  const right=mountain(882,300,1205,113,ink,.93,9,true);
  for(const x of [1144,1161,1170,1187])pine(x,right(x)+20,88+rand()*110,ink);
  for(let j=0;j<7;j++){
    const x=1015+rand()*56,y=284+rand()*100,w=4+rand()*7;
    brush(ink,1.3+rand(),.93);c.moveTo(x-w,y-6);
    c.quadraticCurveTo(x-3,y-7,x,y);c.quadraticCurveTo(x+2,y-8,x+w,y-10);c.stroke();
  }
  // A skiff and a single figure on the lake.
  path([[1037,716],[1043,723],[1072,723],[1079,715]],ink,3);
  path([[1052,722],[1052,703],[1059,707]],ink,3);
  path([[1047,701],[1053,696],[1059,701],[1047,701]],ink,2);
  path([[1056,705],[1074,733]],blue,1.6);
  for(let i=0;i<9;i++)path([[1035+rand()*15,728+4*i],[1067+rand()*10,728+4*i]],blue,1.4,rand()*.45);
  // The underglaze borders are made of overlapping scallops.
  function trim(y) {
    band(y-10,3,ink);band(y-4,1.5,blue);band(y+4,27,blue);band(y+24,3,ink);
    band(y+31,2,ink);band(y+38,4,gold);
    for(let x=0;x<2048;x+=32){
      for(const r of [6,11,15]){brush(ivory,1.5,.87);c.arc(x,y+21,r,Math.PI,2*Math.PI);c.stroke();}
      brush(ivory,1.7,.77);c.arc(x+16,y+23,8,Math.PI,2*Math.PI);c.stroke();
    }
  }
  trim(90);trim(900);
  for(const [y,h,col] of [[0,7,gold],[11,12,ink],[30,3,blue],[56,2,sky],[172,4,blue],[178,1,sky],[856,3,blue],[868,2,gold],[973,12,ink],[994,5,gold],[1004,2,blue]])band(y,h,col);
  c.globalAlpha=1;
  const texture=new THREE.CanvasTexture(art);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.wrapS=THREE.RepeatWrapping;
  texture.anisotropy=4;
  return texture;
}

function studioTexture(data) {
  const canvas=document.createElement('canvas');
  canvas.width=256;canvas.height=160;
  const c=canvas.getContext('2d');
  const pixels=c.createImageData(256,160);
  const opacity=atob(data.pigment);
  const turn=Math.round((data.angle/(2*Math.PI)+.5)*256);
  for(let i=0;i<256*160;i++){
    const u=((i%256-turn)%256+256)%256;
    const v=159-Math.floor(i/256);
    const p=Math.min(1,opacity.charCodeAt(v*256+u)/184);
    const a=p*p*(3-2*p);
    pixels.data.set([244-231*a,239-192*a,217-118*a,255],i*4);
  }
  c.putImageData(pixels,0,0);
  const tex=new THREE.CanvasTexture(canvas);
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.wrapS=THREE.RepeatWrapping;
  return tex;
}
