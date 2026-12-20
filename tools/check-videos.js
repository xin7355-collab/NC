#!/usr/bin/env node
// 影片清單檢查（在本機跑）：逐支問 YouTube oEmbed，標出下架（gone）和作者關閉嵌入（embed:false），更新檢查日期（checked）。
// 用法：NODE_USE_ENV_PROXY=1 node tools/check-videos.js 影片清單.json [--out 輸出.json] [--gap 1200]
//  - 一次只問一支、每支間隔 gap 毫秒（最少 500）；429／5xx／連不上用指數退避重試（429 照 Retry-After），5 次都不行就略過這支、清單照舊
//  - 連續 3 支都略過就停（多半是網路或被限流），剩下的原樣留著
//  - 輸出另存（預設 原檔名.checked.json），不覆蓋原檔；只連 www.youtube.com，User-Agent 用通用的程式名稱，不帶任何個人資料
//  - 清單不在 repo（只在本機），所以不放進 GitHub 定時排程
'use strict';
const fs = require('fs'), path = require('path');
const RID = /^[A-Za-z0-9_-]{11}$/, MAXN = 500, UA = 'KinwellVideoCheck/1.0', STOP = 3;
const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const oembed = id => `https://www.youtube.com/oembed?url=${encodeURIComponent('https://www.youtube.com/watch?v=' + id)}&format=json`;
const nap = ms => new Promise(r => setTimeout(r, ms));

// 一支影片：200＝還在、可以嵌入；401／403＝還在但作者關閉嵌入（也可能改成私人，要人工確認）；404／400＝下架或代碼無效
async function checkOne(id, { fetch: f = globalThis.fetch, sleep = nap, tries = 5, base = 2000, timeout = 15000 } = {}) {
  let last = '', ra = 0;
  for (let i = 0; i < tries; i++) {
    if (i) await sleep(Math.min(60000, Math.max(base * 2 ** (i - 1), ra * 1000)));
    ra = 0;
    try {
      const ac = new AbortController(), t = setTimeout(() => ac.abort(), timeout); let r;
      try { r = await f(oembed(id), { headers: { 'user-agent': UA, accept: 'application/json' }, signal: ac.signal }) } finally { clearTimeout(t) }
      if (r.status === 200) { let j = {}; try { j = await r.json() } catch (e) {} return { st: 'ok', title: typeof j?.title === 'string' ? j.title.trim() : '', channel: typeof j?.author_name === 'string' ? j.author_name.trim() : '' } }
      if (r.status === 401 || r.status === 403) return { st: 'noembed' };
      if (r.status === 404 || r.status === 400) return { st: 'gone' };
      last = 'HTTP ' + r.status; ra = Math.min(60, Math.max(0, parseInt(r.headers?.get?.('retry-after'), 10) || 0));
    } catch (e) { last = e?.name === 'AbortError' ? '逾時' : '連不上' }
  }
  return { st: 'skip', why: last };
}

// 整份清單：照順序一支一支查；代碼不對的原樣留著（App 匯入時會略過）
async function checkList(d, { fetch, sleep = nap, gap = 1200, day = ymd(), max = MAXN, tries, base, log = () => {} } = {}) {
  const A = Array.isArray(d?.videos) ? d.videos : [], out = [], rep = { total: A.length, ok: 0, gone: [], noembed: [], skip: [], renamed: [], bad: [] };
  let n = 0, miss = 0, stop = '';
  for (const x of A) {
    if (!x || typeof x !== 'object' || !RID.test(x.id)) { rep.bad.push(String(x?.id ?? x?.url ?? '').slice(0, 60)); out.push(x); continue }
    if (stop || n >= max) { rep.skip.push({ id: x.id, name: x.name, why: stop || `一次最多查 ${max} 支` }); out.push(x); continue }
    if (n++) await sleep(gap);
    const r = await checkOne(x.id, { fetch, sleep, tries, base }), y = { ...x };
    if (r.st === 'ok') { y.checked = day; delete y.gone; delete y.embed; rep.ok++;
      if (r.title && r.title !== x.title) { if (x.title) rep.renamed.push({ id: x.id, name: x.name, from: x.title, to: r.title }); y.title = r.title }
      if (r.channel && !x.channel) y.channel = r.channel }
    else if (r.st === 'noembed') { y.checked = day; y.embed = false; delete y.gone; rep.noembed.push({ id: x.id, name: x.name }) }
    else if (r.st === 'gone') { y.checked = day; y.gone = /^\d{4}-\d{2}-\d{2}$/.test(String(x.gone)) ? x.gone : day; rep.gone.push({ id: x.id, name: x.name }) }
    else rep.skip.push({ id: x.id, name: x.name, why: r.why });
    miss = r.st === 'skip' ? miss + 1 : 0; if (miss >= STOP) stop = `前面連續 ${STOP} 支都查不到（${r.why}），停止檢查`;
    out.push(y); log(`${n}. ${x.id} ${r.st}${r.why ? '（' + r.why + '）' : ''}`);
  }
  return { list: { ...d, updated: day, videos: out }, rep };
}

