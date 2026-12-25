import * as THREE from 'three';
import bed from '../assets/audio/bed.mp3?url'; import lead from '../assets/audio/lead.mp3?url'; import town from '../assets/audio/town.mp3?url';
import sNote from '../assets/audio/note.mp3?url'; import sPerfect from '../assets/audio/perfect.mp3?url'; import sJump from '../assets/audio/jump.mp3?url'; import sLand from '../assets/audio/land.mp3?url'; import sBump from '../assets/audio/bump.mp3?url'; import sRail from '../assets/audio/rail.mp3?url'; import sFever from '../assets/audio/fever.mp3?url'; import sImpact from '../assets/audio/impact.mp3?url'; import sTap from '../assets/audio/tap.mp3?url'; import sOk from '../assets/audio/ok.mp3?url'; import sCount from '../assets/audio/count.mp3?url'; import sBells from '../assets/audio/bells.mp3?url'; import sBoom from '../assets/audio/boom.mp3?url'; import sBell from '../assets/audio/bell.mp3?url'; import sHarp from '../assets/audio/harp.mp3?url'; import sSlide from '../assets/audio/slide.mp3?url'; import sShutter from '../assets/audio/shutter.mp3?url'; import sPop from '../assets/audio/pop.mp3?url'; import sSplash from '../assets/audio/splash.mp3?url'; import sSplat from '../assets/audio/splat.mp3?url'; import sBoing from '../assets/audio/boing.mp3?url'; import sGiggle from '../assets/audio/giggle.mp3?url'; import sCharge from '../assets/audio/charge.mp3?url'; import sLaunch from '../assets/audio/launch.mp3?url';

/**
 * Every sound is a recording made for this piece (tools/music renders them). Nothing is hissed or buzzed into being at run time:
 * two stems for the run, so the tune can follow the player, one waltz for the town, and a handful of tuned one-shots.
 */
const FX = { note: sNote, perfect: sPerfect, jump: sJump, land: sLand, bump: sBump, rail: sRail, fever: sFever, impact: sImpact, tap: sTap, ok: sOk, count: sCount, bells: sBells, boom: sBoom, bell: sBell, harp: sHarp, slide: sSlide, shutter: sShutter, pop: sPop, splash: sSplash, splat: sSplat, boing: sBoing, giggle: sGiggle, charge: sCharge, launch: sLaunch };
export type Fx = keyof typeof FX;
const WALTZ = 72, LEADIN = 0.05, BPM = 136, HEAD = 40, LENGTH = 316; // the music starts 40 beats before the ride does
async function bytes(u: string): Promise<ArrayBuffer> { if (u.startsWith('data:')) { const s = atob(u.slice(u.indexOf(',') + 1)), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; } return (await fetch(u)).arrayBuffer(); }

