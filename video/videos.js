// Kinwell 示範影片（第一版）：匯入影片清單檔或貼 YouTube 網址 → 依每位家人的病史和運動限制推薦 → 按「播放」才載入 YouTube 官方內嵌播放器（隱私強化模式）
// 安全：只存 11 碼影片代碼和限長的文字（不認得的欄位丟掉）；網址一律在這裡用影片代碼自己組，匯入檔裡的網址只拿來取影片代碼；文字進畫面一律 esc()
//       YouTube 的程式只在獨立框架（iframe）裡跑，讀不到 App 的健康資料；播放器網址只帶影片代碼和開始秒數；按「播放」之前不連 YouTube（縮圖預設不載入）
//       不能關掉網站來源（Referer）：YouTube 拿不到來源會顯示「錯誤 153」播不出來，所以 iframe 用 strict-origin-when-cross-origin（只送網域，不送網址路徑）
// 用 App（index.html）的共用函式與資料：S、obj、esc、$、openSheet、sheetHead、toast、shareJSON、ymd、me、fitPlan、condKeys、rehabMine、renderFit、ANX、REHAB、VO、APP_IDS
export const MAXB = 512 * 1024, MAXN = 500;
const RID = /^[A-Za-z0-9_-]{11}$/, own = o => k => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);

// 主題：名稱、分組、對到 App 的哪個復健主題（REHAB 的代號；L: 開頭＝「運動狀況」勾的不適部位）
const TOPICS = {
  walk: ['走路與有氧', '走路・生活', []], core: ['核心與呼吸', '健身', []], abs: ['腹肌訓練', '健身', []],
  dra: ['產後腹直肌分離', '產後', []], postpartum: ['產後修復', '產後', []],
  neck: ['肩頸僵硬・頸痛', '頸肩', ['neck']], cspine: ['頸椎壓迫', '頸肩', ['neck']], posture: ['圓肩駝背', '頸肩', ['neck']],
  impinge: ['肩夾擠', '肩膀', ['L:shoulder']], rc: ['旋轉肌袖', '肩膀', ['L:shoulder']], frozen: ['五十肩', '肩膀', ['frozen']],
  elbow: ['網球肘（手肘外側）', '手肘手腕', ['elbow']], golfer: ['高爾夫球肘（手肘內側）', '手肘手腕', []], cts: ['腕隧道症候群', '手肘手腕', []],
  dq: ['媽媽手', '手肘手腕', []], trigger: ['板機指', '手肘手腕', []],
  disc: ['椎間盤突出・坐骨神經痛', '腰背', ['disc']], lbp: ['下背痛', '腰背', ['L:back']],
  hip: ['髖部（彈響髖、髖屈肌）', '髖', []], fai: ['髖關節夾擠', '髖', []], piriformis: ['梨狀肌', '髖', []], glute: ['臀肌訓練', '髖', []],
  kneeoa: ['退化性膝關節炎', '膝', ['kneeoa']], knee: ['膝蓋痛・膝蓋卡卡', '膝', ['L:knee']], ptend: ['髕骨肌腱炎（跳躍膝）', '膝', ['L:knee']],
  pfps: ['髕股疼痛（跑者膝）', '膝', ['L:knee']], itb: ['髂脛束症候群', '膝', ['L:knee']],
  mtss: ['脛前痛（脛骨內側壓力症候群）', '小腿', []], cecs: ['小腿前側緊繃痛（慢性腔室症候群）', '小腿', []],
  achilles: ['阿基里斯腱', '足踝', ['achilles']], sprain: ['腳踝扭傷', '足踝', ['L:ankle']], flatfoot: ['扁平足・足弓', '足踝', ['L:ankle']], pf: ['足底筋膜炎', '足踝', ['pf']],
  misc: ['未分類', '其他', []]
};
const GROUPS = ['走路・生活', '健身', '產後', '頸肩', '肩膀', '手肘手腕', '腰背', '髖', '膝', '小腿', '足踝', '其他'], GEN = ['walk', 'core'];
// 「不建議」「要注意」用的代號：跟 App 算運動課表的限制同一套（fitPlan 的 F＋病史 condKeys）
const KEYS = { preg: '懷孕中', post: '產後 12 週內', osteo: '骨質疏鬆', back: '下背痛／椎間盤突出', shoulder: '肩膀不適／五十肩', knee: '膝蓋不適', ankle: '腳踝／足底／跟腱不適',
  heart: '心臟病史', cvr: '冠狀動脈鈣化或中風病史', bp2: '血壓 ≥160/100', old: '65 歲以上', htn: '高血壓', glaucoma: '青光眼', obese: 'BMI ≥30', asthma: '氣喘', new: '運動新手' };
