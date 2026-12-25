import './fonts.css';
import './style.css';
import { lang, setLang, t, type Lang, type TK } from './i18n';
import { MOODS } from '../atmosphere/Presets';
import type { BlessingConfig } from '../config/config';
import type { Formation } from '../fx/Drones';
import type { Wish } from '../interaction/Wishes';

const I: Record<string, string> = {
  
  
  mood: '<path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/><circle cx="12" cy="12" r="3.6"/>', sound: '<path d="M9 18V6l10-2v11"/><circle cx="6.6" cy="18" r="2.4"/><circle cx="16.6" cy="15" r="2.4"/>', mute: '<path d="M9 18V6l10-2v11"/><circle cx="6.6" cy="18" r="2.4"/><circle cx="16.6" cy="15" r="2.4"/><path d="m3 3 18 18"/>', full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', panel: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>', prev: '<path d="m14 6-6 6 6 6"/>', next: '<path d="m10 6 6 6-6 6"/>', up: '<path d="m6 14 6-6 6 6"/>', down: '<path d="m6 10 6 6 6-6"/>', photo: '<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Z"/><path d="m4 4 16 16"/>',
};
const ic = (n: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const SW: Record<string, string> = { golden: 'radial-gradient(60% 70% at 70% 90%,#e39a3e,transparent),linear-gradient(#0a1a40,#2a3352)', aurora: 'linear-gradient(115deg,transparent 22%,#35f0a099 40%,#2fb8ff66 55%,transparent 72%),linear-gradient(#021620,#0b4a4e)', romance: 'radial-gradient(70% 70% at 30% 20%,#ffb0c0,transparent),linear-gradient(#4a2850,#a8627c)', midnight: 'radial-gradient(16% 26% at 76% 28%,#f2f6ff 60%,#9fb8ff55 70%,transparent),linear-gradient(#02040f,#12285a)', sunrise: 'radial-gradient(70% 60% at 50% 100%,#ffd49a,transparent),linear-gradient(#36589a,#e8976a)', festival: 'radial-gradient(22% 34% at 30% 34%,#ffb84d,transparent),radial-gradient(18% 28% at 72% 28%,#ff5a50,transparent),linear-gradient(#08091e,#262a58)' };

export interface Handlers {
  play(): void; film(): void; soft(v: boolean): void; tall(): void; light(): void; wishOpen(): void; wishSend(s: string): void; wishFind(i: number): void; wishDelete(i: number): void; tour(id?: string): void; tourStep(d: number): void; free(): void; home(): void; mood(id: string): void; sound(): void; full(): void; lang(): void; photo(on: boolean): void; skip(): void; speed(v: number): void;
  set(k: 'snow' | 'wind' | 'music' | 'amb' | 'sens' | 'move' | 'evolve' | 'fwAuto', v: number): void; pattern(i: number): void; firework(k: 'one' | 'show'): void; drones(f: Formation | 'all'): void; quality(q: string): void; personal(p: { recipient: string; sender: string; message: string[] }): boolean; shot(): void; reset(): void; sleigh(): void; meteor(): void; stick(x: number, y: number): void; liftBtn(v: number): void; click(): void;
}
export const LEVELS = [0.5, 1, 1.5, 2];

export class UI {
  private r: HTMLElement; private tipT = 0; private h!: Handlers; private cfg!: BlessingConfig; private wishes: () => Wish[] = () => []; private wishSaved: () => boolean = () => true;
  constructor() { this.r = document.createElement('div'); this.r.id = 'root'; document.body.append(this.r); }
  $ = <T extends HTMLElement = HTMLElement>(s: string) => this.r.querySelector<T>(s)!;

  mount(cfg: BlessingConfig, shots: { id: string; zh: string; en: string }[], h: Handlers, wishes: () => Wish[], saved: () => boolean) {
    this.h = h; this.cfg = cfg; this.wishes = wishes; this.wishSaved = saved; const T = (k: TK) => `<span data-t="${k}"></span>`, ico = (id: string, i: string, k: TK) => `<button class="ico" id="${id}" data-tl="${k}">${ic(i)}</button>`, rng = (k: string, l: TK, min: number, max: number, v: number, st = 0.05) => `<div class="f"><label for="r-${k}">${T(l)}</label><input type="range" id="r-${k}" data-r="${k}" min="${min}" max="${max}" step="${st}" value="${v}"><output></output></div>`, chip = (a: string, k: TK, p = '') => `<button class="chip" ${a} ${p}>${T(k)}</button>`;
    this.r.insertAdjacentHTML('beforeend', `
    <div class="ui" id="ui">
      <div id="home" class="fade off"><h1 data-c="titleEn"></h1><p data-c="subtitle"></p><div class="acts"><button class="go" data-a="play">${T('ride')}</button><button class="tx" data-a="light">${T('light')}</button><button class="tx" data-a="wishOpen">${T('wish')}</button><button class="tx" data-a="tour">${T('tour')}</button><button class="tx" data-a="free">${T('free')}</button><button class="tx" data-a="film">${T('film')}</button></div></div>
      <nav id="dock" class="fade off">${ico('b-mood', 'mood', 'mood')}${ico('b-sound', 'sound', 'sound')}${ico('b-full', 'full', 'full')}<button class="ico" id="b-lang" data-tl="lang"><span></span></button>${ico('b-panel', 'panel', 'panel')}</nav>
      <button id="skip" class="fade off"></button>
      <div id="bar" class="plate fade off"><button class="ico" data-step="-1" data-tl="prev">${ic('prev')}</button><div class="name"><span></span><i></i></div><button class="ico" data-step="1" data-tl="next">${ic('next')}</button><select id="s-speed" data-tl="speed">${LEVELS.map((v) => `<option value="${v}" ${v === 1 ? 'selected' : ''}>${v}×</option>`).join('')}</select><button class="ico" data-a="home" data-tl="exit">${ic('x')}</button></div>
      <div id="freehud" class="plate fade off"><span class="keys" data-th="keys"></span><button class="chip" data-a="home">${T('back')}</button></div>
      <div id="stick" class="fade off"><i></i></div><div id="lift" class="fade off"><button class="ico" data-lift="1" data-tl="up">${ic('up')}</button><button class="ico" data-lift="-1" data-tl="down">${ic('down')}</button></div>
      <div id="reel" class="fade off"><i></i>${T('filming')}<button class="chip" data-a="home">${T('cancel')}</button></div>
      <div id="moods"  class="plate fade off"><button class="ico x" data-x="moods" data-tl="close">${ic('x')}</button><div class="strip">${Object.entries(MOODS).map(([k, m]) => `<button class="mood" data-mood="${k}" style="background:${SW[k]}"><b data-zh="${m.zh}" data-en="${m.en}"></b><small data-zh="${m.sub}" data-en="${m.subEn}"></small></button>`).join('')}</div></div>
      <aside id="panel" class="plate fade off" aria-label="Controls"><header>${T('panel')}<button class="ico" data-x="panel" data-tl="close">${ic('x')}</button></header><div class="scroll">
        <section><h3>${T('camera')}</h3><div class="chips">${chip('data-a="home" data-m="home"', 'home')}${chip('data-a="tour" data-m="tour"', 'tour')}${chip('data-a="free" data-m="free"', 'free')}</div></section>
        <section><h3>${T('shots')}</h3><div class="chips">${shots.map((s) => `<button class="chip" data-shot="${s.id}" data-zh="${s.zh}" data-en="${s.en}"></button>`).join('')}</div></section>
        <section><h3>${T('speed')}</h3><div class="chips">${LEVELS.map((v) => `<button class="chip" data-speed="${v}" aria-pressed="${v === 1}">${v}×</button>`).join('')}</div>${rng('sens', 'sens', 0.3, 2, 1)}${rng('move', 'move', 0.3, 3, 1)}</section>
        <section><h3>${T('env')}</h3><div class="chips">${Object.entries(MOODS).map(([k, m]) => `<button class="chip" data-mood="${k}" data-zh="${m.zh}" data-en="${m.en}"></button>`).join('')}</div></section>
        <section><h3>${T('weather')}</h3>${rng('snow', 'snow', 0, 2, 1)}${rng('wind', 'wind', 0, 2.5, 1)}<div class="chips">${chip('data-tg="evolve"', 'evolve', 'aria-pressed="true"')}</div></section>
        <section><h3>${T('lights')}</h3><div class="chips">${[0, 1, 2, 3, 4, 5].map((i) => chip(`data-pat="${i}"`, ('p' + i) as TK)).join('')}</div></section>
        <section><h3>${T('fw')}</h3><div class="chips">${chip('data-fw="one"', 'fwOne')}${chip('data-fw="show"', 'fwShow')}${chip('data-tg="fwAuto"', 'fwAuto', 'aria-pressed="false"')}</div></section>
        <section><h3>${T('dr')}</h3><div class="chips">${chip('data-dr="all"', 'drAll')}${([['tree', 'fTree'], ['snowflake', 'fFlake'], ['heart', 'fHeart'], ['sleigh', 'fSleigh'], ['star', 'fStar']] as [string, TK][]).map(([a, k]) => chip(`data-dr="${a}"`, k)).join('')}<button class="chip" data-dr="en">MERRY CHRISTMAS</button><button class="chip" data-dr="zh">圣诞快乐</button>${chip('data-dr="name"', 'fName')}</div></section>
        <section><h3>${T('vol')}</h3>${rng('music', 'music', 0, 1, 0.7)}${rng('amb', 'amb', 0, 1, 0.6)}</section>
        <section><h3>${T('quality')}</h3><div class="chips">${['auto', 'ultra', 'high', 'balanced', 'mobile', 'low'].map((q) => chip(`data-q="${q}"`, q as TK, `aria-pressed="${q === 'auto'}"`)).join('')}</div><p class="note" id="fps"></p></section>
        <section><h3>${T('personal')}</h3><label class="l" for="p-to">${T('to')}</label><input class="txt" id="p-to" maxlength="24" autocomplete="off" data-ph="toPh"><label class="l" for="p-from">${T('from')}</label><input class="txt" id="p-from" maxlength="24" autocomplete="off" data-ph="fromPh"><label class="l" for="p-msg">${T('msg')}</label><textarea class="txt" id="p-msg" rows="4" maxlength="400"></textarea><button class="chip" id="p-save">${T('save')}</button></section>
        <section><h3>${T('other')}</h3><div class="chips">${chip('data-a="shot"', 'shot')}${chip('data-a="photo"', 'photo')}${chip('data-a="tall" data-v="1"', 'tall')}${chip('data-a="sleigh"', 'sleigh')}${chip('data-a="meteor"', 'meteor')}${chip('data-a="reset"', 'reset')}</div></section>
      </div></aside>
      <div id="after" class="fade off"><button class="go" data-a="home">${T('stay')}</button><button class="tx" data-a="light">${T('again')}</button></div>
    </div>
    <div id="halo"></div><div id="tip" class="plate fade off" role="status" aria-live="polite"></div>
    <div id="bless" class="fade off"><div><div class="to g"></div><div class="zh g"></div><div class="en g"></div><div class="m"></div><div class="by g"></div></div></div><canvas id="dust"></canvas>
    <div class="modal fade off" id="wish"><div class="box"><button type="button" class="ico x" data-x="wish" data-tl="close">${ic('x')}</button><h2>${T('wishT')}</h2><p class="note">${T('wishS')}</p><textarea class="txt" id="w-in" rows="3" maxlength="120" data-ph="wishPh" style="margin-top:16px"></textarea><p class="note" id="w-note"></p><div class="row"><button class="go" type="button" id="w-go">${T('send')}</button></div><ul class="list" id="w-list"></ul></div></div>
    <div class="modal fade off" id="letter"><div class="box"><button class="ico x" data-x="letter" data-tl="close">${ic('x')}</button><div id="l-in"></div></div></div>
    <div class="modal fade off" id="shot"><div class="box" style="width:min(820px,100%)"><button class="ico x" data-x="shot" data-tl="close">${ic('x')}</button><h2>${T('shotT')}</h2><img alt=""><p class="note">${T('shotNote')}</p><div class="row"><a class="go" id="dl" download="christmas.jpg" style="text-decoration:none">${T('dl')}</a></div></div></div>`);
    if (window.self !== window.top) this.$('#dl').hidden = true; // embedded pages may not start downloads; the note explains saving
    this.r.querySelectorAll('.modal').forEach((m) => m.setAttribute('role', 'dialog')); this.bind(); this.text(); this.fill();
  }
  private bind() {
    const h = this.h; this.r.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('#gate,#hud,.veil')) return; // the game screens look after themselves
      const b = (e.target as HTMLElement).closest<HTMLElement>('button,a'); if (!b) { if ((e.target as HTMLElement).classList.contains('modal')) this.hide((e.target as HTMLElement).id); return; } if (e.detail > 0) b.blur(); h.click(); const d = b.dataset;
      if (d.a === 'photo') h.photo(true); else if (d.a) (h as unknown as Record<string, () => void>)[d.a](); else if (d.x) this.hide(d.x); else if (d.mood) h.mood(d.mood); else if (d.shot) h.tour(d.shot); else if (d.speed) h.speed(+d.speed); else if (d.step) h.tourStep(+d.step); else if (d.pat) h.pattern(+d.pat); else if (d.fw) h.firework(d.fw as 'one'); else if (d.dr) h.drones(d.dr as 'all'); else if (d.q) { this.press('[data-q]', 'q', d.q); h.quality(d.q); } else if (d.tg) { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); h.set(d.tg as 'evolve', on ? 1 : 0); }
    });
    this.$('#b-mood').onclick = () => this.toggle('moods'); this.$('#b-panel').onclick = () => this.toggle('panel'); this.$('#b-sound').onclick = () => h.sound(); this.$('#b-full').onclick = () => h.full(); this.$('#b-lang').onclick = () => h.lang(); this.$('#skip').onclick = () => h.skip();
    this.$<HTMLSelectElement>('#s-speed').onchange = (e) => h.speed(+(e.target as HTMLSelectElement).value);
    this.r.querySelectorAll<HTMLInputElement>('[data-r]').forEach((i) => { const f = () => { const p = (+i.value - +i.min) / (+i.max - +i.min); i.style.setProperty('--v', p * 100 + '%'); i.parentElement!.querySelector('output')!.textContent = Math.round(+i.value * 100) + '%'; }; f(); i.oninput = () => { f(); h.set(i.dataset.r as 'snow', +i.value); }; i.addEventListener('sync', f); });
    this.$('#p-save').onclick = () => { const ok = h.personal({ recipient: this.$<HTMLInputElement>('#p-to').value.trim(), sender: this.$<HTMLInputElement>('#p-from').value.trim(), message: this.$<HTMLTextAreaElement>('#p-msg').value.split('\n').map((s) => s.trim()).filter(Boolean) }); this.tip(t(ok ? 'saved' : 'savedNo')); };
    const send = () => { const i = this.$<HTMLTextAreaElement>('#w-in'), s = i.value.trim(); if (!s) { i.focus(); return; } i.value = ''; this.hide('wish'); h.wishSend(s); }; this.$('#w-in').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } }); this.$('#w-go').onclick = send;
    this.$('#w-list').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const i = +b.dataset.i!; if (b.dataset.w === 'del') { h.wishDelete(i); this.wishList(); } else { this.hide('wish'); h.wishFind(i); } });
    const st = this.$('#stick'), k = st.firstElementChild as HTMLElement; const mv = (e: PointerEvent) => { const r = st.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } k.style.transform = `translate(${x * 36}px,${y * 36}px)`; h.stick(x, y); }, end = () => { k.style.transform = ''; h.stick(0, 0); }; st.onpointerdown = (e) => { st.setPointerCapture(e.pointerId); mv(e); }; st.onpointermove = (e) => { if (st.hasPointerCapture(e.pointerId)) mv(e); }; st.onpointerup = st.onpointercancel = end;
    this.r.querySelectorAll<HTMLElement>('[data-lift]').forEach((b) => { b.onpointerdown = (e) => { b.setPointerCapture(e.pointerId); h.liftBtn(+b.dataset.lift!); }; b.onpointerup = b.onpointercancel = () => h.liftBtn(0); });
  }
  /** Refresh every label in the current language. */
  text() {
    const L = lang(), c = this.cfg; document.documentElement.lang = L === 'zh' ? 'zh-CN' : 'en'; document.documentElement.setAttribute('lang', L === 'zh' ? 'zh' : 'en'); this.r.querySelectorAll<HTMLElement>('[data-t]').forEach((e) => (e.textContent = t(e.dataset.t as TK))); this.r.querySelectorAll<HTMLElement>('[data-th]').forEach((e) => (e.innerHTML = t(e.dataset.th as TK))); this.r.querySelectorAll<HTMLElement>('[data-tl]').forEach((e) => { e.title = t(e.dataset.tl as TK); e.setAttribute('aria-label', e.title); }); this.r.querySelectorAll<HTMLInputElement>('[data-ph]').forEach((e) => (e.placeholder = t(e.dataset.ph as TK))); this.r.querySelectorAll<HTMLElement>('[data-zh]').forEach((e) => (e.textContent = e.dataset[L]!));
    if (c) { this.$('[data-c=titleEn]').textContent = c.titleEn; this.$('[data-c=subtitle]').textContent = L === 'zh' ? c.subtitle : c.subtitleEn; this.$('#b-lang span').textContent = L === 'zh' ? 'EN' : '中'; }
  }
  fill() { const c = this.cfg; this.$<HTMLInputElement>('#p-to').value = c.recipient; this.$<HTMLInputElement>('#p-from').value = c.sender; this.$<HTMLTextAreaElement>('#p-msg').value = (lang() === 'zh' ? c.message : c.messageEn).join('\n'); }
  switchLang(l: Lang) { setLang(l); this.text(); this.fill(); }
  press(sel: string, key: string, v: string) { this.r.querySelectorAll<HTMLElement>(sel).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[key] === v))); }
  setRange(k: string, v: number) { const i = this.$<HTMLInputElement>('#r-' + k); i.value = String(v); i.dispatchEvent(new Event('sync')); }
  setToggle(k: string, on: boolean) { this.$(`[data-tg=${k}]`).setAttribute('aria-pressed', String(on)); }
  show(id: string) { const e = this.$('#' + id); e.classList.remove('off'); if (id === 'wish') { this.wishList(); setTimeout(() => this.$('#w-in').focus({ preventScroll: true }), 80); } if (id === 'moods') this.hide('panel'); if (id === 'panel') this.hide('moods'); this.tipOff(); this.sync(); }
  hide(id: string) { const e = this.$('#' + id); if (e.contains(document.activeElement)) (document.activeElement as HTMLElement).blur(); e.classList.add('off'); this.sync(); }
  isOpen(id: string) { return !this.$('#' + id).classList.contains('off'); }
  toggle(id: string) { this.isOpen(id) ? this.hide(id) : this.show(id); }
  private sync() { const home = this.$('#home'), free = this.$('#freehud'), m = this.isOpen('moods'); if (home.dataset.on === '1') home.classList.toggle('off', m); if (free.dataset.on === '1') free.classList.toggle('off', m); this.$('#b-mood')?.setAttribute('aria-pressed', String(m)); this.$('#b-panel')?.setAttribute('aria-pressed', String(this.isOpen('panel'))); }
  /** Which cluster of controls is visible. */
  mode(m: 'intro' | 'home' | 'tour' | 'free' | 'ceremony' | 'after' | 'watch' | 'rush', touch: boolean) { document.body.dataset.mode = m;
    const v = (id: string, on: boolean) => { const e = this.$('#' + id); e.dataset.on = on ? '1' : '0'; e.classList.toggle('off', !on); }; v('home', m === 'home'); v('dock', m !== 'intro' && m !== 'ceremony' && m !== 'rush'); v('skip', m === 'intro' || m === 'ceremony' || m === 'watch'); this.$('#skip').textContent = t(m === 'intro' ? 'skip' : m === 'watch' ? 'back' : 'skipC'); v('bar', m === 'tour'); v('freehud', m === 'free'); v('stick', m === 'free' && touch); v('lift', m === 'free' && touch); v('after', m === 'after'); if (m === 'intro' || m === 'ceremony') { this.hide('panel'); this.hide('moods'); this.$('#dock').classList.add('off'); } this.press('[data-m]', 'm', m); this.sync();
  }
  caption(s: string, k: number) { const n = this.$('#bar .name span'); if (n.textContent !== s) n.textContent = s; this.$('#bar .name i').style.setProperty('--k', (k * 100).toFixed(1) + '%'); }
  tip(s: string, sec = 4.6) { const e = this.$('#tip'); clearTimeout(this.tipT); e.textContent = s; e.classList.remove('off'); this.tipT = window.setTimeout(() => e.classList.add('off'), sec * 1000); }
  tipOff() { clearTimeout(this.tipT); this.$('#tip').classList.add('off'); }
  halo(x: number, y: number, on: boolean) { const h = this.$('#halo'); h.classList.toggle('on', on); if (on) h.style.transform = `translate(${x}px,${y}px)`; }
  letter(s: string) { this.$('#l-in').textContent = s; this.show('letter'); }
  picture(url: string) { this.$<HTMLImageElement>('#shot img').src = url; this.$<HTMLAnchorElement>('#dl').href = url; this.show('shot'); }
  sound(on: boolean) { const b = this.$('#b-sound'); b.innerHTML = ic(on ? 'sound' : 'mute'); b.setAttribute('aria-pressed', String(on)); }
  fps(s: string) { this.$('#fps').textContent = s; }
  private wishList() { const l = this.$('#w-list'), w = this.wishes(); l.innerHTML = ''; l.hidden = !w.length; w.map((x, i) => ({ x, i })).reverse().forEach(({ x, i }) => { const li = document.createElement('li'), s = document.createElement('span'); s.textContent = x.text; li.append(s); for (const [k, a] of [['find', 'find'], ['del', 'del']] as [TK, string][]) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t(k); b.dataset.w = a; b.dataset.i = String(i); li.append(b); } l.append(li); }); this.$('#w-note').textContent = t(this.wishSaved() ? 'wishLocal' : 'wishLocalNo'); }

  reel(on: boolean) { if (!this.h) return; document.body.classList.toggle('reel', on); this.$('#reel').classList.toggle('off', !on); }
  canFilm(ok: boolean) { this.$('[data-a=film]').hidden = !ok; }

  /* ---------- the blessing: gold dust gathers into words ---------- */
  private dustRun = 0;
  bless() {
    const c = this.cfg, L = lang(), B = this.$('#bless'), set = (s: string, x: string) => { const e = B.querySelector<HTMLElement>(s)!; e.textContent = x; e.hidden = !x; e.classList.remove('in'); return e; };
    const to = set('.to', c.recipient ? t('dear') + c.recipient : ''), zh = set('.zh', c.title), en = set('.en', c.titleEn), by = set('.by', c.sender ? '— ' + c.sender : ''), m = B.querySelector<HTMLElement>('.m')!; m.innerHTML = ''; const lines = (L === 'zh' ? c.message : c.messageEn).map((s) => { const d = document.createElement('div'); d.className = 'g'; d.textContent = s; m.append(d); return d; });
    B.classList.remove('off'); const seq: [HTMLElement, number][] = [[to, 0.2], [zh, 0.7], [en, 2.4], ...lines.map((l, i) => [l, 4.0 + i * 1.25] as [HTMLElement, number]), [by, 4.4 + lines.length * 1.25]]; const run = ++this.dustRun; this.gather(seq.filter(([e]) => !e.hidden), run); for (const [e, d] of seq) setTimeout(() => { if (run === this.dustRun) e.classList.add('in'); }, (d + 1.35) * 1000); return (5.6 + lines.length * 1.25) * 1000;
  }
  unbless() { this.dustRun++; this.$('#bless').classList.add('off'); }
  private gather(seq: [HTMLElement, number][], run: number) {
    const cv = this.$<HTMLCanvasElement>('#dust'), W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio, 1.5); cv.width = W * dpr; cv.height = H * dpr; const g = cv.getContext('2d')!; g.scale(dpr, dpr); type P = { x: number; y: number; x0: number; y0: number; a: number; d: number; s: number; w: number }; const ps: P[] = [];
    for (const [el, d] of seq) { const r = el.getBoundingClientRect(), cs = getComputedStyle(el), o = document.createElement('canvas'); o.width = Math.ceil(r.width); o.height = Math.ceil(r.height); if (!o.width || !o.height) continue; const q = o.getContext('2d', { willReadFrequently: true })!; q.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; try { (q as unknown as { letterSpacing: string }).letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing; } catch { /* older browsers */ } q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = '#fff'; q.fillText(el.textContent!, o.width / 2, o.height / 2); const D = q.getImageData(0, 0, o.width, o.height).data, big = parseFloat(cs.fontSize) > 40, st = big ? 4 : 3; const pts: [number, number][] = []; for (let y = 0; y < o.height; y += st) for (let x = 0; x < o.width; x += st) if (D[(y * o.width + x) * 4 + 3] > 110) pts.push([x, y]); const cap = big ? 1500 : 420, kf = Math.min(1, cap / pts.length); for (const [x, y] of pts) if (Math.random() < kf) { const a = Math.random() * 6.28, R = 90 + Math.random() * Math.max(W, H) * 0.42; ps.push({ x: r.left + x, y: r.top + y, x0: r.left + x + Math.cos(a) * R, y0: r.top + y + Math.sin(a) * R * 0.6 + 120, a: (Math.random() - 0.5) * 2.4, d: d + Math.random() * 0.55, s: 0.6 + Math.random() * 1.5, w: Math.random() * 6.28 }); } }
    const sp = document.createElement('canvas'); sp.width = sp.height = 32; const s = sp.getContext('2d')!, gr = s.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, '#fffbe8'); gr.addColorStop(0.2, 'rgba(255,216,140,.95)'); gr.addColorStop(1, 'rgba(255,170,70,0)'); s.fillStyle = gr; s.fillRect(0, 0, 32, 32); const t0 = performance.now(), end = Math.max(...ps.map((p) => p.d)) + 3.4;
    const step = () => { const T = (performance.now() - t0) / 1000; g.clearRect(0, 0, W, H); if (run !== this.dustRun || T > end) return; g.globalCompositeOperation = 'lighter'; for (const p of ps) { const k = (T - p.d) / 1.5; if (k < 0 || k > 2) continue; const e = k < 1 ? 1 - Math.pow(1 - k, 3) : 1, dx = p.x0 - p.x, dy = p.y0 - p.y, a = p.a * (1 - e), c = Math.cos(a), n = Math.sin(a), q = 1 - e; const x = p.x + (dx * c - dy * n) * q, y = p.y + (dx * n + dy * c) * q - (k > 1 ? (k - 1) * 14 : 0); g.globalAlpha = (k < 1 ? Math.min(1, k * 4) : Math.pow(2 - k, 2)) * (0.55 + 0.45 * Math.sin(T * 7 + p.w)); const z = p.s * (k < 1 ? 4.2 : 3.4); g.drawImage(sp, x - z, y - z, z * 2, z * 2); } g.globalAlpha = 1; requestAnimationFrame(step); }; requestAnimationFrame(step);
  }

  /* ---------- loading: a line of light is drawn, and somebody rides down it ---------- */
  private load!: HTMLElement;
  loading() {
    document.querySelector('#boot')?.remove();
    const e = (this.load = document.createElement('div')); e.id = 'load'; e.className = 'fade'; const d = 'M4 40C60 6 96 14 128 58S208 118 252 74 316 22 356 62s78 62 140 30'; e.innerHTML = `<div class="c"><svg viewBox="0 0 500 124" role="progressbar" aria-valuemin="0" aria-valuemax="100"><path d="${d}"/><path class="on" d="${d}"/><g><circle r="5.500"/></g></svg><p></p></div>`; this.r.append(e); e.querySelector('p')!.textContent = t('loading'); const p = e.querySelector<SVGPathElement>('.on')!; this.len = p.getTotalLength(); p.style.strokeDasharray = String(this.len); this.progress(0);
  }
  private len = 0;
  progress(p: number) { const o = this.load.querySelector<SVGPathElement>('.on')!, q = o.getPointAtLength(this.len * p); o.style.strokeDashoffset = String(this.len * (1 - p)); this.load.querySelector<SVGGElement>('g')!.style.transform = `translate(${q.x}px,${q.y}px)`; this.load.querySelector('svg')!.setAttribute('aria-valuenow', String(Math.round(p * 100))); }
  unload() { const L = this.load; L.classList.add('off'); setTimeout(() => L.remove(), 1200); }
  wait(on: boolean) { document.body.classList.toggle('wait', on); }
  fail() { if (!this.load) this.loading(); this.load.querySelector('p')!.textContent = t('err'); this.load.querySelector('p')!.id = 'err'; this.load.querySelector('svg')!.remove(); this.r.append(this.load); this.load.classList.remove('off'); }
}
