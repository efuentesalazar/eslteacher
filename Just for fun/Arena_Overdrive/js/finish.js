import * as T from 'three';

// Acabado compartido en coordenadas métricas. Un canal para rugosidad y otro para relieve.
function finish() {
  const canvas = document.createElement('canvas');
  const n = canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d'), data = ctx.createImageData(n,n);
  let seed = 178;
  const random = () => (seed = Math.imul(seed,1664525)+1013904223 >>> 0)/4294967296;
  for(let y=0;y<n;y++) {
    const grain = random()*19;
    for(let x=0;x<n;x++) {
      const i=(y*n+x)*4;
      const v=175+grain+random()*55;
      data.data.set([v,v,v,255],i);
    }
  }
  ctx.putImageData(data,0,0);
  for(let i=0;i<940;i++) {
    const x=random()*n,y=random()*n;
    ctx.strokeStyle=i%3?'#24232366':'#ffffffbf';
    ctx.lineWidth=.4+random()*1.2;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+random()**4*62,y+random()*15-7);ctx.stroke();
  }
  for(const y of [4,320]) {
    ctx.fillStyle='#303338';ctx.fillRect(0,y,n,3);
    ctx.fillStyle='#fafafa';ctx.fillRect(0,y+3,n,2);
    for(const x of [21,491]) {
      ctx.fillStyle='#373737';ctx.beginPath();ctx.arc(x,y+19,7,0,7);ctx.fill();
      ctx.fillStyle='#bcbcbc';ctx.fillRect(x-4,y+18,8,2);
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping; map.anisotropy=4;
  const relief=map.clone();relief.colorSpace=T.NoColorSpace;
  return {map,roughnessMap:relief,bumpMap:relief,bumpScale:.00065,metalness:.52,roughness:.56};
}
const surface=finish();
export const shell=new T.MeshStandardMaterial({...surface,vertexColors:true});
export const graphite=new T.MeshStandardMaterial({...surface,color:0x526173});
export const armor=new T.MeshStandardMaterial({map:surface.map,vertexColors:true,roughness:.48,metalness:.22});
export const light=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});

// Los GLB originales usan una paleta. Convertirla a colores de vértice libera las UV para el metal.
export function coatWeapon(root,id) {
  const paint = [0,0xf1722c,0xadcc45,0x46cadd,0xe46321,0xc34a93,0xe6b345,0x83be3e,0xd93046,0xff8525,0xe14f27][id];
  root.traverse(m=>{
    if(!m.isMesh) return;
    if(id===9 && m.material.color.getHex()===0x7fe9ff) return;
    const geo=m.geometry, {position:p,normal:n,uv}=geo.attributes;
    const colors=[],color=new T.Color();
    for(let i=0;i<p.count;i++) {
      const slot=Math.floor(uv.getX(i)*8);
      const tone=id===9 ? (m.material.color.getHex()===0x6c78c8 ? paint : 0x556273)
        : uv.getY(i)<.72 ? paint : [0x293440,0x39434d,0x5b6976,0x343842,0xd6d8d5,0xf5f1de,paint,0x8f7660][slot];
      color.setHex(tone);colors.push(color.r,color.g,color.b);
      const nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i)),nz=Math.abs(n.getZ(i));
      const u=nx>ny && nx>nz?p.getZ(i):p.getX(i),v=ny>nx && ny>nz?p.getZ(i):p.getY(i);
      uv.setXY(i,u*3.2+.32,v*3.2+.18);
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));m.material=shell;
  });
}

// Bandas de luz reflejadas en las piezas metálicas de primera persona.
export function studio() {
  const c=document.createElement('canvas');c.width=512;c.height=256;
  const g=c.getContext('2d');
  g.fillStyle='#293545';g.fillRect(0,0,512,256);
  g.fillStyle='#dcecff';g.fillRect(0,40,512,38);
  g.fillStyle='#ffca97';g.fillRect(60,82,60,80);
  g.fillStyle='#76c7ff';g.fillRect(370,82,28,98);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.mapping=T.EquirectangularReflectionMapping;
  return t;
}

export function serial(id,name) {
  const c=document.createElement('canvas');c.width=512;c.height=160;
  const g=c.getContext('2d');
  g.fillStyle='#182029';g.fillRect(0,0,512,160);
  g.fillStyle='#f97a29';g.fillRect(8,8,122,144);
  g.fillStyle='#111922';g.font='900 80px Arial';g.fillText(String(id).padStart(2,'0'),24,108);
  g.fillStyle='#e7e9e7';g.font='900 48px Arial';g.fillText(name.toUpperCase(),150,72,340);
  for(let i=0;i<45;i++) g.fillRect(153+i*7,97,1+i%5,30);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  return new T.MeshBasicMaterial({map:t,toneMapped:false});
}

// Pantalla encastrada en las culatas que tienen una cara trasera plana.
export function counter(group,id,accent) {
  const mount={
    1:[0,.052,.43,.111,.111],3:[0,.075,.285,.11,.12],
    5:[-.045,-.005,1.39,.07,.13],6:[0,.073,.431,.1,.16],7:[0,.05,.26,.12,.1]
  }[id];
  if(!mount)return;
  const [x,y,z,w,h]=mount;
  const ring=new T.Mesh(new T.CylinderGeometry(.535,.55,.03,8),graphite);
  ring.geometry.rotateY(Math.PI/8);ring.geometry.rotateX(Math.PI/2);
  ring.scale.set(w,h,1);ring.position.set(x,y,z+.006);group.add(ring);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const screen=new T.Mesh(new T.CircleGeometry(.426,8,Math.PI/8),new T.MeshBasicMaterial({map,toneMapped:false}));
  screen.scale.set(w,h,1);screen.position.set(x,y,z+.022);group.add(screen);
  let last;
  return ammo=>{
    const value=Math.max(0,Math.floor(ammo));
    if(value===last)return;
    last=value;
    const led=value<5?'#ff5725':'#'+accent.toString(16).padStart(6,'0');
    ctx.fillStyle='#080e16';ctx.fillRect(0,0,256,256);
    ctx.strokeStyle='#36404d';ctx.lineWidth=12;ctx.beginPath();ctx.arc(128,128,114,0,7);ctx.stroke();
    ctx.fillStyle=led;ctx.font='900 103px Consolas, monospace';ctx.textAlign='center';
    ctx.fillText(String(value).padStart(2,'0'),128,164,182);
    for(let i=0;i<5;i++)ctx.fillRect(66+26*i,190,20,8);
    ctx.fillStyle='#acbccc';ctx.font='bold 26px Arial';ctx.fillText('A O  /  0'+id,128,64);
    map.needsUpdate=true;
  };
}
