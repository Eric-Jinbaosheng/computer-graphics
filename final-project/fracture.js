// Work on a periodic strip. Cutting a tile against the nearest-point
// half-planes gives a convex Voronoi cell, including cells across u = 0.
const Fracture = (() => {
  const TAU = Math.PI*2, W = 5.7, H = HEIGHT;
  const V = THREE.Vector3;
  function clip(poly,a,b,c) {
    const result=[];
    if (!poly.length) return result;
    let p=poly[poly.length-1], prev=a*p[0]+b*p[1]-c;
    for (const q of poly) {
      const next=a*q[0]+b*q[1]-c;
      if ((prev>0)!==(next>0)) {
        const t=prev/(prev-next);
        result.push([p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])]);
      }
      if (next<=0) result.push(q);
      p=q;prev=next;
    }
    return result;
  }
  function cells(x,y,rand) {
    const sites=[];
    const near=(x,y)=>sites.some(([u,v])=>{
      const d=Math.abs(u-x);
      return Math.hypot(Math.min(d,W-d),y-v)<.44;
    });
    // Small pieces around the impact, broad pieces on the far side.
    for(let j=0;j<7;j++){
      const a=TAU*(j+rand()*.4)/7, r=.15+.13*rand();
      sites.push([(x+Math.cos(a)*r+W)%W,Math.max(.025,Math.min(H-.025,y+r*Math.sin(a)))]);
    }
    for(let j=0;j<500&&sites.length<24;j++){
      const u=W*rand(),v=.06+(H-.12)*rand();
      if(!near(u,v))sites.push([u,v]);
    }
    return sites.map(([u,v])=>{
      let poly=[[u-W/2,0],[u+W/2,0],[u+W/2,H],[u-W/2,H]];
      for(const [s,t] of sites)for(const period of [-W,0,W]){
        const a=s+period-u,b=t-v;
        if(Math.abs(a)+Math.abs(b)<1e-7)continue;
        poly=clip(poly,a,b,(a*(s+period+u)+b*(t+v))/2);
      }
      return poly;
    });
  }
  // All neighbouring cells use the same smooth, periodic distortion.
  // This leaves a clean joint while giving the fracture an irregular edge.
  function lathe(points) {
    const segs=Spline.segments(points);
    return function sample(x,y,offset=0) {
      const a=TAU*x/W;
      const u=x/W+(.016*Math.sin(13*a+22*y)+.008*Math.sin(42*a-29*y)+.004*Math.sin(72*a+101*y))/W;
      const b=(u-.5)*TAU;
      const v=y+Math.sin(Math.PI*y/H)*(.013*Math.cos(16*a+17*y)+.005*Math.sin(45*a-41*y)+.003*Math.sin(85*a+59*y));
      const t=Math.min(segs.length,Math.max(0,v/H*segs.length));
      const k=Math.min(segs.length-1,Math.floor(t)), control=segs[k];
      const [r,h]=Spline.evaluate(control,t-k);
      const [dr,dh]=Spline.evaluate(control,t-k,Spline.derivative);
      const normal=new V(dh*Math.sin(b),-dr,dh*Math.cos(b)).normalize();
      const p=new V((r+offset)*Math.sin(b),h-H*.5,(r+offset)*Math.cos(b));
      return {p,normal,uv:[u,v/H]};
    };
  }
  function buffers() {
    const positions=[],normals=[],uvs=[],indices=[];
    return {
      add(p,n,uv) {
        positions.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);uvs.push(...uv);
        return positions.length/3-1;
      },
      fan(start,n,reverse=false) {
        for(let j=1;j<n-1;j++) {
          if(reverse)indices.push(start,start+j+1,start+j);
          else indices.push(start,start+j,start+j+1);
        }
      },
      geometry() {
        const g=new THREE.BufferGeometry();
        g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
        g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
        g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.setIndex(indices);
        return g;
      }
    };
  }
  // Subdivide in the profile domain before revolving the clipped polygons.
  // Adjacent pieces share the same grid and therefore the same curved edges.
  function cut(poly,sample,materials,gold,whole) {
    const face=buffers(),lining=buffers(),rim=buffers();
    const cols=116,rows=68,dx=W/cols,dy=H/rows;
    const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]);
    const left=Math.floor(Math.min(...xs)/dx),right=Math.ceil(Math.max(...xs)/dx);
    const bottom=Math.floor(Math.min(...ys)/dy),top=Math.ceil(Math.max(...ys)/dy);
    const cache=new Map();
    function pair(x,y){
      const key=Math.round((x+W)*1e6)*1e7+Math.round(y*1e6);
      if(!cache.has(key)){
        const outer=sample(x,y);
        const inner=outer.p.clone();
        const s=1-.048/Math.hypot(inner.x,inner.z);
        inner.x*=s;inner.z*=s;
        cache.set(key,{...outer,inner});
      }
      return cache.get(key);
    }
    for(let i=left;i<right;i++){
      const col=clip(clip(poly,-1,0,-i*dx),1,0,(i+1)*dx);
      for(let j=bottom;j<top;j++){
        const grid=clip(clip(col,0,-1,-j*dy),0,1,(j+1)*dy);
        if(grid.length<3)continue;
        let first;
        for(const [x,y] of grid){
          const {p,inner,normal,uv}=pair(x,y);
          const id=face.add(p,normal,uv);
          if(first===undefined)first=id;
          lining.add(inner,normal.clone().negate(),uv);
        }
        face.fan(first,grid.length);lining.fan(first,grid.length,true);
      }
    }
    for(let i=0;i<poly.length;i++){
      const a=poly[i], b=poly[(i+1)%poly.length], vx=b[0]-a[0],vy=b[1]-a[1];
      if(Math.hypot(vx,vy)<1e-7)continue;
      const lip=Math.abs(vy)<1e-7&&(a[1]<1e-7||a[1]>H-1e-7);
      if (whole&&!lip)continue;
      // Split the side walls at all grid crossings. Each matching seam is gilded once.
      const stops=[0,1];
      for(let j=left;j<=right;j++)if(Math.abs(vx)>1e-8){
        const t=(j*dx-a[0])/vx;
        if(t>0&&t<1)stops.push(t);
      }
      for(let j=bottom;j<=top;j++)if(Math.abs(vy)>1e-8){
        const t=(j*dy-a[1])/vy;
        if(t>0&&t<1)stops.push(t);
      }
      stops.sort((p,q)=>p-q);
      let prev;
      for(const t of stops){
        const v=pair(a[0]+t*vx,a[1]+t*vy);
        if(prev&&prev.p.distanceToSquared(v.p)>1e-11) {
          const n=prev.inner.clone().sub(prev.p).cross(v.p.clone().sub(prev.p)).normalize();
          const side=lip?rim:lining;
          const k=side.add(prev.p,n,prev.uv);
          side.add(prev.inner,n,prev.uv);side.add(v.inner,n,v.uv);side.add(v.p,n,v.uv);
          side.fan(k,4);
          if(!lip&&(vy>1e-7||(Math.abs(vy)<=1e-7&&vx>0))) {
            gold.push([prev,v]);
          }
        }
        prev=v;
      }
    }
    const part=new THREE.Group();
    for(const [mesh,material] of [[face,materials.glaze],[lining,materials.inner],[rim,materials.rim]]){
      const geo=mesh.geometry();
      if(!geo.index.count){geo.dispose();continue;}
      part.add(new THREE.Mesh(geo,material));
    }
    return part;
  }

  // Raised joints with an irregular bead width. Each vertex carries its distance
  // from the tap, used to advance the molten-gold wave over the assembled form.
  function goldNetwork(segments,origin,mat) {
    const seams=buffers(),up=new V(0,1,0);
    for(const [a,b] of segments){
      const tangent=b.p.clone().sub(a.p).normalize();
      const row=(v,t)=>{
        const normal=v.normal,side=normal.clone().cross(tangent).normalize();
        const w=.0105*(1+.26*Math.sin(v.p.y*39+v.p.x*27)+.13*Math.cos(v.p.z*75));
        const p=v.p.clone().addScaledVector(tangent,t*.0035).addScaledVector(normal,.0025);
        const start=p.distanceTo(origin);
        const result=[];
        for(let j=0;j<=5;j++){
          const angle=j*Math.PI/5;
          const local=side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(normal,Math.sin(angle));
          result.push([p.clone().addScaledVector(local,w),local,[start,up.dot(p)]]);
        }
        return result;
      };
      const v1=row(a,-1),v2=row(b,1);
      for(let j=0;j<5;j++){
        const k=seams.add(...v1[j]);seams.add(...v2[j]);seams.add(...v2[j+1]);seams.add(...v1[j+1]);seams.fan(k,4);
      }
    }
    return new THREE.Mesh(seams.geometry(),mat);
  }
  function whole(points,mats) {
    return cut([[0,0],[W,0],[W,H],[0,H]],lathe(points),mats,[],true);
  }
  function shatter(points,uv,mats,rand) {
    const sample=lathe(points),gold=[];
    const x=((uv.x%1+1)%1)*W,y=uv.y*H;
    const parts=cells(x,y,rand).map(poly=>cut(poly,sample,mats,gold,false));
    return {parts,gold:goldNetwork(gold,sample(x,y).p,mats.gold)};
  }
  return {whole,shatter};
})();
