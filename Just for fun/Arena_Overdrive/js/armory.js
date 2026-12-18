import * as T from 'three';
import { sentinel } from './sentinels.js';
import { BOT_ROSTER } from './bots.js';
import { WEAPONS } from './weapons.js';
import { loadout } from './loadout.js';

const $ = id => document.getElementById(id);
const help = [null,
  'Hold alternate fire to charge a plasma burst. A full charge (8 cells) damages nearby enemies.',
  'Fire eight bouncing shards or lob a timed grenade. Tight spaces favor ricochets.',
  'Keep the beam on a close target. The alternate orb chains to a nearby enemy.',
  'Fire a rocket or hold alternate fire to load up to three for a wide salvo.',
  'Aim for the head. Alternate fire opens the scope. Use the wheel to zoom.',
  'Fire short bursts for accuracy. Alternate fire launches a heavy slug that can pierce one target.',
  'Stick gel to a surface as a trap. Charge a cluster that splits into smaller blobs.',
  'Bank a disc off walls to increase its damage. Alternate discs explode on impact.',
  'Hold fire to charge a strike. Alternate fire blocks shots with a rechargeable shield.',
];

// Renderizar una sola vez al cambiar la selección, compartiendo el contexto WebGL.
function preview(g, suitId, cur) {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(32,1,.05,10);
  camera.position.set(0,1.18,3.68); camera.lookAt(0,.96,0);
  const actor = {w:{cur,swingT:0},vel:new T.Vector3(),pitch:0,onGround:true,in:{}};
  const model = sentinel({assets:g.assets,mode:{teams:false}},actor,suitId);
  model.root.rotation.y = -.62;
  const key = new T.DirectionalLight(0xffeedc,2.9), rim = new T.DirectionalLight(0x65ceff,4);
  key.position.set(-3,5,4); rim.position.set(2,2,-3);
  scene.add(model.root,key,rim,new T.HemisphereLight(0xe1efff,0x8b8193,1.65));
  scene.background = new T.Color(0x102337);
  const r=g.renderer, view=r.getViewport(new T.Vector4()), clear=r.autoClear;
  const canvas=$('suit-preview'), source=r.domElement, size=Math.min(source.width,source.height);
  try {
    r.autoClear=true;
    r.setViewport(0,0,size/r.getPixelRatio(),size/r.getPixelRatio());
    r.render(scene,camera);
    canvas.getContext('2d').drawImage(source,0,source.height-size,size,size,0,0,420,420);
  } finally {
    r.setViewport(view); r.autoClear=clear; model.dispose();
  }
}

export function initArmory(g,net,save) {
  const dialog=$('armory'), suit=$('suit-choice'), gun=$('gun-choice'), insta=$('mut-insta');
  const buttons=document.querySelectorAll('.kit-open');
  BOT_ROSTER.forEach(([name],i)=>suit.add(new Option(name,i)));
  for(const w of WEAPONS.slice(1,10)) gun.add(new Option(w.name,w.id));
  Object.assign(g.opts,loadout(g.opts));
  function refresh() {
    for(const button of buttons) {
      const screen=button.closest('.screen').id;
      const locked=screen==='screen-setup' ? insta.checked : screen==='screen-lobby' && net.cfg?.mut?.instagib;
      button.textContent='Loadout  /  '+BOT_ROSTER[g.opts.suitId][0]+' · '+WEAPONS[locked?5:g.opts.starter].name;
      button.onclick=()=>{
        suit.value=g.opts.suitId; gun.value=locked?5:g.opts.starter; gun.disabled=!!locked;
        dialog.returnValue='cancel'; dialog.showModal(); draw();
      };
    }
  }
  function draw() {
    const w=WEAPONS[+gun.value];
    $('pilot').textContent=BOT_ROSTER[+suit.value][0];
    $('round-type').textContent=w.ammoName+'  /  '+(gun.disabled?'∞':w.start+(w.noAmmo?'%':''));
    $('round-type').style.color='#'+w.color.toString(16).padStart(6,'0');
    $('round-help').textContent=help[w.id];
    $('kit-rule').textContent=gun.disabled?'Instagib locks all players to the Photon Lance.':'Pulsar included. Sky Warhead is arena loot only. Instagib overrides weapon choice.';
    preview(g,+suit.value,w.id);
  }
  suit.onchange=gun.onchange=draw;
  insta.addEventListener('change',refresh);
  dialog.querySelector('form').onsubmit=e=>{
    if(e.submitter?.value!=='save') return;
    const kit=loadout({suitId:+suit.value,starter:gun.disabled?g.opts.starter:+gun.value});
    Object.assign(g.opts,kit); save(g.opts);
    if(net.role==='host' && !net.inMatch) {
      Object.assign(net.players[0],kit); net.lobbyBroadcast();
    } else if(net.role==='client' && !net.inMatch) net.sendUp({t:'kit',kit});
    refresh();
  };
  return refresh;
}
