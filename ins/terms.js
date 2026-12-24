// Kinwell 找官方條款（保單明細「📜 條款規則」→「🏛 找官方條款」；保險 → 保單 →「📜 條款進度」）。按了才載入
// 保發中心「保險商品查詢」有各公司送來的商品文件，停售的也在裡面；但每次查詢都要照圖片輸入驗證碼，所以 App 不自動查、不下載條款、也不把條款放進 repo，
// 只依保單資料算好「選哪家公司、貼什麼關鍵字、挑哪個版本」，由使用者自己查，再接原本的「條款 → 自己的 AI → 貼回」流程
// 隱私：這個模組不連任何網站；打開官方網頁的連結固定不帶參數（沒有商品名稱、日期、保單號碼）
// 公司代號與名稱：2026-12-24 照官方查詢頁的選單；合併、改名的出處見 PLAN.md「找官方條款」
// 用 App（index.html）的共用函式與資料：S、MEM、ACT、me、insOf、insFind、polName、itemOff、tnorm、termsRule、termSum、INSCATK、OFF_ST、insurerOf、openSheet、sheetHead、copyText、renderAll、toast、esc、$$
export const SITE = 'https://insprod.tii.org.tw/Query.aspx', DB_FROM = '2005-01-01';   // 官方說明：資料庫民國 93 年年底開始建置
// [選單代號, 名稱, 認得的寫法]；順序＝先比對到的先用
const LIFE = [['201', '臺銀人壽', /[臺台]銀/], ['202', '台灣人壽', /[臺台]灣人壽|[臺台]壽/], ['203', '保誠人壽', /保誠/], ['204', '國泰人壽', /國泰/], ['205', '凱基人壽（原中國人壽）', /凱基|中國人壽|中壽/], ['206', '南山人壽', /南山/], ['207', '國華人壽', /國華/],
  ['208', '新光人壽（115年起與台新合併）', /新光|新壽/], ['209', '富邦人壽', /富邦/], ['210', '國寶人壽', /國寶/], ['211', '玉山人壽（原三商美邦人壽）', /玉山|三商|美邦/], ['212', '朝陽人壽', /朝陽/], ['215', '幸福人壽', /幸福/], ['216', '遠雄人壽', /遠雄/], ['217', '宏泰人壽', /宏泰/],
  ['218', '安聯人壽', /安聯/], ['220', '中華郵政', /郵政|郵局/], ['221', '第一金人壽', /第一金/], ['222', '合作金庫人壽', /合作金庫|合庫/], ['252', '安泰人壽', /安泰/], ['254', '中國信託人壽', /中國信託|中信|大都會/], ['255', '台新人壽（115年起併入新光）', /台新|保德信/],
  ['256', '安達國際人壽（原康健人壽）', /康健|安達國際/], ['257', '友邦人壽', /友邦/], ['258', '宏利人壽', /宏利/], ['261', '元大人壽', /元大|紐約人壽/], ['262', '環球瑞泰人壽', /瑞泰/], ['264', '全球人壽', /全球/], ['267', '法國巴黎人壽', /巴黎|法巴/], ['270', '安達人壽', /安達/], ['271', '匯豐人壽', /[匯滙]豐/], ['272', '蘇黎世國際人壽', /蘇黎世/]];
const PROP = [['101', '臺灣產物', /[臺台]灣產/], ['102', '兆豐產物', /兆豐/], ['103', '華山產物', /華山/], ['105', '富邦產物', /富邦/], ['106', '和泰產物', /和泰/], ['107', '泰安產物', /泰安/], ['108', '明台產物', /明[台臺]/], ['109', '南山產物', /南山/], ['110', '第一產物', /第一/], ['111', '國華產物', /國華/],
  ['112', '旺旺友聯產物', /友聯/], ['113', '新光產物', /新光/], ['114', '華南產物', /華南/], ['115', '國泰世紀產物', /國泰/], ['117', '新安東京海上產物', /新安|東京海上/], ['118', '中國信託產物', /中國信託|中信/], ['129', '美國國際產物', /美國國際|AIG/i], ['132', '安達產物', /安達/]];
