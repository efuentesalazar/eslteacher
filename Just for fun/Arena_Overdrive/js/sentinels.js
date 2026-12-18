import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {armor, light} from './finish.js';
import {WEAPONS} from './weapons.js';
import {glowTexture} from './effects.js';

const black=0x17202d, joint=0x394453, silver=0x94a3af, glass=0x071320;
const styles=[
  // esmalte, distintivo, óptica, ancho de hombros
  [0x424b58,0xffbf13,0xffec70,1.12], // Volt
  [0x493c6b,0xad73ff,0xef9eff,.89], // Nyx
  [0xf4f1e6,0xff651e,0x37efff,1],   // Ember
  [0x466558,0x44f690,0x94ff7c,1.22], // Kilo
  [0x2658ba,0xdbedff,0x65faff,1.05], // Sapphire
  [0xf3dce3,0xed3996,0xff66b2,.96], // Pixel
  [0x213948,0x10d3e7,0xaaffff,.91], // Turbo
];

// Se fusionan las placas rígidas de cada articulación, conservando una sola malla por acabado.
function assembly(parent,x,y,z,draw) {
  const node=new T.Group();parent.add(node);node.position.set(x,y,z);
  const sets=[[],[]];
  function part(color,x,y,z,w,h,d,rz=0,rx=0,ry=0,lit=false,round=false) {
    let geo;
    if(round) {
      geo=new T.CylinderGeometry(.5,.5,1,12);
      geo.rotateX(Math.PI/2);geo.scale(w,h,d);geo=geo.toNonIndexed();
    } else {
      const path=new T.Shape(),a=w/2,b=h/2,r=Math.min(w,h)*.21;
      path.moveTo(-a+r,-b);path.lineTo(a-r,-b);path.lineTo(a,-b+r);path.lineTo(a,b-r);
      path.lineTo(a-r,b);path.lineTo(-a+r,b);path.lineTo(-a,b-r);path.lineTo(-a,-b+r);path.closePath();
      const bevel=Math.min(w,h,d)*.055;
      geo=new T.ExtrudeGeometry(path,{depth:d-2*bevel,bevelSegments:1,bevelThickness:bevel,bevelSize:bevel});
      geo.translate(0,0,bevel-d/2);
    }
    geo.rotateX(rx);geo.rotateY(ry);geo.rotateZ(rz);geo.translate(x,y,z);
    const {position:p,uv,normal:n}=geo.attributes,colors=[],c=new T.Color(color);
    for(let i=0;i<p.count;i++) {
      const u=Math.abs(n.getX(i))>.7?p.getZ(i):p.getX(i);
      const v=Math.abs(n.getY(i))>.7?p.getZ(i):p.getY(i);
      uv.setXY(i,u*1.9+.37,v*1.9+.34);
      colors.push(c.r,c.g,c.b);
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    sets[+lit].push(geo);
  }
  // Perfiles anatómicos de sección elíptica. Cada anillo define altura,
  // semiancho, profundidad y desplazamiento de su centro hacia el frente.
  function contour(color,rings,x=0,rz=0,lit=false) {
    const pos=[],uv=[],indices=[],colors=[],c=new T.Color(color),N=16;
    for(let j=0;j<rings.length;j++){
      const [y,w,d,z=0]=rings[j];
      for(let i=0;i<=N;i++){
        const t=2*Math.PI*i/N,s=Math.sin(t),f=Math.cos(t);
        pos.push(s*w,y,z+d*f);uv.push(i/N*1.55,y*2.4+.35);
        colors.push(c.r,c.g,c.b);
        if(i<N && j>0){
          const a=(j-1)*(N+1)+i,b=a+N+1;
          indices.push(a,a+1,b,b,a+1,b+1);
        }
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);geo.computeVertexNormals();geo.rotateZ(rz);geo.translate(x,0,0);
    sets[+lit].push(geo.toNonIndexed());
  }
  const setsBegin=()=>sets[0].length;
  function align(start,origin,direction) {
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize());
    for(const piece of sets[0].slice(start))piece.applyQuaternion(q).translate(origin.x,origin.y,origin.z);
  }
  draw(part,contour,setsBegin,align);

  sets.forEach((pieces,i)=>{
    if(!pieces.length)return;
    const mesh=new T.Mesh(mergeGeometries(pieces),i?light:armor);
    mesh.castShadow=!i;mesh.userData.plate=true;node.add(mesh);
  });
  return node;
}

const lengths=[0,.66,.64,.55,.79,1.05,.83,.55,.57,.83,.94];
// Centro de cada empuñadura (Y,Z) en el espacio local del modelo original.
const handles=[null,[-.146,.206],[-.086,.189],[-.091,.112],[.014,.204],
  [-.089,1.014],[-.092,.25],[-.092,.163],[-.058,.212],[0,.136],[-.087,.264]];
const weapons=new Map(),jointMaterial=new T.MeshStandardMaterial({color:joint});
function weaponModel(g,id) {
  if(weapons.has(id))return weapons.get(id);
  const src=g.assets.models['w'+id];
  const model=src?.scene.clone() || new T.Mesh(new T.BoxGeometry(.12,.15,.6),jointMaterial);
  const bounds=new T.Box3().setFromObject(model),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
  const k=lengths[id]/Math.max(.01,size.z);
  model.scale.multiplyScalar(k);model.rotation.y=Math.PI;
  const [y,z]=src ? handles[id] : [0,.15];
  model.position.set(center.x*k,-y*k,z*k);
  const group=new T.Group();group.add(model);
  group.traverse(o=>{if(o.isMesh)o.castShadow=true;});
  group.userData.muzzle=[0,(center.y-y)*k+.044,(z-bounds.min.z)*k+.024];
  weapons.set(id,group);return group;
}

export function sentinel(g,b,index) {
  const style=(index%7+7)%7;
  const [base,mark,lens,width]=styles[style];
  const team=g.mode.teams;
  const paint=team?b.color:base, stripe=team?0xf4f2e8:mark;
  const root=new T.Group(),torso=new T.Group();
  root.add(torso);
  const head=assembly(torso,0,.222,.053,(P,C)=>{
    C(black,[[-.147,.052,.071],[-.094,.088,.092],[-.02,.091,.105],[.066,.084,.098],[.117,.05,.064]]);
    C(paint,[[-.085,.09,.093,-.016],[-.04,.107,.112,-.012],[.045,.11,.128,-.008],[.094,.09,.109,-.01],[.127,.057,.071,-.01],[.136,.001,.001]]);
    C(glass,[[-.075,.046,.087,.04],[-.041,.087,.111,.033],[.021,.104,.12,.031],[.054,.096,.105,.023],[.057,.001,.001]]);
    C(paint,[[.027,.109,.145,.005],[.053,.107,.132],[.092,.09,.111],[.12,.056,.076],[.137,0,0]]);
    C(joint,[[-.127,.037,.041,.072],[-.094,.058,.06,.072],[-.062,.045,.044,.084],[-.055,.001,.001,.085]]);
    P(stripe,-.036,.101,.078,.029,.099,.017,0,-.83);
    for(const s of [-1,1]) {
      P(paint,s*.077,-.061,.076,.034,.113,.078,-s*.52,-.25,s*.38);
      P(joint,s*.108,.003,-.016,.093,.093,.025,0,0,Math.PI/2,false,true);
      P(stripe,s*.123,.003,-.016,.058,.058,.009,0,0,Math.PI/2,false,true);
      P(black,s*.13,.003,-.016,.033,.033,.007,0,0,Math.PI/2,false,true);
      if([1,2,6].includes(style))
        P(stripe,s*.122,.069,-.06,.019,style===1 ? .172 : .118,.038,-s*.24,style===6 ? -1.16 : -.56);
      if(style===0)P(stripe,s*.065,.093,-.014,.032,.069,.143,-s*.16);
      if(style===4)P(paint,s*.095,.045,.048,.044,.087,.1,-s*.19);
      if(style===5)P(stripe,s*.11,.044,-.052,.069,.074,.09,s*.35);
      if(style!==3 && style!==5){
        for(let k=0;k<4;k++){
          const a=(k+.5)*.23;
          P(lens,s*.104*Math.sin(a),-.016+k*(style===1 ? .01 : .0055),.033+.121*Math.cos(a),
            .029,.013,.009,s*.2,0,s*a,true);
        }
      }
    }
    if(style===3) {
      P(joint,0,-.005,.145,.093,.093,.029,0,0,0,false,true);
      P(lens,0,-.005,.164,.051,.051,.014,0,0,0,true,true);
      P(paint,0,.055,.112,.198,.036,.109);
    }
    if(style===5)for(const s of [-1,1])P(lens,s*.045,-.006,.141,.054,.021,.018,s*.29,0,s*.47,true);
    if(style===4)P(stripe,0,.117,.009,.028,.082,.174,0,.22);
    for(let i=-1;i<=1;i++)P(black,i*.018,-.092,.132,.009,.031,.009);
  });

  // Traje interior, caja torácica, faja y coraza de dos piezas.
  assembly(torso,0,0,0,(P,C,setsBegin,align)=>{
    C(black,[[-.49,.127,.099],[-.4,.161,.111],[-.31,.143,.105],[-.19,.167,.118],
      [-.081,.216,.135],[.007,.228,.124],[.052,.175,.097],[.111,.075,.079,.026],[.184,.071,.066,.033]]);
    C(joint,[[.067,.136,.102],[.085,.144,.104],[.106,.101,.095],[.117,.078,.08]]);
    C(paint,[[-.187,.138,.121],[-.158,.189,.137],[-.067,.223,.158],[.012,.211,.134],[.046,.161,.11],[.069,.118,.102]]);
    for(let j=0;j<3;j++){
      const y=-.224-j*.053;
      C(joint,[[y-.025,.145,.11],[y,.159,.127],[y+.021,.147,.119]]);
    }
    C(black,[[-.421,.174,.122],[-.355,.163,.117]]);
    P(silver,0,-.389,.123,.094,.055,.023);
    for(const s of [-1,1]) {
      P(paint,s*.096,-.062,.132,.165,.123,.064,s*.23,-.13,s*.36);
      P(stripe,s*.118,-.055,.167,.033,.134,.012,s*.23,-.13,s*.36);
      P(silver,s*.151,-.083,.156,.013,.013,.009,0,0,0,false,true);
      P(paint,s*.14,-.223,.05,.057,.162,.109,-s*.24);
      P(joint,s*.137,-.404,.081,.078,.104,.075,-s*.08,0,s*.62);
      P(black,s*.139,-.393,.117,.067,.019,.017,0,0,s*.62);
      P(joint,s*.125,-.054,-.141,.082,.285,.096);
      P(stripe,s*.125,.005,-.195,.043,.119,.014);
      if(style===6 || style===1)P(paint,s*.175,.044,-.161,.046,.343,.074,-s*.41,-.5);
      if(style===3 || style===0)P(joint,s*.177,.026,-.15,.094,.235,.12);
      // Hombreras y bíceps.
      C(black,[[-.29,.047,.052,.16],[-.225,.068,.077,.123],[-.128,.081,.082,.063],[-.035,.08,.079,.014],[.026,.057,.061]],s*.251,s*.06);
      C(paint,[[-.101,.083*width,.115,.026],[-.049,.104*width,.133,.014],[.031,.092*width,.122],[.073,.065*width,.088],[.09,.002,.002]],s*.256,-s*.2);
      C(stripe,[[-.089,.091*width,.126,.024],[-.062,.103*width,.135,.019]],s*.256,-s*.2);
      P(stripe,s*.266,.008,.124,.034,.098,.021,-s*.23,.16);
      if(style===0)for(let k=0;k<3;k++)P(stripe,s*(.22+k*.029),.062,-.022,.013,.044,.134,-s*.21);
      if(style===3)P(paint,s*.316,-.057,0,.122,.137,.225,-s*.27);
      if(style===5)P(stripe,s*.334,.008,0,.091,.091,.062,0,0,Math.PI/2,false,true);
      if(style===6)P(stripe,s*.284,.041,-.12,.066,.092,.222,-s*.26,.38);
      if(style===4)P(stripe,s*.28,.064,-.038,.076,.156,.146,-s*.42);
      // Antebrazos orientados hacia la empuñadura y el guardamanos.
      const elbow=new T.Vector3(s*.268,-.234,.154);
      const hand=new T.Vector3(s===1 ? -.037 : -.091,-.098,s===1 ? .465 : .306);
      const dir=hand.clone().sub(elbow),len=dir.length();
      const start=setsBegin();
      C(joint,[[-.046,.029,.036],[0,.072,.069],[len*.81,.047,.046],[len,.044,.04]]);
      C(paint,[[.026,.074,.073],[.072,.078,.078],[len*.72,.057,.06],[len*.79,.044,.048]]);
      C(stripe,[[len*.61,.065,.066],[len*.69,.061,.063]]);
      C(black,[[len-.045,.047,.052],[len,.057,.065],[len+.043,.042,.049],[len+.06,0,0]]);
      align(start,elbow,dir);
      for(let k=0;k<4;k++)P(joint,hand.x,hand.y-.042+.026*k,hand.z+.048,.078,.021,.033);
    }
    P(black,0,-.075,.158,.083,.083,.036,Math.PI/4);
    P(lens,0,-.075,.184,.043,.043,.011,Math.PI/4,0,0,true);
    P(paint,0,-.062,-.151,.137,.292,.109);
    for(let i=0;i<3;i++)P(lens,0,-.021-.038*i,-.211,.091,.012,.012,0,0,0,true);
  });

  const hips=assembly(root,0,.91,0,(P,C)=>{
    C(black,[[-.092,.074,.076],[-.035,.157,.119],[.038,.169,.123],[.088,.148,.105]]);
    P(joint,0,0,.093,.143,.124,.054);
  });
  const legs=[-1,1].map(s=>{
    const thigh=assembly(root,s*.103,.91,0,(P,C)=>{
      C(black,[[-.418,.059,.065],[-.285,.074,.084],[-.154,.089,.103],[-.05,.094,.103],[.051,.076,.078]]);
      C(paint,[[-.322,.072,.085,.009],[-.23,.088,.098,.006],[-.109,.095,.107],[-.074,.084,.096]]);
      C(stripe,[[-.286,.083,.097,.007],[-.261,.087,.101,.006]]);
      P(joint,s*.083,-.137,-.011,.056,.139,.116,-s*.059);
      P(black,0,-.384,0,.129,.115,.138);
    });
    const shin=assembly(thigh,0,-.414,0,(P,C)=>{
      C(black,[[-.428,.052,.059],[-.309,.057,.065],[-.15,.079,.095,-.023],[-.058,.069,.08],[.015,.06,.064]]);
      C(paint,[[-.364,.058,.073],[-.295,.066,.075],[-.14,.081,.093,-.004],[-.089,.071,.081]]);
      P(joint,0,-.014,.063,.131,.139,.083,0,-.14);
      P(stripe,0,-.02,.109,.099,.071,.018,0,-.14);
      P(joint,0,-.225,.072,.053,.224,.025,0,-.069);
      for(let k=0;k<3;k++)P(silver,0,-.151-.023*k,.089,.042,.008,.009);
    });
    const foot=assembly(shin,0,-.412,0,(P,C)=>{
      C(joint,[[-.058,.069,.084],[.016,.066,.079],[.066,.057,.068]]);
      P(black,0,-.064,.055,.142,.059,.279);
      P(paint,0,-.025,.092,.134,.062,.189,0,.095);
      P(stripe,0,-.041,.19,.085,.015,.012);
    });
    return {thigh,shin,foot,s};
  });
  const grip=new T.Group();torso.add(grip);
  const flash=new T.Sprite(new T.SpriteMaterial({map:glowTexture(),transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  flash.scale.setScalar(.45);grip.add(flash);
  let current=0,gun,phase=0;
  function pose(dt) {
    const id=WEAPONS[b.w.cur]?b.w.cur:1;
    if(id!==current) {
      if(gun)grip.remove(gun);
      gun=weaponModel(g,id).clone();
      grip.add(gun);current=id;
      flash.position.fromArray(gun.userData.muzzle);
      flash.material.color.setHex(WEAPONS[id].color);
    }
    const speed=Math.hypot(b.vel.x,b.vel.z),run=Math.min(1,speed/7);
    phase+=dt*Math.min(17,speed*2.1);
    const lift=b.crouch ? .515 : b.onGround ? .035*run*Math.abs(Math.sin(phase)) : 0;
    hips.position.y=.875-lift;
    // Inclinar el pecho en torno a la cintura sin separar la coraza de la pelvis.
    torso.rotation.x=(b.crouch ? .23 : .065)-T.MathUtils.clamp(b.pitch,-1.2,1.2)*.59;
    torso.position.y=hips.position.y+.067+.44*Math.cos(torso.rotation.x);
    torso.position.z=.44*Math.sin(torso.rotation.x);
    head.rotation.x=torso.rotation.x*.28-.08;
    const firing=b.w.muzzleT>0 || (g.net?.role==='client' && b.in.fire && g.time%0.16<.065);
    flash.visible=id!==9 && firing;
    grip.position.set(-.091,-.098,.306-(firing ? .026 : 0));
    grip.rotation.x=-torso.rotation.x-b.pitch+(id===9 ? -.65+Math.min(1,b.w.swingT*6) : firing ? -.04 : 0);
    for(const {thigh,shin,foot,s} of legs) {
      thigh.position.y=hips.position.y;
      // Resolver cadera, rodilla y tobillo para apoyar la bota en cada fase.
      const stride=s*(.14*(1-run)+Math.sin(phase)*run*.315);
      const raise=b.onGround ? Math.max(0,Math.cos(phase)*s)*run*.17 : .15+s*.07;
      const reach=hips.position.y-.095-raise;
      const bend=Math.acos(Math.min(1,Math.hypot(reach,stride)/.826));
      thigh.rotation.z=s*.088;
      thigh.rotation.x=-bend-Math.atan2(stride,reach);
      shin.rotation.x=2*bend;
      foot.rotation.x=-thigh.rotation.x-shin.rotation.x;
      foot.rotation.z=-s*.088;
      foot.rotation.y=s*.15;
    }
  }
  pose(0);
  return {root,pose,dispose(){
    root.traverse(o=>{if(o.userData.plate)o.geometry.dispose();});
    flash.material.dispose();
  }};
}
