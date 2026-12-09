// 描画負荷の計測ツール。tools/bench.html から使う。
// 描画方式（WebGL／Canvas）× 場面 ごとに、表示数を増やしながらfpsを測る。
// 描画方式はゲーム起動後に変えられないので、組み合わせごとにページを読み直して進める。
(function () {
  const STORE = 'mineHarvest.bench';
  const RENDERERS = ['webgl', 'canvas'];
  const SCENARIOS = {
    static: '止まった画像（地面・作物）',
    multi: '止まった画像・10種類混在（アトラスなし）',
    churn: '動く石片・作って消す（今の実装）',
    pool: '動く石片・使い回し（プール）',
  };
  const STEPS_FULL = [250, 500, 1000, 2000, 4000, 8000, 16000];
  const STEPS_QUICK = [250, 1000];
  const WARMUP_MS = 500, MEASURE_MS = 1500;

  const params = new URLSearchParams(location.search);
  const quick = params.get('quick') === '1';
  const STEPS = quick ? STEPS_QUICK : STEPS_FULL;
  const MEASURE = quick ? 400 : MEASURE_MS;

  const combos = [];
  for (const r of RENDERERS) for (const s in SCENARIOS) combos.push({ r, s });

  const load = () => { try { return JSON.parse(localStorage.getItem(STORE)) || null; } catch (e) { return null; } };
  const save = (d) => localStorage.setItem(STORE, JSON.stringify(d));

  // 画像の読み込み確認でエラーが出たかを数える
  const errors = [];
  window.addEventListener('error', (e) => errors.push(String(e.message)));
  const origErr = console.error;
  console.error = function (...a) { errors.push(a.map(String).join(' ')); origErr.apply(console, a); };

  function goto(idx, extra = '') {
    const c = combos[idx];
    location.href = location.pathname + `?r=${c.r}&run=${idx}${quick ? '&quick=1' : ''}${extra}`;
  }

  // XHRで画像を読めるか（Phaser標準の読み込み方法）
  function checkXhr() {
    return new Promise((res) => {
      try {
        const x = new XMLHttpRequest();
        x.open('GET', 'bench/sample.png');
        x.responseType = 'blob';
        x.onload = () => res(x.status === 200 || (x.status === 0 && x.response && x.response.size > 0));
        x.onerror = () => res(false);
        x.send();
      } catch (e) { res(false); }
    });
  }

  function summaryText(d) {
    const lines = [];
    lines.push(`環境: ${d.env.ua} / 画面 ${d.env.screen} dpr${d.env.dpr} / 更新 約${d.env.refresh}fps`);
    for (const r of RENDERERS) {
      const ic = d.images[r];
      if (ic) lines.push(`画像[${r}]: 方式=${ic.actual} 生成=${ic.generated} ファイル=${ic.file} base64=${ic.base64} XHR=${ic.xhr}`);
    }
    for (const c of combos) {
      const res = d.results[c.r + ':' + c.s];
      if (!res) continue;
      lines.push(`[${c.r} ${c.s}] ` + res.map((x) => `${x.n}:${x.fps}${x.worst ? '/' + x.worst + 'ms' : ''}`).join(' '));
    }
    lines.push('数値の見方 = 表示数:平均fps/遅いフレーム(上位5%)の時間');
    return lines.join('\n');
  }

  window.BenchScene = class BenchScene extends Phaser.Scene {
    constructor() { super('Bench'); }

    create() {
      this.cameras.main.setBackgroundColor('#202028');
      this.makeTextures();
      this.run = params.has('run') ? +params.get('run') : null;
      if (this.run !== null) this.startRun();
      else this.showTop();
    }

    makeTextures() {
      const colors = [0x9a9aa3, 0xd9853b, 0x7cc86a, 0xe8394a, 0x5a9bd5, 0xf2d16b, 0xb05cff, 0xa9784e, 0xffffff, 0x3fa34d];
      colors.forEach((c, i) => {
        const g = this.make.graphics({ x: 0, y: 0, add: false });
        g.fillStyle(c, 1); g.fillRoundedRect(2, 4, 28, 26, 6);
        g.generateTexture('gen_' + i, 32, 32); g.destroy();
      });
    }

    // ---------- 最初の画面 ----------
    showTop() {
      const d = load();
      const r = this.game.renderer.type === Phaser.WEBGL ? 'WebGL' : 'Canvas';
      UI.text(this, 24, 20, '描画負荷の計測', 24, '#f2d16b');
      UI.text(this, 24, 60, [
        `今の描画方式：${r}`,
        `組み合わせ：描画方式2 × 場面${Object.keys(SCENARIOS).length}（全部で最大${Math.ceil(combos.length * STEPS.length * (WARMUP_MS + MEASURE) / 60000 + 0.5)}分）`,
        '計測中は他のアプリを閉じ、このウィンドウを前面のままにする',
      ].join('\n'), 14, '#c9c0d6').setLineSpacing(4);
      if (d && d.done) {
        UI.text(this, 24, 140, summaryText(d), 12, '#ffffff').setLineSpacing(3).setWordWrapWidth(900);
      }
      this.openTopMenu(d);
    }

    openTopMenu(d, msg) {
      const items = [{ label: '全部測る', onSelect: () => this.startAll() }];
      if (d && d.done) {
        items.push({ label: '結果をコピー（チャットに貼る用）', onSelect: () => { this.copy(summaryText(d)); this.openTopMenu(d, 'コピーした'); } });
        items.push({ label: '結果をファイルに保存', onSelect: () => { this.download(d); this.openTopMenu(d, '保存した'); } });
      }
      const title = msg ? `決定：Space／A　${msg}` : '決定：Space／A';
      this.menu = new UI.Menu(this, { title, width: 360, y: d && d.done ? 400 : null, onCancel: false }, items);
    }

    copy(text) {
      if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
    }

    download(d) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([summaryText(d) + '\n\n' + JSON.stringify(d, null, 1)], { type: 'text/plain' }));
      a.download = 'bench_result.txt';
      a.click();
    }

    startAll() {
      const env = {
        ua: (navigator.userAgent.match(/(Edg|Chrome|Firefox|Safari)\/[\d]+/) || ['不明'])[0],
        screen: `${screen.width}x${screen.height}`,
        dpr: window.devicePixelRatio,
        refresh: 0,
      };
      save({ env, images: {}, results: {}, done: false });
      goto(0, '&first=1');
    }

    // ---------- 計測 ----------
    async startRun() {
      const d = load();
      if (!d) { this.showTop(); return; }
      const c = combos[this.run];
      this.combo = c;
      this.label = UI.text(this, 12, 10, '', 14, '#ffffff').setDepth(10).setStroke('#000000', 3);

      // 描画方式ごとに1回だけ、画像の読み込み方法を確認する
      if (!d.images[c.r]) {
        const actual = this.game.renderer.type === Phaser.WEBGL ? 'webgl' : 'canvas';
        const base64ok = await new Promise((res) => {
          this.textures.once('addtexture', () => res(true));
          this.textures.once('onerror', () => res(false));
          this.textures.addBase64('b64_img', window.BENCH_SAMPLE_BASE64);
          setTimeout(() => res(false), 2000);
        });
        // 画像ファイルを <img> で読み、テクスチャにできるか試す。
        // file:// + WebGL では「cross-origin data」で失敗することがある
        let fileErr = '';
        const fileOk = await new Promise((res) => {
          const img = new Image();
          img.onload = () => {
            try { this.textures.addImage('file_img', img); this.add.image(400, 300, 'file_img').destroy(); res(true); }
            catch (e) { fileErr = String(e.message || e); if (this.textures.exists('file_img')) this.textures.remove('file_img'); res(false); }
          };
          img.onerror = () => { fileErr = '画像を読めない'; res(false); };
          img.src = 'bench/sample.png';
        });
        if (fileErr) errors.push(fileErr);
        d.images[c.r] = {
          actual, generated: 'OK', file: fileOk ? 'OK' : 'NG', base64: base64ok ? 'OK' : 'NG',
          xhr: (await checkXhr()) ? 'OK' : 'NG', errors: errors.slice(0, 3).map((e) => e.slice(0, 120)),
        };
        save(d);
      }
      // 使う画像：ファイル→base64→生成 の順で使えるもの。どれでも1枚の画像を描く負荷は同じ
      if (d.images[c.r].file === 'OK' && !this.textures.exists('file_img')) await this.addFileImage();
      if (d.images[c.r].base64 === 'OK' && !this.textures.exists('b64_img')) await this.addB64();
      this.tex = this.textures.exists('file_img') ? 'file_img' : this.textures.exists('b64_img') ? 'b64_img' : 'gen_0';

      if (params.get('first') === '1') d.env.refresh = await this.measureIdle();
      save(d);

      const res = [];
      for (const n of STEPS) {
        this.setup(n);
        this.label.setText(`[${c.r} ${c.s}] ${SCENARIOS[c.s]}\n表示数 ${n}　計測中…（${this.run + 1}/${combos.length}）`);
        await this.wait(WARMUP_MS);
        const m = await this.measure(MEASURE);
        res.push({ n, fps: m.fps, worst: m.worst });
        this.clear();
        if (m.fps < Math.min(30, (d.env.refresh || 60) * 0.5)) break;   // 十分重くなったら打ち切り
      }
      d.results[c.r + ':' + c.s] = res;
      if (this.run + 1 < combos.length) { save(d); goto(this.run + 1); }
      else {
        d.done = true; save(d);
        location.href = location.pathname + (quick ? '?quick=1' : '');
      }
    }

    addFileImage() {
      return new Promise((res) => {
        const img = new Image();
        img.onload = () => { try { this.textures.addImage('file_img', img); } catch (e) { /* 失敗時は他の画像を使う */ } res(); };
        img.onerror = () => res();
        img.src = 'bench/sample.png';
      });
    }

    addB64() {
      return new Promise((res) => {
        this.textures.once('addtexture', () => res());
        this.textures.addBase64('b64_img', window.BENCH_SAMPLE_BASE64);
        setTimeout(res, 2000);
      });
    }

    wait(ms) { return new Promise((res) => this.time.delayedCall(ms, res)); }

    measure(ms) {
      return new Promise((res) => {
        const deltas = [];
        const onStep = (t, dt) => deltas.push(dt);
        this.game.events.on('step', onStep);
        setTimeout(() => {
          this.game.events.off('step', onStep);
          const sum = deltas.reduce((a, b) => a + b, 0);
          const sorted = deltas.slice().sort((a, b) => b - a);
          const worst = sorted[Math.max(0, Math.floor(sorted.length * 0.05) - 1)] || 0;
          res({ fps: Math.round(1000 / (sum / Math.max(1, deltas.length))), worst: Math.round(worst) });
        }, ms);
      });
    }

    async measureIdle() { await this.wait(300); return (await this.measure(1000)).fps; }

    setup(n) {
      this.objs = [];
      this.chips = [];
      const s = this.combo.s;
      if (s === 'static' || s === 'multi') {
        for (let i = 0; i < n; i++) {
          const key = s === 'multi' ? 'gen_' + (i % 10) : this.tex;
          this.objs.push(this.add.image(Math.random() * 960, Math.random() * 540, key));
        }
      } else {
        for (let i = 0; i < n; i++) this.chips.push(this.newChip());
      }
    }

    newChip(reuse) {
      const s = reuse || this.add.image(0, 0, this.tex).setScale(0.25);
      s.setPosition(Math.random() * 960, 300 + Math.random() * 100).setAlpha(1);
      const a = -Math.PI * (0.1 + Math.random() * 0.8);
      const sp = 100 + Math.random() * 200;
      return { s, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 300 + Math.random() * 400 };
    }

    clear() {
      for (const o of this.objs || []) o.destroy();
      for (const c of this.chips || []) c.s.destroy();
      this.objs = []; this.chips = [];
    }

    update(time, delta) {
      Input.update(time);
      if (this.menu && !this.menu.closed) this.menu.update();
      if (!this.chips || this.chips.length === 0) return;
      const dt = delta / 1000;
      const pool = this.combo.s === 'pool';
      for (let i = 0; i < this.chips.length; i++) {
        const c = this.chips[i];
        c.vy += 900 * dt; c.s.x += c.vx * dt; c.s.y += c.vy * dt;
        c.life -= delta;
        c.s.setAlpha(Math.min(1, c.life / 200));
        if (c.life <= 0) {
          if (pool) this.chips[i] = this.newChip(c.s);
          else { c.s.destroy(); this.chips[i] = this.newChip(); }
        }
      }
    }
  };

  window.BENCH_RENDERER = params.get('r') === 'canvas' ? Phaser.CANVAS : Phaser.WEBGL;
})();