// 合併、承接：[原公司, 接手的公司, 哪天以前的保單可能是原公司賣的, 說明]
const MOVED = [['252', '209', '2009-06-01', '安泰人壽 98 年併入富邦人壽'], ['203', '205', '2009-07-01', '98 年 6 月以前向業務員買的保誠保單，移給中國人壽，也就是現在的凱基人壽'], ['207', '264', '2014-01-01', '國華人壽 102 年由全球人壽承接'], ['210', '204', '2016-01-01', '國寶人壽 104 年由國泰人壽承接'], ['215', '204', '2016-01-01', '幸福人壽 104 年由國泰人壽承接'],
  ['258', '254', '2016-01-01', '宏利人壽的台灣保單由中國信託人壽承接'], ['254', '202', '2016-01-01', '中國信託人壽（前身大都會國際人壽）105 年併入台灣人壽'], ['212', '206', '2017-05-02', '朝陽人壽 106 年由南山人壽承接'], ['255', '208', '2026-01-01', '台新人壽（前身保德信人壽）115 年併入新光人壽']];
const NAME = Object.fromEntries([...LIFE, ...PROP].map(x => [x[0], x[1]])), ALL = '000-產壽險全部', opt = c => `${c}-${NAME[c]}`, bare = c => NAME[c].replace(/（.*/, '');

// 保單的保險公司 → 官方選單要選哪一個：{cat:公司類別, main:選項, alt:[[選項, 說明]], now:[現在服務這張保單的公司], miss:選單裡沒有}
export function coOf(p) {
  const raw = String(p.insurer || '').trim() || (String(p.product || '').match(/^.{2,10}?(?:人壽|產物|產險|郵政)/) || [''])[0];
  const look = t => { if (!t) return null; const l = /產物|產險/.test(t) ? null : LIFE.find(x => x[2].test(t)), r = l || (/人壽/.test(t) ? null : PROP.find(x => x[2].test(t))); return r ? [r[0], l ? '人身保險' : '財產保險'] : null };
  const h = look(raw) || look(insurerOf(raw)?.n); if (!h) return { cat: '全部', main: ALL, alt: [], now: raw ? [raw.slice(0, 20)] : [], miss: true };
  const [c, cat] = h, seen = new Set([c]), alt = [], before = d => !p.start || p.start < d; let last = c;
  // fwd：原公司 → 接手的公司；反向：現在的公司 → 以前可能是哪家賣的（保險存摺只寫現在的公司）
  const walk = (k, fwd) => MOVED.filter(r => r[fwd ? 0 : 1] === k && (fwd && k !== '203' || before(r[2]))).forEach(r => { const n = r[fwd ? 1 : 0]; if (seen.has(n)) return; seen.add(n); alt.push([opt(n), r[3]]); if (fwd) last = n; walk(n, fwd) });
  walk(c, true); if (!alt.length) walk(c, false);
  return { cat, main: opt(c), alt, now: [...new Set(c === '203' ? [bare(c), bare(last)] : [bare(last)])], miss: false };
}

