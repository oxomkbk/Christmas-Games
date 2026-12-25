/** Personalisation. Edit public/blessing.config.json: no rebuild needed. */
export interface BlessingConfig {
  recipient: string; sender: string; title: string; titleEn: string; subtitle: string; subtitleEn: string; message: string[]; messageEn: string[]; ornamentBlessings: { zh: string; en: string }[]; letter: { zh: string; en: string }; startMood: string; language: 'zh' | 'en';
}
export const defaults: BlessingConfig = {
  recipient: '', sender: '', title: '圣诞快乐', titleEn: 'Merry Christmas', subtitle: '愿所有美好，如雪而至', subtitleEn: 'May all good things arrive like snow',
  message: ['愿这个冬天，有人陪你看雪，', '有人陪你等灯亮。', '愿你所期待的美好，', '都在不经意间如约而至。'],
  messageEn: ['This winter, may someone watch the snow with you,', 'and wait beside you for the lights.', 'May everything you have been hoping for', 'find its way to you when you least expect it.'],
  ornamentBlessings: [
    { zh: '愿你的每一天，都有一盏灯为你留着。', en: 'May there always be a light left on for you.' }, { zh: '愿岁月温柔，待你如初雪。', en: 'May the years be gentle with you, like first snow.' }, { zh: '愿你走过的路，都落满星光。', en: 'May every road you walk be dusted with stars.' },
    { zh: '愿你所爱之人，皆在身旁。', en: 'May the people you love be close by.' }, { zh: '愿你眼里有光，心中有暖。', en: 'May there be light in your eyes and warmth in your heart.' }, { zh: '愿所有的等待，都值得。', en: 'May everything you waited for be worth it.' },
    { zh: '愿你被这个世界，温柔以待。', en: 'May the world be kind to you.' }, { zh: '愿快乐像雪花一样，悄悄落满肩头。', en: 'May joy settle on your shoulders, quietly, like snow.' }, { zh: '愿新的一年，不慌不忙，万事顺遂。', en: 'May the new year come unhurried, and go well.' },
    { zh: '愿你永远保有拆礼物时的那份欢喜。', en: 'May you never lose the joy of opening a gift.' }, { zh: '愿你睡得安稳，醒来有人问早安。', en: 'May you sleep soundly and wake to a good morning.' }, { zh: '愿你想念的人，也正在想念你。', en: 'May the one you miss be missing you too.' },
  ],
  letter: { zh: '亲爱的你：\n\n炉火正旺，猫已经睡着了。窗外的雪落得很轻，像是怕惊动了谁。\n\n我想把这一整座小镇的灯光都寄给你。若你今夜有些疲惫，就在这里坐一会儿吧。茶还是热的。\n\n圣诞快乐。', en: 'Dear you,\n\nThe fire is burning well and the cat has fallen asleep. The snow outside is coming down so softly, as if it were afraid of waking someone.\n\nI would like to send you every light in this little town. If you are tired tonight, sit here for a while. The tea is still hot.\n\nMerry Christmas.' },
  startMood: 'golden', language: 'zh',
};
const LS = 'xmas.personal';
export async function loadConfig(): Promise<BlessingConfig> {
  let c: BlessingConfig = { ...defaults };
  try { const r = await fetch('./blessing.config.json', { cache: 'no-cache' }); if (r.ok) c = { ...c, ...clean(await r.json()) }; } catch { /* built-in defaults are complete */ }
  try { const s = localStorage.getItem(LS); if (s) c = { ...c, ...clean(JSON.parse(s)) }; } catch { /* storage may be unavailable */ }
  const q = new URLSearchParams(location.search); if (q.get('to')) c.recipient = q.get('to')!.slice(0, 24); if (q.get('from')) c.sender = q.get('from')!.slice(0, 24); return c;
}
/** Keep only fields of the right type, so a typo in the file can never break the page. */
function clean(o: unknown): Partial<BlessingConfig> { const r: Record<string, unknown> = {}; if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { const d = (defaults as unknown as Record<string, unknown>)[k]; if (d !== undefined && typeof d === typeof v && Array.isArray(d) === Array.isArray(v) && (!Array.isArray(v) || v.length)) r[k] = v; } return r as Partial<BlessingConfig>; }
export function savePersonal(p: Partial<BlessingConfig>) { try { localStorage.setItem(LS, JSON.stringify(p)); return true; } catch { return false; } }
export function clearPersonal() { try { localStorage.removeItem(LS); } catch { /* ignore */ } }