const LBL = { ...KEYS, post: '產後 12 週內（App 還不知道生產日期，請自己確認）', adv: '進階動作（65 歲以上或運動新手先練入門）' };
const LANG = { 'zh-TW': '中文（台灣）', 'zh-HK': '中文（香港，可能是粵語）', 'zh-CN': '中文（簡體）', ja: '日文', en: '英文', '無講解': '無講解（音樂）' };
const LS = { 'zh-TW': '中文', 'zh-HK': '香港', 'zh-CN': '簡體', ja: '日文', en: '英文', '無講解': '無講解' };
const TYPES = ['跟練', '教學', '衛教', '自我檢測', '計時'], LEVELS = ['入門', '中階', '進階'], SRCS = ['醫師', '物理治療師', '醫院', '教練', '媒體', '新聞', '其他'];
// 就醫警訊：App 內建（不吃匯入檔的文字，避免匯入檔漏掉或改掉）
const RF = {
  heart: ['心臟', '運動中胸痛、胸悶、異常喘、頭暈或心悸 → 立刻停下；5 分鐘沒好轉打 119'],
  neck: ['頸部', '手變笨拙（扣釦子、寫字變困難）、走路不穩、雙手麻 → 盡快看神經內科或神經外科（可能壓迫到脊髓）', '轉頭或仰頭時頭暈、看東西重影、說話不清 → 立刻停止並就醫'],
  back: ['腰背', '大小便失禁或解不出來、肛門會陰（坐墊區）麻木、雙腳無力 → 立刻掛急診（可能是馬尾症候群）', '腳越來越沒力、麻的範圍越來越大 → 盡快就醫', '發燒、體重莫名減輕、有癌症病史、晚上痛到醒 → 先就醫'],
  shoulder: ['肩膀', '跌倒或拉扯後突然抬不起手 → 2 到 3 週內看骨科（急性旋轉肌撕裂早修補效果較好）', '肩膀或手臂痛，又胸悶、冒冷汗 → 可能是心臟問題，打 119'],
  hand: ['手', '手指麻到握不住東西、大拇指根部肌肉變瘦 → 看復健科或神經內科（可能要做神經傳導檢查）', '手指卡住扳不開，或紅腫發熱 → 就醫'],
  hip: ['髖部', '跌倒後髖部痛、不能走（尤其長輩）→ 急診（可能骨折）', '髖部或鼠蹊部痛又發燒 → 就醫'],
  sciatica: ['坐骨神經', '腿麻、痛到小腿或腳：先看復健科或骨科，排除腰椎神經壓迫，不要自己認定是梨狀肌', '大小便異常、會陰麻、雙腳無力 → 急診'],
  knee: ['膝蓋', '膝蓋真的卡住伸不直、受傷後馬上腫起來、無法踩地 → 就醫（可能是半月板或韌帶）', '膝蓋紅腫發熱或發燒 → 就醫'],
  shin: ['小腿', '脛骨上單一點壓痛、休息也痛、晚上痛 → 先就醫，排除疲勞性骨折', '受傷或劇烈運動後小腿劇痛、腫脹緊繃、拉動腳趾更痛、發麻 → 急診（急性腔室症候群）', '單側小腿腫、痛、發熱 → 盡快就醫（可能是深部靜脈栓塞）'],
  ankle: ['腳踝', '扭傷後走不到 4 步，或腳踝骨後緣、腳背外側骨頭壓痛 → 照 X 光（可能骨折）', '聽到「啪」一聲後小腿無力、踮不起腳 → 盡快看骨科（可能阿基里斯腱斷裂）'],
  foot: ['腳', '外傷後不能踩地、腳跟腫脹瘀青、麻木、晚上痛醒、發燒、兩腳同時痛 → 先就醫', '有糖尿病的人腳有傷口、變色或麻木 → 不要赤腳練，先給醫師看'],
  postpartum: ['產後', '陰道大量出血、發燒、傷口紅腫流膿 → 就醫', '單側小腿腫痛、突然胸痛或喘 → 急診（可能是血栓）', '漏尿、下墜感、陰道有東西要掉出來 → 先停，找婦產科或骨盆底物理治療師', '做動作時肚子中線隆起像帳篷、肚臍有凸包 → 退回上一階，請醫師檢查有沒有疝氣']
};
const PAINT = '痛感 0–3 分（滿分 10）可以照做；4–5 分減少次數或幅度；6 分以上或發麻、無力就停。隔天早上比前一天更痛，就退回上一階。';

