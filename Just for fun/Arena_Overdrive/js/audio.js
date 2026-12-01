// Audio con WebAudio: efectos posicionales (paneo estéreo + atenuación), voz del locutor y música
import { bus } from './netbus.js';

export const SFX_FILES = ['laserSmall_000', 'laserSmall_002', 'laserRetro_000', 'laserRetro_001', 'laserRetro_003', 'laserLarge_000', 'laserLarge_003',
  'forceField_000', 'forceField_002', 'forceField_004', 'explosionCrunch_000', 'explosionCrunch_001', 'lowFrequency_explosion_000', 'lowFrequency_explosion_001',
  'impactMetal_000', 'impactMetal_002', 'doorOpen_000', 'spaceEngineLow_000', 'computerNoise_001', 'slime_000', 'thrusterFire_001',
  'click_001', 'click_003', 'confirmation_001', 'confirmation_002', 'back_001', 'error_001', 'bong_001',
  // sonidos creados con earshot
  'e_step_1', 'e_step_2', 'e_step_3', 'e_step_4', 'e_step_5', 'e_step_6', 'e_step_7', 'e_step_8', 'e_jump', 'e_land', 'e_dodge', 'e_jumppad', 'e_pickup_health', 'e_pickup_armor', 'e_pickup_weapon', 'e_pickup_ammo', 'e_powerup', 'e_hitmarker', 'e_headshot', 'e_hurt', 'e_bot_destroyed', 'e_explosion', 'e_respawn', 'e_menu_move', 'e_menu_select', 'e_empty', 'e_charge',
  // cofres y armas soltadas (earshot)
  'e_chest_open', 'e_chest_loot', 'e_chest_close', 'e_weapon_drop', 'e_weapon_gone',
  // armas nuevas y modos de juego (earshot)
  'e_eliminated', 'e_flag_captured', 'e_flag_dropped', 'e_flag_returned', 'e_flag_taken', 'e_point_captured', 'e_point_lost', 'e_w_beam_loop', 'e_w_bigboom', 'e_w_boom_gun_1', 'e_w_boom_gun_2', 'e_w_disc_throw_1', 'e_w_disc_throw_2', 'e_w_disc_throw_3', 'e_w_hammer_hit', 'e_w_hammer_swing', 'e_w_launch', 'e_w_pulse_1', 'e_w_pulse_2', 'e_w_pulse_3', 'e_w_ricochet', 'e_w_spinup', 'e_w_teleport', 'e_w_throw', 'e_w_zap_1', 'e_w_zap_2', 'e_w_zap_3', 'e_w_zap_4'];
export const VOZ_FILES = ['1', '2', '3', 'fight', 'prepare_yourself', 'multi_kill', 'combo', 'you_win', 'you_lose', 'final_round', 'sudden_death', 'flawless_victory',
  'deathmatch', 'battle_mode', 'survival_mode', 'game_over', 'winner', 'tie', 'time', 'round_1', 'round_2', 'round_3',
  // locutor en inglés: voz Barrett (ElevenLabs vía Higgsfield). 38 frases; "Denied" solo sale en pantalla
  'a_blue_scores', 'a_blue_wins', 'a_double_kill', 'a_eliminated', 'a_fight', 'a_first_blood', 'a_five_left', 'a_flag_dropped', 'a_flag_returned', 'a_flag_taken_enemy', 'a_flag_taken_you', 'a_flawless', 'a_headshot', 'a_killing_spree', 'a_last_man', 'a_legendary', 'a_mega_kill', 'a_multi_kill', 'a_one', 'a_one_left', 'a_overtime', 'a_point_captured', 'a_point_lost', 'a_prepare', 'a_rampage', 'a_red_scores', 'a_red_wins', 'a_spree_ended', 'a_sudden_death', 'a_suicide', 'a_three', 'a_tie', 'a_triple_kill', 'a_two', 'a_unstoppable', 'a_warhead', 'a_you_lose', 'a_you_win'];

export const audio = {
  ctx: null, master: null, sfxBus: null, voiceBus: null,
  buffers: {}, opts: { sfx: 0.8, music: 0.4 },
  listener: { x: 0, y: 0, z: 0, yaw: 0 },
  voiceSrc: null, active: 0, music: {}, curMusic: null,

  init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
    this.sfxBus = this.ctx.createGain(); this.sfxBus.connect(this.master);
    this.voiceBus = this.ctx.createGain(); this.voiceBus.connect(this.master);
    this.setVolumes(this.opts.sfx, this.opts.music);
  },
  setVolumes(sfx, music) {
    this.opts.sfx = sfx; this.opts.music = music;
    if (this.sfxBus) { this.sfxBus.gain.value = sfx; this.voiceBus.gain.value = Math.min(1, sfx * 1.2); }
    for (const k in this.music) this.music[k].volume = Math.min(1, music * 0.6);
  },
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); },

  async load(name, url) {
    try {
      const r = await fetch(url);
      const ab = await r.arrayBuffer();
      this.buffers[name] = await this.ctx.decodeAudioData(ab);
    } catch (e) { console.warn('Sonido no cargado:', name); }
  },

  // Reproduce un efecto. pos = {x,y,z} para sonido posicional; sin pos suena centrado.
  play(name, { pos = null, vol = 1, pitch = 1, bus: out = null, by = -1, at = null, local = false } = {}) {
    if (bus.snd && !local) bus.snd(name, pos, vol, pitch, by, at); // local: sonido generado en cada máquina (no se reenvía)
    const buf = this.buffers[name];
    if (!buf || !this.ctx || this.active > 28) return null;
    let gain = vol, pan = 0;
    if (pos) {
      const L = this.listener;
      const dx = pos.x - L.x, dy = pos.y - L.y, dz = pos.z - L.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > 70) return null;
      gain = vol / Math.pow(1 + d / 7, 1.4);
      const rx = dx * Math.cos(L.yaw) - dz * Math.sin(L.yaw);
      pan = Math.max(-1, Math.min(1, rx / Math.max(d, 1))) * 0.85;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf; src.playbackRate.value = pitch;
    const g = this.ctx.createGain(); g.gain.value = gain;
    let node = src.connect(g);
    if (this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; node = g.connect(p); }
    node.connect(out || this.sfxBus);
    this.active++;
    src.onended = () => { this.active--; };
    src.start();
    return src;
  },
  say(name) {
    if (this.voiceSrc) { try { this.voiceSrc.stop(); } catch (e) { /* ya terminó */ } }
    this.voiceSrc = this.play(name, { vol: 1, bus: this.voiceBus });
  },
  ui(name = 'click_001') { this.play(name, { vol: 0.6 }); },

  // Música (elementos <audio> en bucle)
  addMusic(name, url) {
    const a = new Audio(url); a.loop = true; a.preload = 'auto';
    a.volume = Math.min(1, this.opts.music * 0.6);
    this.music[name] = a;
  },
  playMusic(name) {
    if (this.curMusic === name) { const a = this.music[name]; if (a && a.paused) a.play().catch(() => {}); return; }
    if (this.curMusic && this.music[this.curMusic]) this.music[this.curMusic].pause();
    this.curMusic = name;
    const a = this.music[name];
    if (a) { a.currentTime = 0; a.volume = Math.min(1, this.opts.music * 0.6); a.play().catch(() => {}); }
  },
  stopMusic() { if (this.curMusic && this.music[this.curMusic]) this.music[this.curMusic].pause(); this.curMusic = null; },
};
