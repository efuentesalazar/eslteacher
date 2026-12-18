import * as THREE from 'three';

export function skyline(b) {
  const rnd=randomSequence(83);
  const facade=document.createElement('canvas');
  facade.width=512; facade.height=1024;
  const g=facade.getContext('2d');
  g.fillStyle='#243344'; g.fillRect(0,0,512,1024);
  for(let y=0;y<1024;y+=32) {
    g.fillStyle='#101a27'; g.fillRect(0,y,512,23);
    for(let x=0;x<512;x+=16) {
      g.fillStyle=rnd()<.18 ? (rnd()<.45?'#ffc188':'#a2ceeb') : '#293948';
      g.fillRect(x+2,y+4,12,14);
    }
  }
  const tex=new THREE.CanvasTexture(facade); tex.colorSpace=THREE.SRGBColorSpace;
  const glass=new THREE.MeshPhongMaterial({map:tex,emissiveMap:tex,emissive:0x989898,shininess:60});
  const steel=new THREE.MeshPhongMaterial({color:0x617081,shininess:30});
  const windows=new THREE.InstancedMesh(new THREE.CylinderGeometry(.79,1,1,32),glass,60);
  const roofs=new THREE.InstancedMesh(new THREE.SphereGeometry(1,20,10),steel,60);
  const m=new THREE.Matrix4();
  for(let i=0;i<60;i++) {
    const a=i*Math.PI/30,r=162+rnd()*28,h=30+rnd()*39,w=5+rnd()*5;
    const x=Math.cos(a)*r,z=Math.sin(a)*r;
    windows.setMatrixAt(i,m.makeScale(w,h+25,w).setPosition(x,(h-25)/2,z));
    roofs.setMatrixAt(i,m.makeScale(w*.8,1+rnd()*6,w*.8).setPosition(x,h,z));
  }
  windows.userData.ownedTexture=tex;
  for(const mesh of [windows,roofs]) {
    mesh.userData.disposeMaterials=[mesh.material]; b.add(mesh);
  }
}

export function gasGiant(b) {
  const c=document.createElement('canvas'); c.width=1024;c.height=512;
  const g=c.getContext('2d'), img=g.createImageData(1024,512);
  for(let y=0;y<512;y++) for(let x=0;x<1024;x++) {
    const u=x/1024, v=y+14*noise(8*u,y/42,8)+4*noise(32*u,y/19,32);
    const t=.54*noise(0,v/17)+.3*noise(u*8,v/4,8)+.16*noise(u*32,v,32);
    img.data.set([121+133*t,49+155*t,32+148*t,255],4*(1024*y+x));
  }
  g.putImageData(img,0,0);
  const map=new THREE.CanvasTexture(c); map.colorSpace=THREE.SRGBColorSpace;
  const planet=new THREE.Mesh(new THREE.SphereGeometry(120,72,48),new THREE.MeshLambertMaterial({map,fog:false}));
  planet.position.set(-120,60,-420); planet.rotation.z=.28; planet.userData.ownedTexture=map;
  const rings=new THREE.Group(); rings.position.copy(planet.position); rings.rotation.z=.28; rings.rotation.x=1.36;
  for(const [r,w,opacity] of [[148,12,.2],[161,22,.64],[186,2,.54],[190,9,.35],[201,1,.5]]) {
    const ring=new THREE.Mesh(new THREE.RingGeometry(r,r+w,128),new THREE.MeshBasicMaterial({
      color:0xffd6ac,side:THREE.DoubleSide,transparent:true,opacity,depthWrite:false,fog:false
    }));
    rings.add(ring);
  }
  rings.userData.disposeMaterials=rings.children.map(o=>o.material);
  planet.userData.disposeMaterials=[planet.material]; b.add(planet); b.add(rings);
}