// ── 清洗：字串去掉控制字元與雙向文字控制字元、限長（不切斷表情符號）；陣列只留認得的代號
const str = (v, n) => typeof v === 'string' ? [...v.replace(/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, n).join('') : '';
const pick = (a, ok, n) => [...new Set((Array.isArray(a) ? a : []).filter(ok))].slice(0, n);
const secs = t => { t = String(t || ''); if (/^\d+$/.test(t)) return Math.min(36000, +t); const m = t.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/); return m ? Math.min(36000, (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0)) : 0 };
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
// 認得的網址：youtube.com/watch?v=、youtu.be/、/shorts/、/embed/、/live/、m.／music.youtube.com、youtube-nocookie.com；開始時間 t=90、t=1m30s、start=90
export function idOf(u) {
  let x; try { x = new URL(String(u ?? '').trim()) } catch (e) { return null }
  if (!/^https?:$/.test(x.protocol)) return null;
  const h = x.hostname.toLowerCase().replace(/^(www|m|music)\./, ''), p = x.pathname.split('/').filter(Boolean); let id = null, short = false;
  if (h === 'youtu.be') id = p[0];
  else if (h === 'youtube.com' || h === 'youtube-nocookie.com') { if (p[0] === 'watch') id = x.searchParams.get('v'); else if (['shorts', 'embed', 'live', 'v'].includes(p[0])) { id = p[1]; short = p[0] === 'shorts' } }
  if (!id || !RID.test(id)) return null;
  return { id, short, start: secs(x.searchParams.get('t') || x.searchParams.get('start') || (x.hash.match(/t=([0-9hms]+)/) || [])[1]) };
}
const URLRE = /(?:https?:\/\/)?(?:(?:www|m|music)\.)?(?:youtube(?:-nocookie)?\.com|youtu\.be)\/[^\s"'<>()（）[\]【】「」『』，。、；]+/gi;
// 行尾的空白、冒號、分隔線一個一個往回刪：/[…]+$/ 遇到中間一長串空白，每個位置都要重掃一次（8 萬字 Node 實測 3.4 秒；iPhone Safari 的引擎沒有回溯保護）
const rtrim = s => { let i = s.length; while (i && /[\s:：｜|\-–—]/.test(s[i - 1])) i--; return s.slice(0, i) };
const lab = s => str(rtrim(s.replace(URLRE, ' ').replace(/[[\]()（）【】「」<>*_`]/g, ' ').replace(/^[\s\-–—•・#>+]*(?:\d+\s*[.、)）]\s*)?/, '')), 40);
// 一段文字（例如 AI 給的影片清單）→ 裡面每支 YouTube 影片（名稱取同一行網址前後的文字，沒有就取上一行）
export function fromText(txt) {
  const out = [], seen = new Set(); let bad = 0, prev = '';
  for (const ln of String(txt ?? '').slice(0, MAXB).split(/\r?\n/)) {
    const urls = ln.match(URLRE) || [], here = lab(ln);
    for (const u of urls) { const r = idOf(/^https?:/i.test(u) ? u : 'https://' + u); if (!r) { bad++; continue } if (seen.has(r.id)) continue; seen.add(r.id); out.push({ ...r, name: here || prev }) }
    if (!urls.length && ln.trim()) prev = here;
  }
  return { list: out, bad };
}
function clean(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return { why: '不是影片資料' };
  let id = typeof x.id === 'string' ? x.id.trim() : '', sh = x.short === true, st = x.start;
  if (!RID.test(id)) { const r = idOf(x.url ?? x.link ?? x.id); if (!r) return { why: '影片代碼不對（要 11 碼，或是 YouTube 單支影片的網址）' }; id = r.id; sh = sh || r.short; if (st == null) st = r.start }
  const tp = pick(x.topics, own(TOPICS), 5);
  return { v: { id, name: str(x.name, 40) || str(x.title, 40) || '未命名影片', title: str(x.title, 120), channel: str(x.channel, 60), lang: own(LANG)(x.lang) ? x.lang : '',
    type: TYPES.includes(x.type) ? x.type : '', level: LEVELS.includes(x.level) ? x.level : '', topics: tp.length ? tp : ['misc'], moves: pick(x.moves, own(ANX), 6), cand: pick(x.cand, own(ANX), 6),
    stage: str(x.stage, 80), start: Math.min(36000, Math.max(0, Math.floor(+st) || 0)), avoid: pick(x.avoid, own(KEYS), 12), caution: pick(x.caution, own(KEYS), 12),
    warn: str(x.warn, 200), note: str(x.note, 200), redflags: pick(x.redflags, own(RF), 8), src: SRCS.includes(x.src) ? x.src : '', grade: str(x.grade, 40),
    checked: /^\d{4}-\d{2}-\d{2}$/.test(String(x.checked)) ? x.checked : '', short: sh } };
}
export function fromFile(d) {
  const A = Array.isArray(d?.videos) ? d.videos : [], out = [], skip = [], seen = new Set();
  A.slice(0, MAXN).forEach((x, i) => { const r = clean(x); if (!r.v) skip.push(`第 ${i + 1} 筆：${r.why}`); else if (seen.has(r.v.id)) skip.push(`第 ${i + 1} 筆「${r.v.name}」：跟前面重複`); else { seen.add(r.v.id); out.push(r.v) } });
  if (A.length > MAXN) skip.push(`檔案有 ${A.length} 支，超過上限 ${MAXN} 支：後面 ${A.length - MAXN} 支沒有匯入`);
  return { out, skip, ok: Array.isArray(d?.videos) };
}
// ── 存放：nc_vid（存在這支手機；也放進完整備份）。讀出來再清洗一次，手動改壞的也不會被當成程式或網址
export const load = () => { const v = obj(S.get('vid', null)).videos; return Array.isArray(v) ? v.slice(0, MAXN).map(x => clean(x).v).filter(Boolean) : [] };
// 整份清單上限 512 KB（字數）：localStorage 跟健康資料共用約 5 MB，影片清單不能把健康資料擠掉
const save = L => { const d = { v: 1, t: ymd(new Date()), videos: L }; if (JSON.stringify(d).length > MAXB) { toast('影片清單太大（超過 512 KB），沒有存：請少匯入幾支，或先清空舊的清單'); return false } return S.set('vid', d) };
function merge(L, add, upd) { const by = new Map(L.map(v => [v.id, v])); let n = 0, u = 0, full = 0;
  for (const v of add) { if (by.has(v.id)) { if (upd) { by.set(v.id, v); u++ } } else if (by.size < MAXN) { by.set(v.id, v); n++ } else full++ }
  return { L: [...by.values()], n, u, full } }
const thumbOn = () => !!S.get('vidThumb', false);
const embed = v => RID.test(v.id) ? `https://www.youtube-nocookie.com/embed/${v.id}?rel=0&playsinline=1&hl=zh-TW&autoplay=1${v.start ? '&start=' + v.start : ''}` : 'about:blank';
const watch = v => RID.test(v.id) ? `https://www.youtube.com/watch?v=${v.id}${v.start ? `&t=${v.start}s` : ''}` : '#';

// ── 依家人狀況：不建議（avoid 對到）／要注意（caution 對到）／有關（主題或動作對到這位家人的復健主題）
function ctx(m) { const F = new Set(), mine = new Set();
  try { for (const k of fitPlan(m).F) F.add(k) } catch (e) {} try { for (const k of condKeys(m)) F.add(k) } catch (e) {} try { for (const r of rehabMine(m)) mine.add(r[0]) } catch (e) {}
  return { F, mine, fem: m?.sex === 'f', name: m?.name || '' } }
function judge(v, c) {
  const bad = v.avoid.filter(k => c.F.has(k)), cau = v.caution.filter(k => c.F.has(k) && !bad.includes(k));
  if (c.fem && v.avoid.includes('post')) cau.push('post');   // 產後：App 還沒有生產日期，女性一律提醒、不能自動排除
  if (v.level === '進階' && (c.F.has('old') || c.F.has('new'))) bad.push('adv');
  const rel = v.topics.some(t => TOPICS[t][2].some(a => c.mine.has(a))) || v.moves.some(k => REHAB.some(r => c.mine.has(r[0]) && r[2].includes(k)));
  return { bad, cau, rel };
}
const LO = ['zh-TW', 'zh-HK', 'zh-CN', 'ja', 'en', '無講解', ''], LV = ['入門', '中階', '', '進階'];
const rank = (v, j) => (j.bad.length ? 1000 : 0) + (j.rel ? 0 : 100) + LO.indexOf(v.lang) * 10 + LV.indexOf(v.level);
const meta = v => [LS[v.lang], v.type, v.level, v.channel].filter(Boolean).join('・');
const tags = j => `${j.bad.length ? `<span class="tg bad">不建議：${esc(j.bad.map(k => LBL[k]).join('、'))}</span>` : ''}${j.cau.length ? `<span class="tg warn">要注意：${esc(j.cau.map(k => LBL[k]).join('、'))}</span>` : ''}`;
const thumb = v => thumbOn() ? `<img class="vth" src="https://i.ytimg.com/vi/${v.id}/mqdefault.jpg" loading="lazy" alt="" referrerpolicy="no-referrer">` : '<span class="vth" aria-hidden="true">▶</span>';
const row = (v, j) => `<button type="button" class="rec vrow" data-vk="${v.id}">${thumb(v)}<div class="m"><b>${esc(v.name)}</b><small>${esc(meta(v))}</small>${tags(j)}</div><span class="chev">›</span></button>`;
const poster = v => thumbOn() ? `<img src="https://i.ytimg.com/vi/${v.id}/hqdefault.jpg" alt="" referrerpolicy="no-referrer"><div class="vph"><b>▶</b>按「播放」才連到 YouTube</div>` : '<div class="vph"><b>▶</b>按「播放」才連到 YouTube</div>';
const rfBox = ks => ks.length ? `<div class="hl bad vrf"><b>🚑 有下面這些情況，先不要跟著做，請就醫</b>${ks.map(k => `<div class="h4">${esc(RF[k][0])}</div>${RF[k].slice(1).map(t => `<div class="bl">${esc(t)}</div>`).join('')}`).join('')}</div>` : '';
const rfLine = ks => ks.length ? `<details class="box"><summary>🚑 就醫警訊（${esc(ks.map(k => RF[k][0]).join('、'))}）</summary>${ks.map(k => RF[k].slice(1).map(t => `<div class="bl">${esc(t)}</div>`).join('')).join('')}</details>` : '';
const acks = () => { const a = S.get('vidAck', []); return Array.isArray(a) ? a.filter(x => typeof x === 'string') : [] };   // 被改壞（不是陣列）就當作還沒看過
const unseen = v => { const a = new Set(acks()); return v.redflags.filter(k => !a.has(k)) };

let ST = { m: null, q: '', g: '' }, qT = 0, ON = false, CSSD = false;
function css() {
  if (CSSD || document.getElementById('vidcss')) return; CSSD = true; const s = document.createElement('style'); s.id = 'vidcss';
  s.textContent = `.vbox{position:relative;aspect-ratio:16/9;border-radius:12px;overflow:hidden;background:#05080f;border:1px solid var(--line);display:grid;place-items:center;margin:8px 0}
.vbox iframe{position:absolute;inset:0;width:100%;height:100%;border:0}.vbox img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.55}
.vph{position:relative;text-align:center;color:var(--text);font-size:calc(13px*var(--fz));line-height:1.6;padding:0 14px}.vph b{display:block;font-size:34px;line-height:1.2;color:var(--cyan)}
.vrow .vth{flex:0 0 88px;width:88px;height:50px;border-radius:8px;object-fit:cover;background:#05080f;border:1px solid var(--line);display:grid;place-items:center;color:var(--cyan);font-size:18px}
.vrow .tg{display:inline-block;margin:5px 4px 0 0;white-space:normal}.vgr{margin:10px 0 2px}.vgr .chip,.vmv .chip{min-height:44px}
.vmv{border:1px solid var(--line);border-radius:14px;padding:8px 12px 10px;margin-bottom:8px}.vmv>b{display:block;margin-top:2px}.vmv>small{display:block}.vmv .tg{display:inline-block;margin:5px 4px 0 0;white-space:normal}
.vact{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.vact .btn{flex:1 1 140px;min-height:44px;margin:0;display:grid;place-items:center;text-decoration:none}.vrf{margin:10px 0}.vrf .h4{margin:10px 0 2px}
.vdl{display:grid;grid-template-columns:auto 1fr;gap:4px 10px;font-size:calc(13px*var(--fz));line-height:1.6;margin-top:8px}.vdl dt{color:var(--mute)}.vdl dd{margin:0;min-width:0;overflow-wrap:anywhere}
#vl-q{width:100%}#vl-q::placeholder,#vm-txt::placeholder{color:var(--mute);opacity:1}`;
  document.head.appendChild(s);
}
function bind() {
  if (ON) return; ON = true;
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-vk],[data-vplay],[data-vgate],[data-vback],[data-vg],[data-vpick],[data-vfold],[data-vdel]'); if (!t || !t.closest('#sheetBody')) return; const d = t.dataset;
    if (d.vk) show(d.vk);
    else if (d.vplay) play(d.vplay, t.closest('#an-vid'));
    else if ('vgate' in d) { const g = t.closest('.vmv')?.querySelector('.vgo'); if (!g) return; t.parentElement.hidden = true; g.hidden = false; const rf = g.querySelector('.vrf'); if (rf) { rf.tabIndex = -1; rf.focus() } }
    else if ('vback' in d) list(ST.m || me(), 1);
    else if ('vg' in d) { ST.g = d.vg; document.querySelectorAll('#sheetBody [data-vg]').forEach(b => { const on = b === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on) }); body() }
    else if (d.vpick) { const a = $('#an-vid'); if (a) move(a, a.dataset.k, ST.m || me(), d.vpick) }
    else if ('vfold' in d) fold();
    else if (d.vdel && confirm('從影片清單移除這支影片？（之後可以再匯入或貼網址加回來）')) { save(load().filter(v => v.id !== d.vdel)); toast('已從清單移除'); renderFit(); list(ST.m || me(), 1) }
  });
  document.addEventListener('input', e => { if (e.target.id === 'vl-q') { ST.q = e.target.value; clearTimeout(qT); qT = setTimeout(body, 200) } });
  document.addEventListener('change', e => { const s = e.target.closest?.('[data-vtop]'); if (!s || !own(TOPICS)(s.value)) return; const L = load(), v = L.find(x => x.id === s.dataset.vtop); if (v) { v.topics = [s.value]; if (save(L)) { toast(`已移到「${TOPICS[s.value][0]}」`); renderFit() } } });
}
// 播放：第一次播放前要看過完整的就醫警訊（影片頁直接顯示在按鈕上方；跟著做先按「▶ 播放示範影片」展開）；按了就記住（之後只顯示一行）
function play(id, inMove) {
  const v = load().find(x => x.id === id), box = inMove ? inMove.querySelector('.vbox') : $('#vd-p'); if (!v || !box) return;
  const nw = unseen(v); if (nw.length) S.set('vidAck', [...new Set([...acks(), ...nw])]);
  box.hidden = false;
  if (navigator.onLine === false) { box.innerHTML = '<div class="vph"><b>📵</b>目前沒有網路：影片要連網才能看。<br>下面的重點和跟著做的計數照樣能用。</div>'; return }
  box.innerHTML = `<iframe src="${embed(v)}" title="${esc(v.name)}（YouTube 影片）" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
  const sc = inMove || $('#sheetBody'), rf = sc.querySelector('.vrf'), pb = sc.querySelector(`[data-vplay="${v.id}"]`); if (rf) rf.outerHTML = rfLine(v.redflags); if (pb) pb.textContent = '↻ 從頭播放';
  if (inMove) { VO.hush = 1; try { speechSynthesis.cancel() } catch (e) {} const h = inMove.querySelector('.vhint'); if (h) h.hidden = false }
}
function fold() { const a = $('#an-vid'); if (!a) return; const b = a.querySelector('.vbox'), p = a.querySelector('[data-vplay]'); if (b) { b.innerHTML = ''; b.hidden = true } if (p) p.textContent = '▶ 播放示範影片'; VO.hush = 0; const h = a.querySelector('.vhint'); if (h) h.hidden = true }

// ── 設定 → 示範影片清單：匯入檔案、貼網址、匯出、清空、縮圖開關
export function manage(m) {
  css(); bind(); ST.m = m; const L = load();
  openSheet(sheetHead('▶ 示範影片清單', L.length ? `已匯入 ${L.length} 支・存在這支手機` : '還沒有影片清單') + `
<div class="h4">① 匯入影片清單檔</div><p class="note" style="margin-top:0">選 kinwell-videos-….json（最大 512 KB、最多 ${MAXN} 支）。匯入前會先列出新增、更新、略過幾支，確認後才存。</p>
<button class="btn" id="vm-pick">📂 選擇影片清單檔</button><input type="file" id="vm-file" accept=".json,application/json,text/plain" hidden>
<div class="h4">② 貼上 YouTube 網址</div><p class="note" style="margin-top:0">貼一支網址，或一整段文字（例如 AI 給你的影片清單），App 會找出裡面的 YouTube 連結。</p>
<textarea id="vm-txt" class="ta" aria-label="貼上 YouTube 網址或一整段文字" placeholder="例如 https://youtu.be/…"></textarea>
<label for="vm-top">放在哪個部位</label><select id="vm-top">${Object.entries(TOPICS).map(([k, [n, g]]) => `<option value="${k}"${k === 'misc' ? ' selected' : ''}>${esc(g === '其他' ? n : g + '：' + n)}</option>`).join('')}</select>
<button class="btn" id="vm-find" style="margin-top:10px">🔍 找出連結</button><div id="vm-out" aria-live="polite"></div>
<div class="h4">③ 其他</div><div class="row2"><button class="btn ghost" id="vm-exp"${L.length ? '' : ' disabled'}>⬆️ 匯出清單</button><button class="btn danger" id="vm-clr"${L.length ? '' : ' disabled'}>🗑 清空清單</button></div>
<div class="chips" style="margin-top:10px"><button type="button" class="chip${thumbOn() ? ' on' : ''}" id="vm-th" aria-pressed="${thumbOn()}">🖼 清單顯示影片縮圖</button></div>
<p class="note">縮圖預設不載入：打開後，看清單時會連到 YouTube 的圖片伺服器。影片清單不是健康資料，存在這支手機，也會放進「完整備份」。App 只存影片代碼，影片在 YouTube、版權屬於原作者。</p>
${L.length ? '<button class="btn ghost" data-vid="list">看推薦影片</button>' : ''}`);
  $('#vm-pick').onclick = () => $('#vm-file').click();
  $('#vm-file').onchange = e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) readFile(f) };
  $('#vm-find').onclick = () => { const r = fromText($('#vm-txt').value); if (!r.list.length) { $('#vm-out').innerHTML = `<div class="hl warn" style="margin-top:10px">沒有找到 YouTube 影片連結${r.bad ? `（有 ${r.bad} 個網址不是單支影片，例如播放清單或頻道）` : ''}。網址要像 https://youtu.be/… 或 https://www.youtube.com/watch?v=…</div>`; return } pasted(r) };
  $('#vm-exp').onclick = () => shareJSON(JSON.stringify({ app: 'kinwell-videos', v: 1, title: 'Kinwell 影片清單（從 App 匯出）', updated: ymd(new Date()), videos: load() }, null, 1), `kinwell-videos-${ymd(new Date())}.json`);
  $('#vm-clr').onclick = () => { const n = load().length; if (!confirm(`確定清空影片清單（${n} 支）？之後可以再匯入。`)) return; if (S.set('vid', null)) { toast('影片清單已清空'); renderFit(); manage(me()) } };
  $('#vm-th').onclick = e => { const on = !thumbOn(), b = e.currentTarget; S.set('vidThumb', on); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on) };
}
function readFile(f) {
  if (f.size > MAXB) return toast(`這個檔案 ${Math.round(f.size / 1024)} KB，超過影片清單上限 512 KB：影片清單檔是 kinwell-videos-….json；備份檔請到「設定 → 資料匯出匯入 → ⬇️ 匯入」`);
  const rd = new FileReader(); rd.onerror = () => toast('讀不到這個檔案：請重新下載後再試');
  rd.onload = () => { const t = String(rd.result); let d = null; try { d = JSON.parse(t) } catch (e) {}
    if (d && typeof d === 'object') { if (APP_IDS.includes(d.app)) return toast('這是 Kinwell 備份檔，不是影片清單：請到「設定 → 資料匯出匯入 → ⬇️ 匯入」還原'); if (d.app === 'kinwell-videos' || Array.isArray(d.videos)) return take(d) }
    const r = fromText(t); if (!r.list.length) return toast('這個檔案裡沒有找到 YouTube 影片連結：影片清單檔是 kinwell-videos-….json'); pasted(r) };
  rd.readAsText(f);
}
function pasted(r) {
  const o = $('#vm-out'); if (!o) return; const L = load(), have = new Set(L.map(v => v.id)), nw = r.list.filter(x => !have.has(x.id)), room = Math.max(0, MAXN - L.length), add = nw.slice(0, room);
  o.innerHTML = `<div class="hl" style="margin-top:10px"><b>找到 ${r.list.length} 支</b>：新增 ${add.length} 支${r.list.length - nw.length ? `、已經有 ${r.list.length - nw.length} 支（不重複加）` : ''}${nw.length > room ? `、超過 ${MAXN} 支上限有 ${nw.length - room} 支沒加` : ''}${r.bad ? `；${r.bad} 個網址不是單支影片，沒加` : ''}
${add.slice(0, 30).map(x => `<div class="bl">${esc(x.name || '未命名影片')} <span class="sub">${x.id}${x.start ? `・從 ${clock(x.start)} 開始` : ''}${x.short ? '・直式短片（Shorts）' : ''}</span></div>`).join('')}${add.length > 30 ? `<div class="sub">…還有 ${add.length - 30} 支</div>` : ''}
<p class="note">自己貼的影片：App 不知道適合誰、不適合誰，也沒有專業審核。照著做之前先問醫師或物理治療師。</p>${add.length ? '<button class="btn" id="vm-add">確認加入</button>' : ''}</div>`;
  const b = $('#vm-add'); if (b) b.onclick = () => { const tp = $('#vm-top')?.value, t = own(TOPICS)(tp) ? tp : 'misc', res = merge(load(), add.map(x => clean({ id: x.id, name: x.name, topics: [t], start: x.start, short: x.short }).v), false);
    if (save(res.L)) { toast(`已加入 ${res.n} 支影片`); renderFit(); manage(me()) } };
}
// 匯入影片清單檔：先預覽（新增、更新、略過幾支與原因），確認才存；fb＝使用者在「匯入備份」選了影片清單檔
export function take(d, fb) {
  css(); bind(); const { out, skip, ok } = fromFile(d), L = load(), have = new Set(L.map(v => v.id)), nw = out.filter(v => !have.has(v.id)), up = out.length - nw.length, add = Math.min(nw.length, Math.max(0, MAXN - L.length));
  const sk = [...skip, ...(nw.length > add ? [`已經有 ${L.length} 支，超過上限 ${MAXN} 支：${nw.length - add} 支沒有加入`] : [])];
  openSheet(sheetHead('▶ 匯入影片清單', esc(str(d?.title, 40) || '影片清單檔')) + `
${fb ? '<div class="hl warn" style="margin-bottom:10px">你在「匯入備份」選了影片清單檔：已改成匯入影片清單，健康資料不受影響。</div>' : ''}
${ok ? `<div class="hl"><b>新增 ${add} 支</b>、更新 ${up} 支、略過 ${sk.length} 筆</div>` : '<div class="hl bad">這個檔案裡沒有影片清單（videos）：請確認選的是 kinwell-videos-….json。</div>'}
${sk.length ? `<details class="box"${out.length ? '' : ' open'}><summary>略過的原因</summary>${sk.slice(0, 60).map(s => `<div class="bl">${esc(s)}</div>`).join('')}${sk.length > 60 ? `<div class="sub">…還有 ${sk.length - 60} 筆</div>` : ''}</details>` : ''}
${out.length ? `<details class="box"><summary>看要匯入的影片（${out.length} 支）</summary>${out.slice(0, 100).map(v => `<div class="bl">${esc(v.name)} <span class="sub">${esc(meta(v))}</span></div>`).join('')}</details>` : ''}
<p class="note">影片都標「待專業審核」。匯入後依每位家人的病史和運動限制推薦；不建議的影片會用紅字標原因。同一支影片（同一個影片代碼）會用檔案裡的內容更新。</p>
<button class="btn" id="vt-ok"${add + up ? '' : ' disabled'}>確認匯入</button><button class="btn ghost" data-close style="margin-top:8px">取消</button>`);
  $('#vt-ok').onclick = () => { const r = merge(load(), out, true); if (save(r.L)) { toast(`影片清單已匯入：新增 ${r.n} 支、更新 ${r.u} 支`); renderFit(); manage(me()) } };
}
// 還原完整備份：同一支影片以這支手機的為準；「取代全部」就換成備份裡的清單
export function restore(d, replace) { const { out } = fromFile(d); if (!out.length && !replace) return; const r = merge(replace ? [] : load(), out, false); if (save(r.L)) renderFit() }

