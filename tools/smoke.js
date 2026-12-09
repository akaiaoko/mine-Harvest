// 動作確認スクリプト（Claude Code用）。結果は1項目1行の PASS/FAIL だけ出す。
// 使い方：node tools/smoke.js [demo|mining|bench|all] [--shots]
//   --shots を付けると tools/out/ に画面写真を保存する（gitには入れない）
//   --full を付けると bench を短縮せずに流す
// 毎回全部は流さない。変更した部分に関係する項目だけ指定して流す。
const path = require('path');
const fs = require('fs');
let chromium;
try { ({ chromium } = require('playwright')); }
catch (e) { ({ chromium } = require(path.join(require('child_process').execSync('npm root -g').toString().trim(), 'playwright'))); }

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(__dirname, 'out');
const url = (f) => 'file://' + path.join(ROOT, f);
const args = process.argv.slice(2);
const shots = args.includes('--shots');
const full = args.includes('--full');   // bench を本計測で流す（数分かかる）
const target = args.find((a) => !a.startsWith('--')) || 'all';

let failed = 0;
function check(name, ok, detail = '') {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`);
}

async function open(browser, file) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url(file));
  await page.waitForFunction(() => window.game && window.game.isBooted, null, { timeout: 10000 });
  await page.waitForTimeout(500);
  const tap = async (k, ms = 50) => { await page.keyboard.down(k); await page.waitForTimeout(ms); await page.keyboard.up(k); await page.waitForTimeout(60); };
  const shot = async (name) => { if (shots) { fs.mkdirSync(OUT, { recursive: true }); await page.screenshot({ path: path.join(OUT, name + '.png') }); } };
  return { ctx, page, errors, tap, shot };
}

function summary(d) {
  const lines = [];
  for (const r in d.images) { const i = d.images[r]; lines.push(`     画像[${r}] 方式=${i.actual} ファイル=${i.file} base64=${i.base64} XHR=${i.xhr}`); }
  for (const k in d.results) lines.push(`     [${k}] ` + d.results[k].map((x) => `${x.n}:${x.fps}`).join(' '));
  return lines.join('\n');
}

const tests = {
  // 練習デモ：新規開始 → 耕す・水・植える → 4日 → 収穫 → 出荷 → 寝る → セーブ → 読み直し
  async demo(browser) {
    const { ctx, page, errors, tap, shot } = await open(browser, 'index.html');
    await page.evaluate(() => localStorage.clear());
    await page.reload(); await page.waitForTimeout(600);
    await tap('Space'); await page.waitForTimeout(300);
    check('demo: タイトル→牧場', await page.evaluate(() => game.scene.isActive('Farm')));
    await page.evaluate(() => { const s = game.scene.getScene('Farm'); s.player.setPosition(10 * 32 + 16, 6 * 32 + 28); s.setFacing('down'); });
    await tap('Digit1'); await tap('Space'); await tap('Digit2'); await tap('Space'); await tap('Digit3'); await tap('Space');
    const t = await page.evaluate(() => game.scene.getScene('Farm').state.farm['10,7']);
    check('demo: 耕す・水やり・植える', t.tilled && t.watered && t.crop && t.crop.id === 'turnip');
    await page.evaluate(() => { const sc = game.scene.getScene('Farm'); const s = sc.state; for (let i = 0; i < 4; i++) { s.farm['10,7'].watered = true; GameState.advanceDay(s, false); } sc.refreshAllTiles(); });
    await tap('Space');
    const items = await page.evaluate(() => game.scene.getScene('Farm').state.items.turnip);
    check('demo: 4日で収穫', items === 1);
    await page.evaluate(() => { const sc = game.scene.getScene('Farm'); sc.ship('turnip'); sc.sleep(false); });
    await shot('demo_sleep');
    await tap('Space');
    const st = await page.evaluate(() => { const s = game.scene.getScene('Farm').state; return { money: s.money, day: s.day }; });
    check('demo: 出荷→翌朝入金', st.money === 200 - 0 + 60, `money=${st.money}`);
    await page.reload(); await page.waitForTimeout(600);
    await tap('Space'); await page.waitForTimeout(300);
    const day = await page.evaluate(() => game.scene.isActive('Farm') && game.scene.getScene('Farm').state.day);
    check('demo: セーブ→つづきから', day === st.day, `day=${day}`);
    check('demo: エラーなし', errors.length === 0, errors.slice(0, 2).join(' | '));
    await ctx.close();
  },

  // 割り心地テスト：SE読み込み → 叩いて割る → 書き出し
  async mining(browser) {
    const { ctx, page, errors, tap, shot } = await open(browser, 'mining-test.html');
    await page.evaluate(() => localStorage.clear());
    await tap('Space');
    await page.waitForFunction(() => Sound.ready, null, { timeout: 5000 });
    const n = await page.evaluate(() => Object.keys(Sound.buffers).length);
    const expected = fs.readdirSync(path.join(ROOT, 'assets/se')).filter((f) => /\.(mp3|ogg|wav)$/i.test(f)).length;
    check('mining: SE読み込み', n === expected, `${n}/${expected}`);
    for (let i = 0; i < 3; i++) { await tap('Space'); await page.waitForTimeout(200); }
    await shot('mining_break');
    check('mining: 割れる', await page.evaluate(() => game.scene.getScene('MiningTest').broken));
    const dl = page.waitForEvent('download');
    await tap('KeyP');
    const body = fs.readFileSync(await (await dl).path(), 'utf8');
    check('mining: 書き出し', body.includes('window.GAME_DATA.miningFeel'));
    check('mining: エラーなし', errors.length === 0, errors.slice(0, 2).join(' | '));
    await ctx.close();
  },

  // 描画計測ツール：短縮版で最後まで流れるか（数値は参考にならない）
  async bench(browser) {
    const { ctx, page, errors, tap, shot } = await open(browser, full ? 'tools/bench.html' : 'tools/bench.html?quick=1');
    await page.evaluate(() => localStorage.clear());
    await tap('Space');
    await page.waitForFunction(() => { try { return JSON.parse(localStorage.getItem('mineHarvest.bench')).done; } catch (e) { return false; } }, null, { timeout: full ? 900000 : 120000 });
    await page.waitForTimeout(800);
    await shot('bench_result');
    const d = await page.evaluate(() => JSON.parse(localStorage.getItem('mineHarvest.bench')));
    check('bench: 全組み合わせ完走', Object.keys(d.results).length === 8, `${Object.keys(d.results).length}/8`);
    console.log(summary(d));
    // XHRの失敗は「XHRで読めるか」の確認そのものなので除外する
    const unexpected = errors.filter((e) => !/XMLHttpRequest|ERR_FAILED/.test(e));
    check('bench: エラーなし', unexpected.length === 0, unexpected.slice(0, 2).join(' | '));
    await ctx.close();
  },
};

(async () => {
  const browser = await chromium.launch();
  const names = target === 'all' ? Object.keys(tests) : [target];
  for (const n of names) {
    if (!tests[n]) { console.log(`不明な項目: ${n}（demo|mining|bench|all）`); failed++; continue; }
    try { await tests[n](browser); } catch (e) { check(`${n}: 実行`, false, e.message.split('\n')[0]); }
  }
  await browser.close();
  console.log(failed ? `FAILED ${failed}` : 'ALL PASS');
  process.exit(failed ? 1 : 0);
})();