// 商品名稱 → 查詢用的關鍵字 {s:短, l:長}：去掉公司名、括號、代碼、年期與計畫別（官方說明：不要輸入特殊符號），再從尾巴拿掉「終身壽險、醫療、附約」這類每家都有的字
const G = '附約|附加條款|批註條款|批註|保險|壽險|人壽|人身|主約|終身|定期|一年期|健康|傷害|意外|平安|醫療|住院|手術|日額|防癌|癌症|重大疾病|重大傷病|特定傷病|疾病|傷病|還本|增額|養老|儲蓄|生死合險|年金|利率變動型|利率變動|不分紅|分紅|外幣|美元|澳幣|人民幣|新[台臺]幣|歐元|日圓|變額|萬能|投資型|豁免|保險費|保費|個人|團體|[甲乙丙丁戊A-E]型|長期照顧|長期看護|照顧|看護|失能|扶助金|扶助|殘廢|實支實付|綜合|帳戶型|帳戶|定額|給付|費用|限期繳費|繳費|小額|微型|旅行|旅遊|保障|平準|遞[增減延]|躉繳|保本|[一二三四五六七八九十\\d]+年期?|型';
const TAIL = new RegExp(`(?:${G})$`), GEN = new RegExp(G + '|新', 'g'), generic = t => t.replace(GEN, '').length < 2;
export function kwOf(name, insurer) {
  let t = String(name || '').normalize('NFKC').replace(/[(【\[〔<《「『][^)】\]〕>》」』]*[)】\]〕>》」』]/g, ' ').replace(/計[畫劃]\s*[一二三四五六七八九十\dA-Z]+|\d+\s*單位|繳費\s*\d+\s*年|\d+\s*年[期繳]/g, ' ').trim().replace(/^[A-Za-z0-9-]{2,8}\s+(?=\S)|\s+[A-Za-z0-9-]{2,8}$/g, '').trim();
  // 開頭的公司名拿掉（「定期人壽保險」的人壽不是公司名；拿掉後只剩「保險」就不拿）
  const b = String(insurer || '').replace(/(人壽|產物|產險|保險).*$/, ''), noCo = x => { const m = x.match(/^([\u4e00-\u9fffA-Za-z]{2,7}?)(?:人壽|產物|產險)(?:保險股份有限公司)?/), y = m && !/定期|終身|平準|遞|養老|還本|增額|保險|年期/.test(m[1]) ? x.slice(m[0].length) : b.length > 1 && x.startsWith(b) ? x.slice(b.length) : x; return !y || y.replace(/保險|壽險|附約/g, '').length > 1 ? y : x };
  const seg = t.split(/[^\u3400-\u9fffA-Za-z0-9 ]+/).map(x => noCo(x.replace(/\s+/g, ''))).filter(x => x.length > 1); t = seg.find(x => !generic(x)) || seg.join('');
  if (t.replace(/保險|壽險|附約/g, '').length < 2) return { s: '', l: '' };
  let c = t; for (let m; (m = c.match(TAIL));) c = c.slice(0, m.index);
  c = c.replace(/^(.*[\u4e00-\u9fff]{2})[A-Za-z0-9]+$/, '$1'); const y = c.replace(/^[一二三四五六七八九十\d]+年期/, ''); if (y.length > 1) c = y;
  if (c.length < 2 || generic(c)) { c = t.replace(/(?:保險|壽險)?(?:附約|附加條款)?$/, ''); if (c.length < 2) c = t }
  return { s: c.slice(0, 12), l: t.slice(0, 30) };
}
// 要查的商品：主約＋每個還有效的附約（名稱寫「附約名稱：給付名稱」時取前面）；vague＝App 裡只有保障名稱、不是商品名稱
export function prodOf(p) {
  const R = new Map(), main = { k: '主約', name: String(p.product || '').trim(), start: p.start || '' }, mk = tnorm(main.name);
  for (const c of p.items || []) { const n = String(c.name || '').split(/[：:]/)[0].trim(), k = tnorm(n); if (c.kind !== 'rider' || !k || k === mk || R.has(k) || itemOff(p, c)) continue; R.set(k, { k: '附約', name: n, code: c.code || '', start: c.start || '', vague: !/附約|附加|批註|壽險|保險(?!金)/.test(n) }) }
  return [main, ...R.values()].map(x => ({ ...x, ...kwOf(x.name, p.insurer) }));
}
export const roc = d => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m && m[1] > 1911 ? `${String(m[1] - 1911).padStart(3, '0')}/${m[2]}/${m[3]}` : '' };
const old = p => !!p.start && p.start < DB_FROM, LINK = 'class="btn ghost sm" style="width:auto;margin:8px 8px 0 0;min-height:44px;display:inline-flex;align-items:center;white-space:normal;text-align:left"';
const lnk = (h, t) => `<a ${LINK} href="${esc(h)}" target="_blank" rel="noopener noreferrer">${t}</a>`, search = (q, t) => lnk('https://www.google.com/search?q=' + encodeURIComponent(q), t);