export class Sound {
  ctx: AudioContext | null = null; on = false; vMusic = 0.8; vAmb = 0.8; private master!: GainNode; private music!: GainNode; private fx!: GainNode; private an!: AnalyserNode; private anB = new Uint8Array(256); private out!: AudioNode; private stream: MediaStreamAudioDestinationNode | null = null; private buf = new Map<string, AudioBuffer>(); private raw = new Map<string, Promise<ArrayBuffer>>(); private skip = 0;
  private run: { bed: AudioBufferSourceNode; lead: AudioBufferSourceNode; g: GainNode; lg: GainNode; t0: number; from: number } | null = null; private waltz: GainNode | null = null; private wNext = 0; private wOn = true; private last: Partial<Record<Fx, number>> = {}; private lowp!: BiquadFilterNode; loaded = false; private wait: Promise<void> | null = null;
  /** Start fetching at once; decoding waits for the first touch, as browsers require. */
  preload() { for (const [k, u] of Object.entries({ bed, lead, town, ...FX })) if (!this.raw.has(k)) { const p = bytes(u); p.catch(() => 0); this.raw.set(k, p); } }
  /** Decode ahead of the first touch. An offline context may do that; only playing needs permission. */
  prime() { this.preload(); try { const at = (r: number) => new OfflineAudioContext(2, 1, r), o = at(44100), mid = at(32000), low = at(24000); /* sound kept in memory costs four bytes a sample: only the band needs the full rate */ this.primed = Promise.all([...Object.keys(FX), 'bed', 'lead', 'town'].map(async (k) => { try { this.buf.set(k, await (k === 'town' ? low : k === 'lead' ? mid : o).decodeAudioData((await this.raw.get(k)!).slice(0))); } catch { /* the live context will try again */ } })).then(() => 0); } catch { /* old browser: decode after the touch */ } }
  private primed: Promise<unknown> = Promise.resolve();
  start(): Promise<void> { if (this.ctx) { this.on = true; void this.ctx.resume(); this.fade(1); return this.wait ?? Promise.resolve(); }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; if (!AC) return Promise.resolve(); const c = (this.ctx = new AC({ latencyHint: 'interactive' })); void c.resume(); const lim = c.createDynamicsCompressor(); lim.threshold.value = -2; lim.knee.value = 3; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.15; lim.connect(c.destination); this.out = lim; this.an = c.createAnalyser(); this.an.fftSize = 512; this.an.smoothingTimeConstant = 0.7; lim.connect(this.an); const g = (v: number, to: AudioNode) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; }; this.master = g(0, lim); this.lowp = c.createBiquadFilter(); this.lowp.type = 'lowpass'; this.lowp.frequency.value = 20000; this.lowp.connect(this.master); this.music = g(this.vMusic, this.lowp); this.fx = g(this.vAmb, this.master); this.on = true; this.fade(1); this.preload();
    this.wait = (async () => { await this.primed; const dec = async (k: string) => { if (this.buf.has(k)) return; try { this.buf.set(k, await c.decodeAudioData((await this.raw.get(k)!).slice(0))); } catch { /* silence rather than a broken page */ } }; await Promise.all(Object.keys(FX).map(dec)); await Promise.all([dec('bed'), dec('lead')]); // some decoders keep the encoder's 1105 samples of padding: measure it, once
      const b = this.buf.get('bed'); if (b) { const extra = b.duration - ((LENGTH * 60) / BPM + 5); this.skip = extra > 0.02 ? 1105 / 44100 : 0; } this.loaded = true; void dec('town').then(() => { this.wNext = 0; }); })(); return this.wait; }
  private fade(v: number, s = 0.25) { if (this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, s); }
  toggle(on: boolean) { if (on) void this.start(); else { this.on = false; this.fade(0, 0.08); } }
  setMusic(v: number) { this.vMusic = v; if (this.ctx) this.music.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1); }
  setAmb(v: number) { this.vAmb = v; if (this.ctx) this.fx.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1); }
  /** One tuned shot. Never stacks into a wall: the same sound waits its turn. */
  play(k: Fx, v = 1, rate = 1, at = 0, gap = 0.03) { const c = this.ctx, b = this.buf.get(k); if (!c || !this.on || !b) return; const t = c.currentTime + at; if (t - (this.last[k] ?? -9) < gap) return; this.last[k] = t; const s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; const g = c.createGain(); g.gain.value = v; s.connect(g).connect(this.fx); s.start(t); }

  /* ---- the run ---- */
  /** Begin at a beat; returns when the music will actually sound. */
  startRun(beat = 0, delay = 0.12) { this.stopRun(); this.wOn = false; this.hushWaltz(0.25); const c = this.ctx, b = this.buf.get('bed'), l = this.buf.get('lead'); if (!c || !this.on || !b || !l) return false; const t0 = c.currentTime + delay, g = c.createGain(), lg = c.createGain(); const cold = beat > -HEAD; g.gain.value = cold ? 0.0001 : 1; g.connect(this.music); lg.gain.value = 1; lg.connect(g); if (cold) { g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(1, t0 + 0.12); } const mk = (x: AudioBuffer, to: AudioNode) => { const s = c.createBufferSource(); s.buffer = x; s.connect(to); s.start(t0, this.skip + LEADIN + ((beat + HEAD) * 60) / BPM); return s; }; this.run = { bed: mk(b, g), lead: mk(l, lg), g, lg, t0, from: beat }; return true; }
  stopRun(s = 0.35) { const r = this.run, c = this.ctx; if (!r || !c) return; this.run = null; r.g.gain.cancelScheduledValues(c.currentTime); r.g.gain.setTargetAtTime(0, c.currentTime, s / 3); for (const q of [r.bed, r.lead]) q.stop(c.currentTime + s * 2); }
  /** Beat position by the sound card's clock, minus what is still on its way to the speaker. */
  beat(): number | null { const r = this.run, c = this.ctx; if (!r || !c || c.state !== 'running') return null; const lat = Math.min(0.25, (c as unknown as { outputLatency?: number }).outputLatency ?? c.baseLatency ?? 0); return r.from + Math.max(-1, ((c.currentTime - lat - r.t0) * BPM) / 60); }
  /** The tune belongs to the player: full when you play it, a murmur when you miss. */
  tune(v: number) { const r = this.run, c = this.ctx; if (r && c) r.lg.gain.setTargetAtTime(v, c.currentTime, v > 0.5 ? 0.012 : 0.05); }
  muffle(on: boolean) { if (this.ctx) this.lowp.frequency.setTargetAtTime(on ? 620 : 20000, this.ctx.currentTime, on ? 0.05 : 0.18); }
  pause(on: boolean) { const c = this.ctx; if (!c) return; if (on) void c.suspend(); else if (this.on) void c.resume(); }

  /* ---- the town ---- */
  private hushWaltz(s: number) { const c = this.ctx; if (this.waltz && c) { const w = this.waltz; w.gain.setTargetAtTime(0, c.currentTime, s); setTimeout(() => w.disconnect(), s * 6000); this.waltz = null; this.wNext = 0; } }
  startTown() { this.wOn = true; }
  /** Sixteen bands, 0..1, from what is actually playing. */
  bands(o: Float32Array) { if (!this.ctx || !this.on || !this.an) return false; this.an.getByteFrequencyData(this.anB); for (let i = 0; i < 16; i++) { const a = Math.floor(Math.pow(i / 16, 1.7) * 150) + 1, b = Math.floor(Math.pow((i + 1) / 16, 1.7) * 150) + 2; let m = 0; for (let k = a; k < b; k++) m = Math.max(m, this.anB[k]); o[i] = Math.pow(m / 255, 1.6) * (0.8 + i * 0.045); } return true; }
  tap(): MediaStream | null { if (!this.ctx) return null; if (!this.stream) { this.stream = this.ctx.createMediaStreamDestination(); this.out.connect(this.stream); } return this.stream.stream; }

  /* ---- names the town knows ---- */
  click() { this.play('tap', 0.5); } chime(i = 0) { this.play('ok', 0.5, [1, 1.122, 1.335][i % 3]); } sparkle(v = 0.1, _n = 0) { this.play('harp', Math.min(0.6, v * 4), 1, 0, 0.5); } note(i: number) { this.play('note', 0.45, Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28][Math.min(12, Math.max(0, i))] / 12 - 1)); }
  bell(m: number, _t?: number, v = 0.2, _d = 0) { this.play('bell', Math.min(1, v * 2.4), Math.pow(2, (m - 62) / 12), 0, 0.01); } jingle() { this.play('bells', 0.6, 1, 0, 0.8); } impact(v = 1) { this.play('impact', 0.8 * v, 1, 0, 0.4); } whoosh(v = 0.16) { this.play('harp', Math.min(0.35, v), 0.75, 0, 0.4); } swell() { this.play('fever', 0.4); } riser(_s: number) { /* the score does this now */ }
  boom(dist: number, size: number, _c: boolean) { if (this.run) return; this.play('boom', Math.min(0.42, (size * 26) / (dist + 60)), 0.9 + Math.random() * 0.25, Math.min(0.9, dist / 340), 0.16); }
  whistle(_d: number) { /* rockets rise in silence */ } trainWhistle() { this.play('bell', 0.25, 0.84); this.play('bell', 0.2, 1.06, 0.02, 0); } hoof() { /* silent */ } duckMusic(v: number, s = 1.2) { if (this.ctx) this.music.gain.setTargetAtTime(this.vMusic * Math.min(1, v), this.ctx.currentTime, s); } setIntensity(_v: number) { /* fixed arrangement */ } cue(_b: number) { /* fixed arrangement */ } toBeat() { return 0; }
  update(_dt: number, _cam: THREE.Camera, _w: unknown) {
    const c = this.ctx, b = this.buf.get('town'); if (!c || !this.on || !b || !this.wOn || this.run) return; if (!this.waltz) { this.waltz = c.createGain(); this.waltz.gain.setValueAtTime(0.0001, c.currentTime); this.waltz.gain.setTargetAtTime(0.75, c.currentTime, 0.8); this.waltz.connect(this.music); this.wNext = c.currentTime + 0.1; }
    if (this.wNext < c.currentTime + 1.5) { const t = Math.max(this.wNext, c.currentTime + 0.05), s = c.createBufferSource(); s.buffer = b; s.connect(this.waltz); s.start(t, this.skip); this.wNext = t + WALTZ; } // each pass rings on under the next, so there is no seam
  }
}
