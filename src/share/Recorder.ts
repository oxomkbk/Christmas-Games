/** Films the canvas and the sound into one file, inside the browser. Nothing is uploaded. */
const TYPES = ['video/mp4;codecs="avc1.640028,mp4a.40.2"', 'video/mp4;codecs="avc1.42E01E,mp4a.40.2"', 'video/mp4', 'video/webm;codecs="vp9,opus"', 'video/webm;codecs="vp8,opus"', 'video/webm'];
export class Recorder {
  private r: MediaRecorder | null = null; private parts: Blob[] = []; type = '';
  static ok() { return typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream && !!TYPES.find((t) => MediaRecorder.isTypeSupported(t)); }
  start(c: HTMLCanvasElement, audio: MediaStream | null, mbps = 14) {
    const v = c.captureStream(60), s = new MediaStream([...v.getVideoTracks(), ...(audio?.getAudioTracks() ?? [])]); const t = TYPES.find((q) => MediaRecorder.isTypeSupported(q)) ?? ''; this.parts = []; this.type = t.split(';')[0]; this.r = new MediaRecorder(s, { mimeType: t, videoBitsPerSecond: mbps * 1e6, audioBitsPerSecond: 192000 }); this.r.ondataavailable = (e) => { if (e.data.size) this.parts.push(e.data); }; this.r.start(1000);
  }
  get on() { return !!this.r && this.r.state !== 'inactive'; }
  stop(): Promise<Blob | null> { return new Promise((ok) => { const r = this.r; if (!r || r.state === 'inactive') return ok(null); r.onstop = () => { r.stream.getVideoTracks().forEach((t) => t.stop()); this.r = null; ok(this.parts.length ? new Blob(this.parts, { type: this.type }) : null); }; r.stop(); }); }
  get ext() { return this.type.includes('mp4') ? 'mp4' : 'webm'; }
}

type Save = (o: { filename: string; data: Blob }) => Promise<unknown>;
let bridge: Promise<Save | null> | null = null;
/** Hosts that sandbox the page offer their own save dialog; everywhere else an ordinary download is used. */
export function saver() { return (bridge ??= (async () => { const c = (window as unknown as { claude?: { use?: (n: string) => Promise<{ save: Save } | null> } }).claude; if (!c?.use) return null; try { const d = await c.use('downloads'); return d ? (q) => d.save(q) : null; } catch { return null; } })()); }
/** 'saved', 'no' when the visitor declined, 'fail' when this place cannot save files. */
export async function saveFile(data: Blob, filename: string): Promise<'saved' | 'no' | 'fail'> {
  const embedded = window.self !== window.top; if (embedded || (window as unknown as { claude?: unknown }).claude) { const f = await Promise.race([saver(), new Promise<null>((r) => setTimeout(() => r(null), 8000))]); if (f) { try { await f({ filename, data }); return 'saved'; } catch (e) { return (e as { code?: string }).code === 'declined' ? 'no' : 'fail'; } } if (embedded) return 'fail'; }
  const u = URL.createObjectURL(data), a = document.createElement('a'); a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return 'saved';
}