// La vegetación de cada mitad de la selva comparte una malla.
export function forest(b, trees) {
  const rnd=randomSequence(173), pos=[], idx=[], colors=[], col=new THREE.Color();
  function vertex(x,y,z,hex,k) {
    pos.push(x,y,z);
    col.setHex(hex).multiplyScalar(k); colors.push(col.r,col.g,col.b);
  }
  function branch(x,y,z,dx,dy,dz,r1,r2) {
    const start=pos.length/3;
    for(let j=0;j<=3;j++) for(let i=0;i<10;i++) {
      const a=i*Math.PI/5,t=j/3,r=(r1+(r2-r1)*t)*(.88+rnd()*.2);
      vertex(x+dx*t+Math.cos(a)*r,y+dy*t,z+dz*t+Math.sin(a)*r,0x705239,.47+rnd()*.58);
      const p=start+j*10+i,q=start+j*10+(i+1)%10;
      if(j<3) idx.push(p,p+10,q,q,p+10,q+10);
    }
  }
  for(const [x,z] of trees) {
    branch(x,-.15,z,.09,7.25,-.05,.85,.48);
    for(let i=0;i<9;i++) {
      const angle=i*2.4, dx=Math.cos(angle), dz=Math.sin(angle);
      const reach=1+rnd()*2, height=7.3+rnd()*2.3;
      branch(x,4.8,z,dx*reach,height-4.8,dz*reach,.33,.1);
      branch(x+dx*1.45,0,z,-dx*1.45,1.65,-dz*1.45,.22,.44);
      for(let leaf=0;leaf<46;leaf++) {
        const a=rnd()*Math.PI*2, u=Math.cos(a), v=Math.sin(a), d=rnd()*1.8;
        const cx=x+dx*reach+u*d, cz=z+dz*reach+v*d, cy=height+rnd()*1.6-d*.55;
        const w=.23+rnd()*.4, l=.77+rnd()*.9, p=pos.length/3;
        const hue=rnd()<.48 ? 0x45732c : 0x719537, k=.52+rnd()*.65;
        vertex(cx,cy,cz,hue,k*.52);
        vertex(cx+u*l*.5-v*w,cy+.2,cz+v*l*.5+u*w,hue,k);
        vertex(cx+u*l,cy-.55,cz+v*l,hue,k*.84);
        vertex(cx+u*l*.5+v*w,cy+.2,cz+v*l*.5-u*w,hue,k*1.2);
        idx.push(p,p+1,p+2,p,p+2,p+3);
      }
    }
  }
  const mesh=terrain(b,pos,idx,colors);
  mesh.castShadow=mesh.receiveShadow=true;
}

function randomSequence(seed) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647;
}

// Ruido continuo y periódico para que no se vean juntas en el suelo ni en el cielo.
const random = randomSequence(437);
const field = Float32Array.from({length: 65536}, random);
function noise(x, y, period = 256) {
  const i = Math.floor(x), j = Math.floor(y);
  let u = x-i, v = y-j;
  u *= u*(3-2*u); v *= v*(3-2*v);
  const sample = (a,b) => field[(a & (period-1)) + ((b & 255)<<8)];
  return (1-v)*((1-u)*sample(i,j)+u*sample(i+1,j)) + v*((1-u)*sample(i,j+1)+u*sample(i+1,j+1));
}

export function weather(g, id) {
  if (id === 'docks' || id === 'nucleo') return;
  const day = id === 'jungle' || id === 'frozen';
  const tint = day ? [255,252,241] : id === 'neon' ? [135,94,162] : [248,172,131];
  const layer = document.createElement('canvas');
  layer.width = 1024; layer.height = 256;
  const ctx = layer.getContext('2d'), img = ctx.createImageData(1024,256);
  for (let y=0;y<256;y++) for (let x=0;x<1024;x++) {
    const u=x/1024, v=1280/(300-y);
    let n=0;
    for(let f=8;f<=256;f*=2) n+=noise(u*f,v*f/8,f)*4/f;
    const a=Math.min(1,Math.max(0,(n-.41)*4))*Math.min(1,y/80,(256-y)/22);
    const k=4*(y*1024+x);
    for(let i=0;i<3;i++) img.data[k+i]=tint[i]*(1.22-.54*n);
    img.data[k+3]=a*(day?205:110);
  }
  ctx.putImageData(img,0,0); g.drawImage(layer,0,0);
}

export function groundTexture(id, stone=false) {
  const ice=id==='frozen';
  const colors=stone ? (ice ? [73,86,103,182,199,208] : [50,58,47,164,151,117])
    : ice ? [157,181,204,250,251,249] : [85,65,41,94,127,58];
  const c=document.createElement('canvas'); c.width=c.height=512;
  const ctx=c.getContext('2d'), img=ctx.createImageData(512,512), rnd=randomSequence(49);
  for(let j=0;j<512;j++) for(let i=0;i<512;i++) {
    const u=i/512, v=j/512;
    const warp=noise(u*4,v*4,4);
    let t=0;
    for(let f=4;f<=128;f*=2) t+=noise(u*f,(v+warp*.14)*f,f)*Math.pow(4/f,.65)*.41;
    const grain=(rnd()-.5)*(ice?14:49);
    const seam=stone ? Math.pow(Math.abs(Math.cos((v+warp*.09+t*.045)*Math.PI*7)),70)*46 : 0;
    for(let a=0;a<3;a++) img.data[4*(j*512+i)+a]=colors[a]+(colors[a+3]-colors[a])*t+grain-seam;
    img.data[4*(j*512+i)+3]=255;
  }
  ctx.putImageData(img,0,0);
  const tex=new THREE.CanvasTexture(c);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping; tex.colorSpace=THREE.SRGBColorSpace; tex.anisotropy=4;
  return tex;
}

function terrain(b, pos, indices, colors) {
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices); geo.computeVertexNormals();
  const mat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const mesh=new THREE.Mesh(geo,mat);
  mesh.userData.disposeMaterials=[mat]; b.add(mesh);
  return mesh;
}