function report(rep, out) {
  const L = (t, a, f) => a.length ? [`${t}（${a.length} 支）`, ...a.slice(0, 80).map(f)] : [];
  return [`影片清單檢查：共 ${rep.total} 支，正常 ${rep.ok} 支`,
    ...L('⛔ 下架或代碼無效（已標 gone，App 不再推薦）', rep.gone, x => `  ${x.id} ${x.name || ''}`),
    ...L('↗ 作者關閉嵌入或改成私人（已標 embed:false，請到 YouTube 確認）', rep.noembed, x => `  ${x.id} ${x.name || ''}`),
    ...L('… 略過（清單照舊，之後再查）', rep.skip, x => `  ${x.id} ${x.name || ''}：${x.why}`),
    ...L('✎ 原標題改了（已更新）', rep.renamed, x => `  ${x.id} ${x.name || ''}：${x.from} → ${x.to}`),
    ...L('✗ 代碼不對（原樣留著）', rep.bad, x => `  ${x}`),
    out ? `已存成 ${out}（原檔沒動）` : ''].filter(Boolean).join('\n');
}

const USAGE = '用法：NODE_USE_ENV_PROXY=1 node tools/check-videos.js 影片清單.json [--out 輸出.json] [--gap 1200]';
async function main(argv = process.argv.slice(2), deps = {}) {
  let inp = '', out = '', gap = 1200;
  for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a === '--out') out = argv[++i] || ''; else if (a === '--gap') gap = Math.max(500, +argv[++i] || 1200); else if (a === '-h' || a === '--help') { console.log(USAGE); return 0 } else inp = a }
  if (!inp) { console.error(USAGE); return 2 }
  let d; try { d = JSON.parse(fs.readFileSync(inp, 'utf8')) } catch (e) { console.error(`讀不到影片清單：${inp}（要是 kinwell-videos 的 JSON 檔）`); return 2 }
  if (!Array.isArray(d?.videos)) { console.error('這個檔案裡沒有 videos：要是 App 匯出、或整理好的 kinwell-videos 影片清單檔'); return 2 }
  out = out || inp.replace(/\.json$/i, '') + '.checked.json';
  if (path.resolve(out) === path.resolve(inp)) { console.error('輸出檔不能跟原檔同一個：這個程式不覆蓋原檔'); return 2 }
  if (!deps.fetch && process.env.HTTPS_PROXY && !process.env.NODE_USE_ENV_PROXY) console.error('提醒：這台機器要經過 proxy 連外，請在指令前面加 NODE_USE_ENV_PROXY=1，不然每支都會連不上');
  const { list, rep } = await checkList(d, { gap, fetch: deps.fetch, sleep: deps.sleep, log: deps.log || (s => process.stderr.write(s + '\n')) });
  fs.writeFileSync(out, JSON.stringify(list, null, 1) + '\n');
  console.log(report(rep, out));
  return rep.skip.length ? 1 : 0;
}

if (require.main === module) main().then(c => process.exit(c), e => { console.error('檢查程式出錯：' + (e?.message || e)); process.exit(2) });
module.exports = { checkOne, checkList, report, main, oembed, UA };