// 一張保單的查詢步驟（pid 空的＝全家清單）；從全家清單點別人的保單，先切換到那位家人（貼回條款才會存對人）
export function open(pid, mid) {
  if (!pid) return family();
  const m = MEM.find(x => x.id === mid) || me(), p = insFind(m, pid); if (!p) return toast('找不到這張保單：可能已經刪除，回保單清單看看');
  if (m.id !== ACT) { ACT = m.id; S.set('active', ACT); renderAll(); toast('已切換到：' + m.name) }
  const C = coOf(p), L = prodOf(p), [main, ...R] = L, d = roc(p.start), vg = R.filter(x => x.vague), rs = R.filter(x => !x.vague), diff = rs.filter(x => x.start && x.start !== p.start && roc(x.start));
  const kb = k => `<button ${LINK} data-tkw="${esc(k)}">📋 ${esc(k)}</button>`, blk = x => `<div class="cdet"><b>${x.k}：${esc(x.name)}</b>${x.code ? ` <span class="sub">代碼 ${esc(x.code)}</span>` : ''}<div>${x.s ? kb(x.s) + (x.l !== x.s ? kb(x.l) : '') : ''}</div></div>`, more = rs.map(blk).join('');
  openSheet(sheetHead('🏛 找官方條款', `${esc(m.name)}・${esc(polName(p))}`) + `
${old(p) ? `<div class="hl warn" style="margin-top:10px">這張保單 ${d} 生效。官方資料庫從民國 93 年底才開始建，可能查不到：先查一次，沒有就看最下面「查不到怎麼辦」。</div>` : ''}
<div class="sub" style="line-height:1.7;margin-top:8px">保發中心的「保險商品查詢」有各公司的商品文件，停售的也在裡面。每次查詢都要照圖片輸入數字，App 不能代查，要填的都列在下面。</div>
<div class="h4">① 複製商品關鍵字</div>
${main.s ? blk(main) : '<div class="hl warn">這張保單還沒有商品名稱：先回保單按「編輯」補上，才查得到。</div>'}
${rs.length > 2 ? `<details class="box"><summary>附約 ${rs.length} 個</summary>${more}</details>` : more}
${vg.length ? `<div class="sub" style="line-height:1.7">${esc(vg.map(x => x.name).join('、'))}：App 裡只有保障名稱，附約全名看保單首頁。</div>` : ''}
<div class="sub" style="line-height:1.7;margin-top:6px">先用短的查，結果太多再用長的。${rs.length ? '主約和附約各有自己的條款，要分開查。' : ''}</div>
<div class="h4">② 打開官方查詢，照這樣填</div>
<a class="btn" style="display:block;text-align:center;text-decoration:none;margin:0 0 8px" href="${SITE}" target="_blank" rel="noopener noreferrer">打開保發中心查詢</a>
<div class="bl">公司類別：<b>${C.cat}</b></div>
<div class="bl">公司名稱：<b>${esc(C.main)}</b>${C.miss ? '（選單裡沒有這家公司）' : ''}${C.alt.length ? `；找不到再改選 <b>${C.alt.map(a => esc(a[0])).join('</b>、<b>')}</b>` : ''}</div>
<div class="bl">關鍵字查詢：貼上剛才複製的</div>
<div class="bl">未停售：<b>不要勾</b>（勾了就看不到停售商品）</div>
<div class="bl">查詢識別碼：照圖片輸入數字；其他欄位留空</div>
<div class="sub" style="line-height:1.7;margin-top:4px">官方網頁沒有手機版，字很小：用兩指放大。</div>
<div class="h4">③ 挑對版本</div>
<div class="bl">${d ? `同名商品常常改版。這張 <b>${d}</b> 生效：挑「銷售日」在這天以前，「停售日」在這天以後或空白的那一筆` : '這張保單還沒填生效日：先回保單按「編輯」補上，才知道要挑哪個版本'}</div>
${diff.map(x => `<div class="bl">${esc(x.name)}：<b>${roc(x.start)}</b> 生效，用這個日期挑</div>`).join('')}
<div class="bl">最準的對法：保單條款第一頁印的備查文號，和查到的一樣</div>
<div class="h4">④ 下載條款，交給 AI 讀</div>
<div class="bl">點商品名稱進去，下載「保單條款」PDF，存到手機的「檔案」</div>
<div class="bl">${rs.length ? '主約和附約可以分開查、分開貼：貼回來時按「加到現有規則」' : '複製提示詞，連同 PDF 一起交給 AI'}</div>
<div class="row2" style="margin-top:8px"><button class="btn ghost" data-termscopy="${esc(p.id)}">📋 複製擷取提示詞</button><button class="btn" data-termsimp="${esc(p.id)}">貼上 AI 的結果</button></div>
<details class="box" style="margin-top:14px"${old(p) ? ' open' : ''}><summary>查不到怎麼辦</summary>
<div class="bl">關鍵字改短（留 2、3 個字），公司名稱改選「${ALL}」</div>
${C.alt.map(a => `<div class="bl">改選 <b>${esc(a[0])}</b>：${esc(a[1])}</div>`).join('')}
<div class="bl">翻保單本子：條款通常就附在裡面，拍照給 AI 也可以</div>
<div class="bl">問保險公司${C.now.length ? `（${C.now.map(esc).join('、')}）` : ''}：說要${(x => x && ` ${x} `)([d && d + ' 生效', p.no4 && `保單號碼末 4 碼 ${esc(p.no4)}`].filter(Boolean).join('、')) || '這張'}的保單條款${p.type === 'grp' ? '；團體保險先問公司人資' : ''}</div>
<div style="padding-bottom:12px">${C.now.map(n => insurerOf(n)).filter(Boolean).map(o => (o.tel ? `<a ${LINK} href="tel:${esc(o.tel.replace(/-/g, ''))}">📞 ${esc(o.n)}</a>` : '') + (o.web ? lnk(o.web, `🏢 ${esc(o.n)}官網`) : search(o.n + ' 客服電話', `🔎 ${esc(o.n)}客服電話`))).join('')}${main.l ? search(`"${main.l}" 條款 停售`, '🔎 搜尋這張的條款') : ''}</div></details>
<div class="row2"><button class="btn ghost" data-pol="${esc(p.id)}">📄 回這張保單</button><button class="btn ghost" data-tf="">📜 條款進度</button></div>
<p class="note">App 自己不連保發中心，也不會傳出保單資料；按 🔎 搜尋時，Google 會看到公司或商品名稱。公司名稱照 2026 年 12 月的官方選單，看前面的代號找最快。</p>`);
  $$('#sheetBody [data-tkw]').forEach(b => b.onclick = () => copyText(b.dataset.tkw, `已複製「${b.dataset.tkw}」：貼到官方查詢的「關鍵字查詢」`));
}

