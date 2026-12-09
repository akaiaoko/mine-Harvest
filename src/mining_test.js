// 割り心地テスト（DESIGN.md 15章）。岩を1つ置いて叩くだけ。
// 右の一覧で数値を変え、気持ちいい値を data/mining_feel.js として書き出す。
(function () {
  const STORE_KEY = 'mineHarvest.miningFeel';
  const ROCK_SCALE = 4;            // 32px の岩を4倍で表示
  const ROCK_X = 280, ROCK_Y = 250;
  const GROUND_Y = ROCK_Y + 64;    // 中身が着地する高さ

  const ROCK_TYPES = ['normal', 'ore', 'gem'];
  const ROCK_NAMES = { normal: '普通の石', ore: '鉱石の岩', gem: '原石の岩' };
  const RARITIES = ['random', 'r', 'sr', 'ssr', 'ur', 'legend'];
  const RARITY_NAMES = { random: 'ランダム', r: 'R', sr: 'SR', ssr: 'SSR', ur: 'UR', legend: 'レジェンド' };
  const RARITY_COLORS = { r: 0xffffff, sr: 0x4da3ff, ssr: 0xb05cff, ur: 0xffcc33, legend: 0xff66cc };
  const RARITY_WEIGHTS = { r: 50, sr: 30, ssr: 13, ur: 6, legend: 1 };

  const clone = (o) => JSON.parse(JSON.stringify(o));
  const defaults = () => clone(window.GAME_DATA.miningFeel);

  function loadFeel() {
    const base = defaults();
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      if (saved) return Object.assign(base, saved, { hits: Object.assign(base.hits, saved.hits) });
    } catch (e) { /* 壊れていたら初期値 */ }
    return base;
  }

  window.MiningTestScene = class MiningTestScene extends Phaser.Scene {
    constructor() { super('MiningTest'); }

    create() {
      this.feel = loadFeel();
      this.rockType = 'normal';
      this.rarity = 'random';
      this.sel = 0;
      this.chips = [];
      this.cooldown = 0;
      this.hitStop = 0;
      this.shakeLeft = 0;
      this.jiggleLeft = 0;
      this.respawnAt = 0;
      this.hitCount = 0;

      this.makeTextures();
      this.cameras.main.setBackgroundColor('#2a2433');

      // 揺らす対象（岩・石片・中身）。右の一覧は揺らさない
      this.world = this.add.container(0, 0);
      this.world.add(this.add.rectangle(0, GROUND_Y, 560, 540 - GROUND_Y, 0x3a3140).setOrigin(0));
      this.rock = this.add.image(ROCK_X, ROCK_Y, 'rock_normal_0').setScale(ROCK_SCALE);
      this.world.add(this.rock);

      this.buildParams();
      this.buildPanel();
      this.info = UI.text(this, 20, 16, '', 15, '#ffffff');
      this.hint = UI.text(this, 20, 470, [
        '叩く：Space／A　　項目選択：↑↓　　値を変える：←→',
        '書き出し：P／Start　　初期値に戻す：Backspace／Back',
      ].join('\n'), 13, '#c9c0d6').setLineSpacing(4);
      this.status = UI.text(this, 20, 40, '', 13, '#9fd0ff');
      this.msg = UI.text(this, 280, 420, '', 15, '#f2d16b').setOrigin(0.5);

      this.spawnRock();
    }

    // ---------- 仮の絵 ----------
    makeTextures() {
      const tex = (key, w, h, draw) => {
        if (this.textures.exists(key)) return;
        const g = this.make.graphics({ x: 0, y: 0, add: false });
        draw(g); g.generateTexture(key, w, h); g.destroy();
      };
      const base = { normal: [0x9a9aa3, 0x7c7c86], ore: [0x8f8a86, 0x6f6a66], gem: [0x8a86a0, 0x6a6680] };
      const dots = { normal: null, ore: 0xd9853b, gem: 0xb4f0ff };
      for (const t of ROCK_TYPES) {
        for (let stage = 0; stage < 3; stage++) {
          tex(`rock_${t}_${stage}`, 32, 32, (g) => {
            g.fillStyle(base[t][1], 1); g.fillRoundedRect(2, 6, 28, 24, 6);
            g.fillStyle(base[t][0], 1); g.fillRoundedRect(3, 5, 26, 21, 6);
            if (dots[t]) { g.fillStyle(dots[t], 1); for (const [x, y] of [[8, 11], [19, 9], [14, 18], [23, 17]]) g.fillRect(x, y, 3, 3); }
            g.lineStyle(1, 0x2a2433, 1);
            if (stage >= 1) { g.lineBetween(15, 5, 13, 12); g.lineBetween(13, 12, 17, 17); }
            if (stage >= 2) { g.lineBetween(17, 17, 12, 25); g.lineBetween(13, 12, 7, 15); g.lineBetween(17, 17, 24, 21); }
          });
        }
      }
      tex('chip_0', 3, 3, (g) => { g.fillStyle(0xb0b0b8, 1); g.fillRect(0, 0, 3, 3); });
      tex('chip_1', 2, 2, (g) => { g.fillStyle(0x8a8a94, 1); g.fillRect(0, 0, 2, 2); });
      tex('dust', 16, 16, (g) => { g.fillStyle(0xd8d0c8, 1); g.fillCircle(8, 8, 8); });
      tex('item_normal', 16, 16, (g) => { g.fillStyle(0xa0a0a8, 1); g.fillRoundedRect(2, 4, 12, 10, 3); });
      tex('item_ore', 16, 16, (g) => { g.fillStyle(0xd9853b, 1); g.fillRoundedRect(2, 3, 12, 11, 3); g.fillStyle(0xffb46b, 1); g.fillRect(5, 5, 3, 3); });
      tex('item_gem', 16, 16, (g) => { g.fillStyle(0x7c7c86, 1); g.fillCircle(8, 9, 6); g.fillStyle(0xffffff, 1); g.fillRect(7, 5, 2, 5); g.fillRect(7, 11, 2, 2); });
      tex('glow', 32, 32, (g) => { for (let r = 16; r > 0; r -= 2) { g.fillStyle(0xffffff, 0.08); g.fillCircle(16, 16, r); } });
    }

    // ---------- 調整項目 ----------
    buildParams() {
      const f = () => this.feel;
      const num = (label, key, min, max, step, unit = '') => ({
        label, get: () => f()[key], set: (v) => { f()[key] = v; }, min, max, step,
        fmt: (v) => (step < 1 ? v.toFixed(2) : String(v)) + unit,
      });
      const bool = (label, key) => ({
        label, get: () => f()[key], toggle: () => { f()[key] = !f()[key]; }, fmt: (v) => (v ? 'あり' : 'なし'),
      });
      this.params = [
        { label: '岩の種類（テスト用）', get: () => this.rockType, cycle: (d) => { this.rockType = cyc(ROCK_TYPES, this.rockType, d); this.spawnRock(); }, fmt: (v) => ROCK_NAMES[v], local: true },
        { label: '原石のレア度（テスト用）', get: () => this.rarity, cycle: (d) => { this.rarity = cyc(RARITIES, this.rarity, d); }, fmt: (v) => RARITY_NAMES[v], local: true },
        { label: '叩く回数（この岩）', get: () => f().hits[this.rockType], set: (v) => { f().hits[this.rockType] = v; this.spawnRock(); }, min: 1, max: 30, step: 1, fmt: String },
        num('ヒビ1段目（残りHP割合）', 'crack1Ratio', 0, 1, 0.05),
        num('ヒビ2段目（残り回数）', 'crack2Remaining', 0, 10, 1, '回'),
        num('連打の間隔', 'hitCooldownMs', 0, 500, 10, 'ms'),
        num('振りかぶり（振る音→当たる）', 'swingLeadMs', 0, 300, 10, 'ms'),
        num('ヒットストップ', 'hitStopMs', 0, 200, 5, 'ms'),
        num('画面の揺れ 強さ', 'shakePx', 0, 12, 1, 'px'),
        num('画面の揺れ 長さ', 'shakeMs', 0, 400, 10, 'ms'),
        num('岩の揺れ', 'rockJigglePx', 0, 10, 1, 'px'),
        num('白く光る長さ', 'flashMs', 0, 200, 10, 'ms'),
        num('石片の数（叩く）', 'chipCount', 0, 30, 1, '個'),
        num('石片の数（割れる）', 'breakChipCount', 0, 60, 1, '個'),
        num('石片の速さ', 'chipSpeed', 40, 500, 10),
        num('音の高さ 最初', 'pitchStart', 0.5, 2, 0.05, '倍'),
        num('音の高さ 1回ごと', 'pitchStepSemitone', 0, 4, 0.25, '半音'),
        { label: '割れる音', get: () => f().breakSound, cycle: (d) => { f().breakSound = cyc(['break_0', 'break_1'], f().breakSound, d); }, fmt: (v) => (v === 'break_0' ? 'ガラ' : 'パカ') },
        num('割れる音の高さ', 'breakPitch', 0.5, 2, 0.05, '倍'),
        num('中身の跳ねる高さ', 'itemPopPx', 0, 120, 5, 'px'),
        num('音量', 'volume', 0, 1, 0.05),
        bool('ヒビの音', 'crackSound'),
        bool('着地の音', 'landSound'),
      ];
      function cyc(list, cur, d) { return list[(list.indexOf(cur) + d + list.length) % list.length]; }
    }

    buildPanel() {
      const x = 572, y = 14, lineH = 21;
      this.add.rectangle(x - 8, 0, 960 - x + 8, 540, 0x1d1826, 0.95).setOrigin(0);
      this.rows = this.params.map((p, i) => ({
        label: UI.text(this, x + 14, y + i * lineH, p.label, 13, '#c9c0d6'),
        value: UI.text(this, 946, y + i * lineH, '', 13, '#ffffff').setOrigin(1, 0),
      }));
      this.cursor = UI.text(this, x, y, '▶', 13, '#f2d16b');
      this.refreshPanel();
    }

    refreshPanel() {
      this.params.forEach((p, i) => {
        const r = this.rows[i];
        const sel = i === this.sel;
        r.label.setColor(sel ? '#ffffff' : (p.local ? '#8fb8d8' : '#c9c0d6'));
        r.value.setText(p.fmt(p.get())).setColor(sel ? '#f2d16b' : '#ffffff');
      });
      this.cursor.setY(this.rows[this.sel].label.y);
    }

    changeParam(d) {
      const p = this.params[this.sel];
      if (p.cycle) p.cycle(d);
      else if (p.toggle) p.toggle();
      else {
        const v = Math.round((p.get() + d * p.step) / p.step) * p.step;
        p.set(Math.min(p.max, Math.max(p.min, +v.toFixed(4))));
      }
      if (!p.local) this.saveFeel();
      this.refreshPanel();
    }

    saveFeel() { try { localStorage.setItem(STORE_KEY, JSON.stringify(this.feel)); } catch (e) { /* 保存できなくても続ける */ } }

    // data/mining_feel.js の形で書き出す（ダウンロード＋クリップボード）
    exportFeel() {
      const body = '// 割り心地の調整値。mining-test.html の「書き出し」で作ったファイルで上書きする\n'
        + 'window.GAME_DATA = window.GAME_DATA || {};\n'
        + 'window.GAME_DATA.miningFeel = ' + JSON.stringify(this.feel, null, 2) + ';\n';
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([body], { type: 'text/javascript' }));
      a.download = 'mining_feel.js';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      if (navigator.clipboard) navigator.clipboard.writeText(body).catch(() => {});
      this.showMsg('mining_feel.js を書き出した → data/ に上書きする');
    }

    resetFeel() {
      this.feel = defaults();
      this.saveFeel();
      this.spawnRock();
      this.refreshPanel();
      this.showMsg('初期値（data/mining_feel.js）に戻した');
    }

    showMsg(t) {
      this.msg.setText(t).setAlpha(1);
      this.tweens.killTweensOf(this.msg);
      this.tweens.add({ targets: this.msg, alpha: 0, delay: 2000, duration: 400 });
    }

    // ---------- 叩く ----------
    spawnRock() {
      this.maxHp = this.feel.hits[this.rockType];
      this.hp = this.maxHp;
      this.hitCount = 0;
      this.broken = false;
      this.respawnAt = 0;
      this.rock.setTexture(`rock_${this.rockType}_0`).setVisible(true).setAlpha(1).clearTint().setPosition(ROCK_X, ROCK_Y);
      if (this.item) { this.item.destroy(); this.item = null; }
      if (this.glow) { this.glow.destroy(); this.glow = null; }
    }

    crackStage() {
      if (this.hp <= this.feel.crack2Remaining) return 2;
      if (this.hp <= this.maxHp * this.feel.crack1Ratio) return 1;
      return 0;
    }

    hit() {
      if (this.broken || this.cooldown > 0) return;
      this.cooldown = this.feel.hitCooldownMs;
      if (this.feel.swingLeadMs > 0) {
        Sound.play('swing', { volume: this.feel.volume });
        this.time.delayedCall(this.feel.swingLeadMs, () => this.impact());
      } else this.impact();
    }

    impact() {
      if (this.broken) return;
      const f = this.feel;
      const before = this.crackStage();
      this.hp -= 1;
      this.hitCount += 1;

      if (this.hp <= 0) { this.breakRock(); return; }

      const rate = f.pitchStart * Math.pow(2, (f.pitchStepSemitone * (this.hitCount - 1)) / 12);
      Sound.play('hit_' + this.rockType, { rate, volume: f.volume });
      const after = this.crackStage();
      if (after !== before) {
        this.rock.setTexture(`rock_${this.rockType}_${after}`);
        if (f.crackSound) Sound.play('crack', { volume: f.volume });
      }
      this.feedback(f.chipCount);
    }

    feedback(chipCount) {
      const f = this.feel;
      this.hitStop = f.hitStopMs;
      this.shakeLeft = f.shakeMs;
      this.jiggleLeft = 80;
      if (f.flashMs > 0) {
        this.rock.setTintFill(0xffffff);
        this.time.delayedCall(f.hitStopMs + f.flashMs, () => this.rock.clearTint());
      }
      for (let i = 0; i < chipCount; i++) this.spawnChip();
    }

    spawnChip() {
      const f = this.feel;
      const a = Phaser.Math.FloatBetween(-Math.PI * 0.95, -Math.PI * 0.05);
      const sp = f.chipSpeed * Phaser.Math.FloatBetween(0.5, 1.2);
      const s = this.add.image(ROCK_X + Phaser.Math.Between(-30, 30), ROCK_Y + Phaser.Math.Between(-30, 10), 'chip_' + Phaser.Math.Between(0, 1)).setScale(ROCK_SCALE / 2);
      this.world.add(s);
      this.chips.push({ s, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: Phaser.Math.Between(400, 700) });
    }

    breakRock() {
      const f = this.feel;
      this.broken = true;
      Sound.play(f.breakSound, { rate: f.breakPitch, volume: f.volume });
      this.feedback(f.breakChipCount);
      // ヒットストップの後に岩を消し、粉塵と中身を出す
      this.time.delayedCall(f.hitStopMs, () => {
        this.rock.setVisible(false);
        for (let i = 0; i < 6; i++) {
          const d = this.add.image(ROCK_X + Phaser.Math.Between(-36, 36), ROCK_Y + Phaser.Math.Between(-10, 30), 'dust').setScale(1.5).setAlpha(0.7);
          this.world.add(d);
          this.tweens.add({ targets: d, scale: 4, alpha: 0, y: d.y - 20, duration: 500, onComplete: () => d.destroy() });
        }
        this.popItem();
        this.respawnAt = this.time.now + 1400;
      });
    }

    popItem() {
      const f = this.feel;
      Sound.play('pop', { volume: f.volume });
      const it = this.add.image(ROCK_X, ROCK_Y + 20, 'item_' + this.rockType).setScale(3);
      this.world.add(it);
      this.item = it;
      const landX = ROCK_X + Phaser.Math.Between(-40, 40);
      this.tweens.add({ targets: it, x: landX, duration: 420, ease: 'Linear' });
      this.tweens.add({
        targets: it, y: ROCK_Y + 20 - f.itemPopPx, duration: 200, ease: 'Quad.easeOut', yoyo: false,
        onComplete: () => this.tweens.add({
          targets: it, y: GROUND_Y - 12, duration: 220, ease: 'Quad.easeIn',
          onComplete: () => {
            if (f.landSound) Sound.play('land', { volume: f.volume });
            this.tweens.add({ targets: it, y: GROUND_Y - 20, duration: 90, yoyo: true, ease: 'Quad.easeOut' });
          },
        }),
      });
      if (this.rockType === 'gem') this.showRarity(it);
    }

    showRarity(it) {
      let r = this.rarity;
      if (r === 'random') {
        let n = Math.random() * 100;
        for (const k of ['r', 'sr', 'ssr', 'ur', 'legend']) { n -= RARITY_WEIGHTS[k]; if (n <= 0) { r = k; break; } }
      }
      Sound.play('rare_' + r, { volume: this.feel.volume });
      const g = this.add.image(it.x, it.y, 'glow').setScale(3).setTint(RARITY_COLORS[r]).setAlpha(0.9);
      this.world.addAt(g, this.world.getIndex(it));
      this.glow = g;
      this.glowItem = it;
      this.glowRarity = r;
      this.showMsg(`${RARITY_NAMES[r]}の原石`);
    }

    // ---------- 毎フレーム ----------
    update(time, delta) {
      Input.update(time);
      const I = Input;
      if (I.pressed.confirm) { Sound.unlock(); this.hit(); }
      if (I.nav.up) { this.sel = (this.sel - 1 + this.params.length) % this.params.length; this.refreshPanel(); }
      if (I.nav.down) { this.sel = (this.sel + 1) % this.params.length; this.refreshPanel(); }
      if (I.nav.left) this.changeParam(-1);
      if (I.nav.right) this.changeParam(1);
      if (I.pressed.export) this.exportFeel();
      if (I.pressed.reset) this.resetFeel();

      this.cooldown = Math.max(0, this.cooldown - delta);

      this.info.setText(`${ROCK_NAMES[this.rockType]}　HP ${Math.max(0, this.hp)} / ${this.maxHp}`);
      this.status.setText(Sound.unlocked
        ? (Input.padConnected ? '音：ON　ゲームパッド接続中' : '音：ON')
        : '音：OFF（キーボードかクリックを1回押すと鳴る）');

      if (this.glow && this.glowItem) {
        this.glow.setPosition(this.glowItem.x, this.glowItem.y);
        if (this.glowRarity === 'legend') this.glow.setTint(Phaser.Display.Color.HSVToRGB((time / 1000) % 1, 0.6, 1).color);
        this.glow.setScale(3 + Math.sin(time / 120) * 0.3);
      }

      // ヒットストップ中は石片と揺れを止める
      if (this.hitStop > 0) { this.hitStop -= delta; return; }

      const dt = delta / 1000;
      this.chips = this.chips.filter((c) => {
        c.vy += 900 * dt;
        c.s.x += c.vx * dt;
        c.s.y += c.vy * dt;
        if (c.s.y > GROUND_Y) { c.s.y = GROUND_Y; c.vy *= -0.3; c.vx *= 0.6; }
        c.life -= delta;
        c.s.setAlpha(Math.min(1, c.life / 200));
        if (c.life <= 0) { c.s.destroy(); return false; }
        return true;
      });

      if (this.shakeLeft > 0) {
        this.shakeLeft -= delta;
        const p = this.feel.shakePx * Math.max(0, this.shakeLeft / Math.max(1, this.feel.shakeMs));
        this.world.setPosition(Phaser.Math.FloatBetween(-p, p), Phaser.Math.FloatBetween(-p, p));
      } else this.world.setPosition(0, 0);

      if (this.jiggleLeft > 0) {
        this.jiggleLeft -= delta;
        const j = this.feel.rockJigglePx * (this.jiggleLeft / 80);
        this.rock.x = ROCK_X + Phaser.Math.FloatBetween(-j, j);
      } else this.rock.x = ROCK_X;

      if (this.broken && this.respawnAt && time >= this.respawnAt) this.spawnRock();
    }
  };
})();