// ── 推薦清單：跟這位家人的病史或不舒服的部位有關的排前面；中文（台灣）、入門優先；不建議的不放推薦（用部位或搜尋還找得到，紅字標原因）
export function list(m, keep) {
  css(); bind(); if (!keep) ST = { m, q: '', g: '' }; ST.m = m; const L = load(); if (!L.length) return manage(m);
  const gs = GROUPS.filter(g => L.some(v => v.topics.some(t => TOPICS[t][1] === g)));
  openSheet(sheetHead(`▶ 示範影片・${esc(m.name)}`, `共 ${L.length} 支・依${esc(m.name)}的病史和運動限制推薦`) + `
<input type="search" id="vl-q" value="${esc(ST.q)}" placeholder="搜尋：例如 膝蓋、足底、肩頸" aria-label="搜尋影片" enterkeyhint="search" autocomplete="off">
<div class="chips vgr" role="group" aria-label="依部位看">${['', ...gs].map(g => `<button type="button" class="chip${ST.g === g ? ' on' : ''}" data-vg="${esc(g)}" aria-pressed="${ST.g === g}">${g ? esc(g) : '推薦'}</button>`).join('')}</div>
<div id="vl-body" aria-live="polite"></div>
<p class="note">影片內容都還沒有專業審核；影片在 YouTube、版權屬於原作者。按「播放」才連到 YouTube，建議用 Wi-Fi 看。</p><button class="btn ghost" data-vid="set">管理影片清單</button>`);
  body();
}
function body() {
  const el = $('#vl-body'); if (!el) return; const m = ST.m || me(), c = ctx(m), J = new Map(), L = load();
  for (const v of L) J.set(v.id, judge(v, c));
  const S2 = L.sort((a, b) => rank(a, J.get(a.id)) - rank(b, J.get(b.id))), q = ST.q.trim().toLowerCase(), g = ST.g;
  if (q || g) {
    const hit = S2.filter(v => (!g || v.topics.some(t => TOPICS[t][1] === g)) && (!q || [v.name, v.title, v.channel, ...v.topics.flatMap(t => TOPICS[t].slice(0, 2))].join(' ').toLowerCase().includes(q)));
    el.innerHTML = hit.length ? `<div class="sub" style="margin-top:8px">找到 ${hit.length} 支${hit.some(v => J.get(v.id).bad.length) ? `；紅字＝不建議${esc(c.name)}做` : ''}</div>${hit.map(v => row(v, J.get(v.id))).join('')}` : '<div class="sub" style="margin-top:10px">沒有找到：換個關鍵字，或點上面的部位。</div>';
    return;
  }
  const rec = S2.filter(v => { const j = J.get(v.id); return j.rel && !j.bad.length }), gen = S2.filter(v => { const j = J.get(v.id); return !j.rel && !j.bad.length && v.topics.some(t => GEN.includes(t)) }), hid = S2.filter(v => J.get(v.id).bad.length).length;
  el.innerHTML = `<div class="h4">🩹 跟${esc(c.name)}的病史、不舒服的部位有關</div>${rec.length ? rec.map(v => row(v, J.get(v.id))).join('') : `<div class="sub">${esc(c.name)}的病史和「運動狀況」沒有對到的復健主題；可以看下面的，或點上面的部位找。</div>`}
<div class="h4">🚶 大家都可以做的：走路、核心</div>${gen.length ? gen.map(v => row(v, J.get(v.id))).join('') : '<div class="sub">清單裡沒有這類影片。</div>'}
${hid ? `<p class="note">有 ${hid} 支不建議${esc(c.name)}做（例如懷孕中、骨質疏鬆不適合的動作），沒放在推薦；點部位或搜尋還看得到，會用紅字標原因。</p>` : ''}`;
}
// ── 一支影片：標題、頻道、語言、程度、注意事項、就醫警訊；按「播放」才載入播放器
function show(id) {
  const v = load().find(x => x.id === id); if (!v) return toast('找不到這支影片：清單可能已經更新');
  const m = ST.m || me(), c = ctx(m), j = judge(v, c), nw = unseen(v), mv = k => ANX[k] ? `<button class="btn ghost sm" data-anim="${k}">跟著做：${esc(ANX[k].n)}</button>` : '';
  const dl = [['原標題', v.title], ['頻道', v.channel], ['語言', LANG[v.lang]], ['類型', v.type], ['程度', v.level], ['拍攝者', v.src && v.src + '（頻道自稱，沒有查證照）'], ['主題', v.topics.map(t => TOPICS[t][0]).join('、')], ['適用階段', v.stage], ['研究', v.grade], ['開始時間', v.start ? clock(v.start) : ''], ['專業審核', '待專業審核（還沒有物理治療師或醫師看過內容）'], ['連結檢查', v.checked]].filter(x => x[1]);
  openSheet(sheetHead(esc(v.name), esc(meta(v))) + `<button class="btn ghost sm" data-vback>‹ 回清單</button>
${j.bad.length ? `<div class="hl bad" style="margin-top:10px">🚫 ${esc(c.name)}：${esc(j.bad.map(k => LBL[k]).join('、'))}，不建議做這支影片的動作。真的要做，先問醫師或物理治療師。</div>` : ''}
${j.cau.length || v.warn ? `<div class="hl warn" style="margin-top:10px">⚠️ ${j.cau.length ? `要注意（${esc(j.cau.map(k => LBL[k]).join('、'))}）` : ''}${j.cau.length && v.warn ? '：' : ''}${esc(v.warn)}</div>` : ''}
${v.short ? '<div class="sub" style="margin-top:8px">直式短片（Shorts）：播放器會左右留黑邊。</div>' : ''}
${rfBox(nw)}<div class="vbox" id="vd-p">${poster(v)}</div>
<div class="vact"><button class="btn" data-vplay="${v.id}">${nw.length ? '我看過警訊，▶ 播放' : '▶ 播放'}</button><a class="btn ghost" href="${watch(v)}" target="_blank" rel="noopener noreferrer">在 YouTube 開啟</a></div>
<p class="note">按「播放」才連到 YouTube（隱私強化模式，網址只有影片代碼，不帶你的任何資料）。一支 10 分鐘的影片大約用掉幾十到一百多 MB，建議用 Wi-Fi 看。播放器有問題時，按「在 YouTube 開啟」。</p>
${nw.length ? '' : rfLine(v.redflags)}
${v.lang === 'en' ? '<div class="sub" style="margin-top:8px">英文影片：播放器的字幕設定如果有「自動翻譯」，可以選中文（不是每支都有字幕）。</div>' : ''}
${v.moves.length ? `<div class="h4">App 的動作（跟著做會數次數、記痛感）</div><div class="chips">${v.moves.map(mv).join('')}</div>${v.lang === 'en' ? v.moves.filter(k => ANX[k]).map(k => `<div class="h4">${esc(ANX[k].n)}：做對的重點</div>${ANX[k].cue.map(t => `<div class="bl">${esc(t)}</div>`).join('')}`).join('') : ''}` : ''}
${v.cand.length ? `<div class="h4">可能相關的 App 動作（內容不一定一樣，待審核）</div><div class="chips">${v.cand.map(mv).join('')}</div>` : ''}
${v.note ? `<div class="sub" style="margin-top:10px">${esc(v.note)}</div>` : ''}
<div class="h4">痛感原則</div><div class="sub">${esc(PAINT)}</div>
<dl class="vdl">${dl.map(([k, x]) => `<dt>${k}</dt><dd>${esc(x)}</dd>`).join('')}</dl>
${v.topics[0] === 'misc' ? `<label for="vd-top">放在哪個部位</label><select id="vd-top" data-vtop="${v.id}">${Object.entries(TOPICS).map(([k, [n, gp]]) => `<option value="${k}"${k === 'misc' ? ' selected' : ''}>${esc(gp === '其他' ? n : gp + '：' + n)}</option>`).join('')}</select>` : ''}
<button class="btn ghost" data-vdel="${v.id}" style="margin-top:14px">🗑 從清單移除這支</button>`);
}
// ── 跟著做視窗上方：這個動作的示範影片（確定對到的排前面；可能相關的標待審核）；播放時暫停 App 的語音報數，收起影片就恢復
export function move(el, k, m, pickId) {
  if (!el) return; css(); bind(); ST.m = m; const c = ctx(m), L = load(), sure = L.filter(v => v.moves.includes(k)), maybe = L.filter(v => !v.moves.includes(k) && v.cand.includes(k));
  el.dataset.k = k; VO.hush = 0;
  if (!sure.length && !maybe.length) { el.innerHTML = '<div class="sub">這個動作還沒有示範影片：照下面的重點跟著做。</div>'; return }
  const all = [...sure, ...maybe].map(v => [v, judge(v, c)]).sort((a, b) => (a[1].bad.length - b[1].bad.length) || (sure.includes(b[0]) - sure.includes(a[0])) || rank(a[0], a[1]) - rank(b[0], b[1]));
  const [v, j] = all.find(x => x[0].id === pickId) || all[0], isMaybe = !sure.includes(v), nw = unseen(v); el.dataset.v = v.id;
  const act = t => `<div class="vact"><button class="btn" data-vplay="${v.id}">${t}</button><a class="btn ghost" href="${watch(v)}" target="_blank" rel="noopener noreferrer">在 YouTube 開啟</a></div>`;
  el.innerHTML = `<div class="vmv"><b><span aria-hidden="true">📺 </span>${esc(v.name)}</b><small class="sub">${esc(meta(v))}</small>${tags(j)}${isMaybe ? '<span class="tg mute">可能相關：內容不一定跟這個動作一樣（待審核）</span>' : ''}
${j.bad.length ? `<div class="hl bad" style="margin-top:8px">🚫 不建議${esc(c.name)}做這支影片的動作，先問醫師或物理治療師。</div>` : ''}${v.warn ? `<div class="sub" style="margin-top:6px">⚠️ ${esc(v.warn)}</div>` : ''}
${nw.length ? `<div class="vact"><button type="button" class="btn" data-vgate>▶ 播放示範影片</button></div><div class="vgo" hidden>${rfBox(nw)}${act('我看過警訊，▶ 播放')}</div>` : act('▶ 播放示範影片')}
<div class="vbox" hidden></div><div class="vhint sub" style="margin-top:8px" hidden>影片播放時，App 的語音報數先暫停。<button type="button" class="btn ghost sm" data-vfold style="margin-left:6px">收起影片</button></div>
${nw.length ? '' : rfLine(v.redflags)}${all.length > 1 ? `<div class="chips" style="margin-top:8px" role="group" aria-label="其他示範影片">${all.filter(x => x[0] !== v).slice(0, 6).map(([x, jx]) => `<button type="button" class="chip" data-vpick="${x.id}">${jx.bad.length ? '🚫 ' : ''}${esc(x.name)}</button>`).join('')}</div>` : ''}</div>`;
}