// 分次貼條款（主約、每個附約各有自己的條款）：加到現有規則。同名的用新的；新的沒附原文、舊的有，就留舊的。版本寫在一起，AI 說看不清楚之類的提醒兩邊都留
export function merge(p, t, save) {
  const o = p.terms, key = r => tnorm(r.name), A = t.rules.filter(r => r.quote || !o.rules.some(x => key(x) === key(r) && x.quote));
  const all = [...A, ...o.rules.filter(r => !A.some(x => key(x) === key(r)))].sort((a, b) => a.extra - b.extra);   // 保單沒列的給付排後面：超過 60 條時先捨
  const c = termsCheck({ ver: o.ver || t.ver, product: o.product || t.product, rules: all }, p).t, redo = /^沒寫條款版本|^「.*」沒有附原文|^保單上這些保障沒有對應|^條款規則超過/;   // 這幾種依合併後的規則重算
  c.ver = [...new Set(`${o.ver}；${t.ver}`.split('；'))].filter(Boolean).join('；').slice(0, 200);
  c.warn = [...new Set([all.length > 60 && `條款規則超過 60 條：最後 ${all.length - 60} 條沒存`, ...c.warn, ...[...t.warn, ...o.warn].filter(w => !redo.test(w))])].filter(Boolean).slice(0, 30);
  save(c);
}