// La base sigue la pared de colisión. Las crestas se extienden hacia el exterior.
export function escarpment(b,w,d,height) {
  const pos=[],idx=[],colors=[], color=new THREE.Color();
  const snow=b.def.id==='frozen', n=180, rows=18;
  for(let side=0;side<4;side++) {
    const sign=side<2?1:-1;
    for(let j=0;j<=rows;j++) for(let i=0;i<=n;i++) {
      const t=j/rows, s=2*i/n-1, x=side%2?sign*w:sign*w*s, z=side%2?-sign*d*s:sign*d;
      const u=(x+z)/9, v=t*4;
      const grit=noise(u*4,v*5), fold=noise(u,v);
      const peak=noise(u*.48,7)*15+noise(u*2,9)*4;
      const extension=(.1+fold*.54+grit*.19+t**5*(4+peak*.6))*(1-s*s)**.25;
      const y=-4+t*(height+4)+t**4*peak;
      const p=pos.length/3;
      pos.push(x+(side%2?sign*extension:0),y,z+(side%2?0:sign*extension));
      color.setHex(snow?0x798c9c:0x786c56);
      color.lerp(new THREE.Color(snow?0xf1f7ff:0x426333),THREE.MathUtils.smoothstep(t+fold*.38+grit*.13,snow ? .92 : .64,1.21));
      color.multiplyScalar(.38+.45*grit+.56*fold);
      colors.push(color.r,color.g,color.b);
      if(i<n && j<rows) idx.push(p,p+n+1,p+1,p+1,p+n+1,p+n+2);
    }
  }
  terrain(b,pos,idx,colors).receiveShadow=true;
}

export function river(b,z,width) {
  const geo=new THREE.PlaneGeometry(201,width,320,16);
  geo.rotateX(-Math.PI/2);
  const p=geo.attributes.position;
  for(let i=0;i<p.count;i++) p.setY(i,.115*noise(p.getX(i)*.5,p.getZ(i)*2));
  geo.computeVertexNormals();
  const mat=new THREE.MeshPhongMaterial({color:0x315950,specular:0xa3ccbc,shininess:54});
  const water=new THREE.Mesh(geo,mat);
  water.position.set(0,-.85,z); water.receiveShadow=true;
  water.userData.disposeMaterials=[mat]; b.add(water);
  b.updaters.push(time=>{water.position.x=.4*Math.sin(time*.9);});
}

// Dos cordilleras concéntricas, fuera del área de juego y del vuelo del menú.
export function ridges(b) {
  const id=b.def.id;
  const palette={
    frozen:[0x526479,0xeff7ff,130], jungle:[0x254737,0x78934a,91],
    fortaleza:[0x372e40,0xb48275,92], refineria:[0x2b2224,0x824431,105],
    torres:[0x604561,0xebaf91,70], nucleo:[0x455572,0xb3afaf,116]
  }[id];
  if(!palette) return;
  const [base,top,h]=palette, dark=new THREE.Color(base), light=new THREE.Color(top);
  const color=new THREE.Color(), pos=[], idx=[], colors=[];
  const n=384, rows=36;
  for(let j=0;j<=rows;j++) for(let i=0;i<n;i++) {
    const angle=2*Math.PI*i/n, x=Math.cos(angle), z=Math.sin(angle);
    const r=195+j*5.6, u=r*x/46+50, v=r*z/46+80;
    const ridge=1-Math.abs(2*noise(u,v)-1);
    const detail=noise(u*4,v*4)*.21+noise(u*12,v*12)*.09;
    const envelope=Math.max(0,Math.sin(Math.PI*j/rows))**.65;
    const y=-27+envelope*h*(.35+ridge*.42+detail+noise(u*.5,v*.5)*.48);
    pos.push(x*r,y,z*r);
    const mix=id==='frozen' ? THREE.MathUtils.smoothstep(y/h+detail,.56,.72) : detail+ridge*.32;
    color.copy(dark).lerp(light,mix).multiplyScalar(.69+detail*1.7);
    colors.push(color.r,color.g,color.b);
    if(j<rows) {
      const a=j*n+i, c=j*n+(i+1)%n;
      idx.push(a,c,a+n,c,c+n,a+n);
    }
  }
  terrain(b,pos,idx,colors);
}

// Roca erosionada bajo cada plataforma flotante.
export function cliff(b,x,y,z,h,depth) {
  const pos=[],colors=[],idx=[], n=48;
  const color=new THREE.Color();
  for(let j=0;j<=9;j++) for(let i=0;i<n;i++) {
    const a=i*2*Math.PI/n, u=Math.cos(a), v=Math.sin(a);
    const t=j/9, grit=noise(x+u*5+t*2,z+v*5);
    const r=h*(.95-.86*t**1.5)*(.83+.18*grit)/Math.max(Math.abs(u),Math.abs(v));
    pos.push(x+u*r,y-.9-t*depth*(.74+grit*.38),z+v*r);
    color.setHex(0x86675e).multiplyScalar((1-.78*t)*(.6+grit));
    colors.push(color.r,color.g,color.b);
    const p=j*n+i,q=j*n+(i+1)%n;
    if(j<9) idx.push(p,p+n,q,q,p+n,q+n);
    else if(i>0 && i<n-1) idx.push(j*n,p,q);
  }
  terrain(b,pos,idx,colors);
}
