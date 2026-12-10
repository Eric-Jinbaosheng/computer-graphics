// Cobalt thickness is stored in vessel UV space. Row zero is the foot.
// Each fixed step transfers pigment to the row below and preserves its total mass.
class GlazeField {
  constructor(width=256,height=160) {
    this.w=width; this.h=height;
    this.mass=new Float32Array(width*height); this.painted=0;
    this.pixels=new Uint8Array(width*height*4);
    this.texture=new THREE.DataTexture(this.pixels,width,height,THREE.RGBAFormat,THREE.UnsignedByteType);
    this.texture.wrapS=THREE.RepeatWrapping;
    this.texture.magFilter=THREE.LinearFilter; this.texture.minFilter=THREE.LinearFilter;
    this.channels=Array.from({length:width},(_,x)=>{
      const a=x/width*Math.PI*2;
      return .78+.32*Math.sin(7*a+.8*Math.sin(3*a))+.2*Math.sin(17*a)+.12*Math.sin(31*a);
    });
    this.dirty=true;
  }
  deposit(u,v,size,amount) {
    const rx=3+1.8*size, ry=2.5+1.4*size, cx=u*this.w-.5, cy=v*this.h-.5;
    for(let y=Math.max(1,Math.floor(cy-ry));y<=Math.min(this.h-2,Math.ceil(cy+ry));y++){
      for(let k=Math.floor(cx-rx);k<=Math.ceil(cx+rx);k++){
        const d=((k-cx)/rx)**2+((y-cy)/ry)**2;
        if(d>=1)continue;
        const i=y*this.w+(k%this.w+this.w)%this.w;
        const add=Math.min(4-this.mass[i],amount*(1-d)**2);
        if(add>0){this.mass[i]+=add;this.painted+=add;}
      }
    }
    this.dirty=true;
  }
  step(dt,time) {
    const activation=Math.min(1,.22+time*.38);
    for(let y=1;y<this.h;y++){
      const row=y*this.w;
      for(let x=0;x<this.w;x++){
        const i=row+x, m=this.mass[i], mobile=Math.max(0,m-.045);
        if(mobile<=0)continue;
        const speed=(.4+14*Math.min(2,mobile))*this.channels[x]*activation;
        const flux=mobile*Math.min(.85,speed*dt);
        this.mass[i]-=flux;this.mass[i-this.w]+=flux;
      }
    }
    this.dirty=true;
  }
  restore(values){this.mass.set(values);this.painted=this.mass.reduce((s,v)=>s+v,0);this.dirty=true;}
  clear(){this.mass.fill(0);this.painted=0;this.dirty=true;}
  upload(){
    if(!this.dirty)return;
    for(let i=0;i<this.mass.length;i++)this.pixels[4*i]=Math.round(255*(1-Math.exp(-2.1*this.mass[i])));
    this.texture.needsUpdate=true;this.dirty=false;
  }
}