// 全家條款進度：有效保單（含減額繳清、繳費期滿）有沒有匯入條款；醫療、意外、癌症、失能這幾類理賠規則最複雜，排前面
const PRI = ['hosp_real', 'surgery', 'hosp_day', 'cancer', 'critical', 'disability', 'ltc', 'acc_med', 'accident'];
const hit = (p, c) => { const r = termsRule(p, c); return !!r && (!!r.quote || !/沒寫給付細節/.test(termSum(r))) };
export function rowsOf(m) {
  return insOf(m).filter(p => p.status !== 'quote' && !OFF_ST.includes(p.status)).map(p => { const I = (p.items || []).filter(c => !itemOff(p, c)), miss = I.filter(c => !hit(p, c)).map(c => c.name);
    return { p, miss, st: !p.terms ? 0 : miss.length ? 1 : 2, pri: I.some(c => PRI.includes(c.cat)) ? 0 : 1, cats: [...new Set(I.map(c => INSCATK[c.cat]).filter(Boolean))].slice(0, 3) } }).sort((a, b) => a.st - b.st || a.pri - b.pri);
}
const ST = [['還沒有', 'warn'], ['一部分', 'warn'], ['有條款', 'ok']];
export function family() {
  const A = MEM.map(m => ({ m, L: rowsOf(m) })), all = A.flatMap(x => x.L), n = s => all.filter(x => x.st === s).length;
  const row = (m, { p, miss, st, cats }) => `<button class="rec" data-tf="${esc(p.id)}" data-tfm="${esc(m.id)}"><div class="m"><b>${esc(polName(p))}</b><small>${esc([p.start && '生效 ' + p.start, ...cats].filter(Boolean).join('・') || '還沒有保障項目')}</small>${st === 1 ? `<small>還缺：${esc(miss.slice(0, 2).join('、'))}${miss.length > 2 ? ` 等 ${miss.length} 項` : ''}</small>` : !st && old(p) ? '<small>民國 93 年底以前的保單，官方可能查不到</small>' : ''}</div><span class="tg ${ST[st][1]}">${ST[st][0]}</span><span class="chev">›</span></button>`;
  openSheet(sheetHead('📜 全家條款進度', '點一張保單，照步驟查條款；停售的也能查') + (all.length ? `
<div class="hl" style="margin-top:10px">有效保單 ${all.length} 張：<b>${n(2)}</b> 張有條款${n(1) ? `、<b>${n(1)}</b> 張只有一部分` : ''}、<b>${n(0)}</b> 張還沒有。<br>有了條款，理賠試算才會照天數、倍數、上限和等待期算。不用一次做完，每位家人排在最前面的先做（醫療、意外、癌症、失能的規則最複雜）。</div>
${A.filter(x => x.L.length).map(({ m, L }) => `<div class="h4">${esc(m.name)}（${L.filter(x => x.st === 2).length}／${L.length}）</div>${L.map(x => row(m, x)).join('')}`).join('')}` : '<div class="empty">還沒有保單。先用下面的方法把全家的保單加進來。</div>') + `
<div class="h4">怕有漏掉的保單？</div>
<div class="bl">壽險公會的「保險存摺」會列出自己當要保人或被保險人的人身保險，每位成年家人要自己申請</div>
<div class="bl">把保險存摺的 PDF 或截圖，用「📷 用 AI 匯入保單」加進來；上面沒有的就是漏掉的</div>
<div>${search('壽險公會 保險存摺 申請', '🔎 搜尋保險存摺')}<button ${LINK} data-poladd>📷 用 AI 匯入保單</button></div>
<p class="note">不算候選、停效、解約、滿期和終止的保單。清單只在這支手機上算，不會傳出去。</p>`);
}
