window.FarmScene = class FarmScene extends Phaser.Scene {
  constructor() { super('Farm'); }

  init(data) { this.state = data.state; }

  create() {
    const T = 32;
    this.T = T;
    this.bal = GAME_DATA.balance;
    this.crops = GAME_DATA.crops;
    this.map = GAME_DATA.map;
    this.menu = null;
    this.timeAcc = 0;
    this.refusedExhaust = false;   // ゲージ0で「断る」を選んだか（その日だけ）
    Input.consumeAll();

    // 道具（順番＝1〜5キー）
    this.tools = [
      { kind: 'hoe', name: 'クワ', icon: 'icon_hoe' },
      { kind: 'can', name: 'じょうろ', icon: 'icon_can' },
      ...Object.keys(this.crops).map((id) => ({ kind: 'seed', crop: id, name: this.crops[id].seedName, icon: 'icon_seed' })),
    ];
    this.toolIndex = 0;

    // マップ描画
    const texOf = { T: 'tree', H: 'house', D: 'door', S: 'shipbox', B: 'seedbox', F: 'field' };
    this.soil = {};
    this.cropSprites = {};
    let start = { x: 4, y: 6 };
    this.map.forEach((row, y) => {
      [...row].forEach((c, x) => {
        if (c === 'P') start = { x, y };
        const img = this.add.image(x * T, y * T, texOf[c] || 'grass').setOrigin(0).setDepth(0);
        if (c === 'F') {
          const key = x + ',' + y;
          this.soil[key] = img;
          this.cropSprites[key] = this.add.image(x * T, y * T, 'crop_turnip_0').setOrigin(0).setDepth(1).setVisible(false);
        }
      });
    });
    this.refreshAllTiles();
    this.worldW = this.map[0].length * T;
    this.worldH = this.map.length * T;

    // 主人公。座標は足元の中心
    this.facing = 'down';
    this.player = this.add.image(start.x * T + 16, start.y * T + 28, 'player_down').setOrigin(0.5, 1).setDepth(2);
    this.cursor = this.add.rectangle(0, 0, T, T).setOrigin(0).setStrokeStyle(2, 0xffffff, 0.8).setDepth(3);

    this.cameras.main.setBounds(0, 0, this.worldW, this.worldH);
    this.cameras.main.startFollow(this.player, true);
    this.cameras.main.setRoundPixels(true);

    this.createHud();
    this.updateHud();
    this.toast(GameState.dateText(this.state.day) + '　1日が始まった');
  }

  // ---------- 表示 ----------
  createHud() {
    const add = (o) => o.setScrollFactor(0).setDepth(500);
    add(this.add.rectangle(744, 8, 208, 70, 0x2b2238, 0.85).setOrigin(0));
    this.hudDate = add(UI.text(this, 756, 14, '', 15));
    this.hudTime = add(UI.text(this, 756, 34, '', 15, '#f2d16b'));
    this.hudMoney = add(UI.text(this, 756, 54, '', 15, '#ffe08a'));

    // 行動ゲージ（右下・縦）
    add(this.add.rectangle(920, 360, 24, 140, 0x2b2238, 0.85).setOrigin(0));
    this.hudGauge = add(this.add.rectangle(924, 496, 16, 132, 0x6fd36f).setOrigin(0, 1));
    this.hudGaugeText = add(UI.text(this, 932, 342, '', 12).setOrigin(0.5));

    // 道具バー
    this.toolSlots = this.tools.map((t, i) => {
      const x = 480 - (this.tools.length * 52) / 2 + i * 52;
      const bg = add(this.add.rectangle(x, 488, 48, 44, 0x2b2238, 0.85).setOrigin(0).setStrokeStyle(2, 0x555555));
      add(this.add.image(x + 24, 506, t.icon));
      if (t.kind === 'seed') add(this.add.image(x + 36, 520, 'icon_' + t.crop).setScale(0.5));
      const num = add(UI.text(this, x + 3, 490, String(i + 1), 11, '#aaaaaa'));
      const cnt = add(UI.text(this, x + 45, 517, '', 11).setOrigin(1, 0));
      return { bg, cnt, num };
    });
    this.hudToolName = add(UI.text(this, 480, 466, '', 14).setOrigin(0.5));
    this.hudMsg = add(UI.text(this, 480, 440, '', 15, '#ffffff').setOrigin(0.5).setStroke('#000000', 3));
  }

  updateHud() {
    const s = this.state;
    this.hudDate.setText(GameState.dateText(s.day));
    this.hudTime.setText(GameState.timeText(s.time));
    this.hudMoney.setText(s.money + ' G');
    const r = Math.max(0, s.stamina) / s.staminaMax;
    this.hudGauge.setSize(16, Math.round(132 * r));
    this.hudGauge.fillColor = r > 0.5 ? 0x6fd36f : r > 0.2 ? 0xf2d16b : 0xe85a5a;
    this.hudGaugeText.setText(String(Math.max(0, s.stamina)));
    this.tools.forEach((t, i) => {
      const slot = this.toolSlots[i];
      slot.bg.setStrokeStyle(2, i === this.toolIndex ? 0xf2d16b : 0x555555);
      slot.cnt.setText(t.kind === 'seed' ? String(s.seeds[t.crop]) : '');
    });
    this.hudToolName.setText(this.tools[this.toolIndex].name);
  }

  toast(msg) {
    this.hudMsg.setText(msg).setAlpha(1);
    if (this.toastTween) this.toastTween.stop();
    this.toastTween = this.tweens.add({ targets: this.hudMsg, alpha: 0, delay: 1800, duration: 500 });
  }

  refreshTile(key) {
    const t = this.state.farm[key];
    this.soil[key].setTexture(!t.tilled ? 'field' : t.watered ? 'tilled_wet' : 'tilled');
    const sp = this.cropSprites[key];
    if (t.crop) sp.setTexture(`crop_${t.crop.id}_${GameState.cropStage(t.crop)}`).setVisible(true);
    else sp.setVisible(false);
  }

  refreshAllTiles() { for (const k in this.soil) this.refreshTile(k); }

  // ---------- メニュー ----------
  openMenu(opts, items) { this.menu = new UI.Menu(this, opts, items); return this.menu; }

  openPause() {
    this.openMenu({ title: 'メニュー', width: 300 }, [
      { label: 'つづける', onSelect: () => {} },
      { label: 'タイトルへ（セーブしない）', onSelect: () => this.scene.start('Title') },
    ]);
  }

  openInventory() {
    const build = () => {
      const items = Object.keys(this.crops)
        .filter((id) => this.state.items[id] > 0)
        .map((id) => ({
          label: `${this.crops[id].name} ×${this.state.items[id]}　食べる（+${this.crops[id].eatStamina}）`,
          onSelect: () => this.eat(id, build),
        }));
      if (items.length === 0) items.push({ label: '（何も持っていない）', disabled: true });
      return items;
    };
    this.openMenu({ title: '持ち物', width: 380, keepOpen: true }, build());
  }

  eat(id, rebuild) {
    const s = this.state;
    s.items[id] -= 1;
    s.stamina = Math.min(s.staminaMax, s.stamina + this.crops[id].eatStamina);
    if (s.stamina > 0) this.refusedExhaust = false;
    this.toast(`${this.crops[id].name}を食べた`);
    this.updateHud();
    this.menu.setItems(rebuild());
  }

  openShip() {
    const build = () => {
      const owned = Object.keys(this.crops).filter((id) => this.state.items[id] > 0);
      const items = [];
      if (owned.length > 1) items.push({ label: '全部出荷する', onSelect: () => { owned.forEach((id) => this.ship(id)); this.menu.setItems(build()); } });
      owned.forEach((id) => items.push({
        label: `${this.crops[id].name} ×${this.state.items[id]}（1個 ${this.crops[id].sellPrice}G）`,
        onSelect: () => { this.ship(id); this.menu.setItems(build()); },
      }));
      if (items.length === 0) items.push({ label: '（出荷できる物がない）', disabled: true });
      return items;
    };
    this.openMenu({ title: '出荷箱（翌朝入金）', width: 400, keepOpen: true }, build());
  }

  ship(id) {
    const n = this.state.items[id];
    if (!n) return;
    this.state.items[id] = 0;
    this.state.shipping[id] = (this.state.shipping[id] || 0) + n;
    this.toast(`${this.crops[id].name}を${n}個出荷した`);
  }

  openShop() {
    const build = () => Object.keys(this.crops).map((id) => {
      const c = this.crops[id];
      return {
        label: `${c.seedName}　${c.seedPrice}G（所持 ${this.state.seeds[id]}）`,
        disabled: this.state.money < c.seedPrice,
        onSelect: () => {
          this.state.money -= c.seedPrice;
          this.state.seeds[id] += 1;
          this.updateHud();
          this.menu.setItems(build());
        },
      };
    });
    this.openMenu({ title: `種箱　決定で1個買う`, width: 400, keepOpen: true }, build());
  }

  openSleep() {
    this.openMenu({ title: '寝て次の日にする？', width: 300 }, [
      { label: '寝る', onSelect: () => this.sleep(false) },
      { label: 'やめる', onSelect: () => {} },
    ]);
  }

  openExhausted() {
    this.openMenu({ title: 'もう動けない…', width: 380, onCancel: false }, [
      { label: '家に飛ばされる（翌日つかれが残る）', onSelect: () => this.sleep(true) },
      { label: '断る（歩いて帰る／何か食べる）', onSelect: () => { this.refusedExhaust = true; this.toast('道具は使えない。食べるか家で寝よう'); } },
    ]);
  }

  sleep(penalty) {
    const summary = GameState.advanceDay(this.state, penalty);
    const saved = GameState.save(this.state);
    this.refusedExhaust = false;
    this.refreshAllTiles();
    this.player.setPosition(4 * this.T + 16, 5 * this.T + 28);   // 家の扉の前
    this.setFacing('down');
    this.updateHud();
    const lines = summary.lines.length ? summary.lines : ['出荷なし'];
    const items = lines.map((l) => ({ label: l, disabled: true }));
    items.push({ label: `収入 合計 ${summary.income}G`, disabled: true });
    if (penalty) items.push({ label: 'つかれが残っている…', disabled: true });
    if (!saved) items.push({ label: '※セーブに失敗した', disabled: true });
    items.push({ label: '次の日へ', onSelect: () => this.toast(GameState.dateText(this.state.day) + '　1日が始まった') });
    const m = this.openMenu({ title: '1日の終わり', width: 360, onCancel: false }, items);
    m.index = items.length - 1;
    m.render();
  }

  // ---------- 操作 ----------
  setFacing(d) {
    if (this.facing === d) return;
    this.facing = d;
    this.player.setTexture('player_' + d);
  }

  tileAt(tx, ty) {
    if (ty < 0 || ty >= this.map.length || tx < 0 || tx >= this.map[0].length) return 'T';
    return this.map[ty][tx];
  }

  isSolidAt(px, py) {
    const c = this.tileAt(Math.floor(px / this.T), Math.floor(py / this.T));
    return 'THDSB'.includes(c);
  }

  // 足元の当たり判定（幅18×高さ10）
  canStand(x, y) {
    const hw = 9, top = y - 10, bottom = y - 1;
    return !this.isSolidAt(x - hw, top) && !this.isSolidAt(x + hw, top)
      && !this.isSolidAt(x - hw, bottom) && !this.isSolidAt(x + hw, bottom);
  }

  movePlayer(dt) {
    const mx = Input.moveX, my = Input.moveY;
    if (mx === 0 && my === 0) return;
    if (Math.abs(mx) > Math.abs(my)) this.setFacing(mx > 0 ? 'right' : 'left');
    else this.setFacing(my > 0 ? 'down' : 'up');
    const sp = this.bal.playerSpeed * dt / 1000;
    const p = this.player;
    const nx = p.x + mx * sp;
    if (this.canStand(nx, p.y)) p.x = nx;
    const ny = p.y + my * sp;
    if (this.canStand(p.x, ny)) p.y = ny;
  }

  // 向いている先のマス
  targetTile() {
    const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[this.facing];
    const cx = this.player.x + d[0] * 22;
    const cy = this.player.y - 5 + d[1] * 22;
    return { x: Math.floor(cx / this.T), y: Math.floor(cy / this.T) };
  }

  spend(cost) {
    this.state.stamina = Math.max(0, this.state.stamina - cost);
    this.updateHud();
    if (this.state.stamina <= 0) this.openExhausted();
  }

  useAction() {
    const { x, y } = this.targetTile();
    const c = this.tileAt(x, y);
    if (c === 'D') return this.openSleep();
    if (c === 'S') return this.openShip();
    if (c === 'B') return this.openShop();
    if (c !== 'F') return;

    const key = x + ',' + y;
    const t = this.state.farm[key];
    const s = this.state;

    // 収穫できる作物は、どの道具でも収穫する（ゲージ消費なし）
    if (t.crop && GameState.isMature(t.crop)) {
      const id = t.crop.id;
      s.items[id] += 1;
      if (this.crops[id].regrowDays) { t.crop.growth = 0; t.crop.regrowing = true; }
      else t.crop = null;
      this.refreshTile(key);
      this.toast(`${this.crops[id].name}を収穫した`);
      return;
    }

    if (s.stamina <= 0) { this.toast('つかれて道具が使えない'); return; }

    const tool = this.tools[this.toolIndex];
    const cost = this.bal.staminaCost;
    if (tool.kind === 'hoe') {
      if (t.tilled) return;
      t.tilled = true; t.idleDays = 0;
      this.refreshTile(key);
      this.spend(cost.till);
    } else if (tool.kind === 'can') {
      if (!t.tilled || t.watered) return;
      t.watered = true;
      this.refreshTile(key);
      this.spend(cost.water);
    } else if (tool.kind === 'seed') {
      if (!t.tilled || t.crop) return;
      if (s.seeds[tool.crop] <= 0) { this.toast('種がない。種箱で買える'); return; }
      s.seeds[tool.crop] -= 1;
      t.crop = { id: tool.crop, growth: 0, regrowing: false };
      t.idleDays = 0;
      this.refreshTile(key);
      this.updateHud();
    }
  }

  advanceClock(dt) {
    this.timeAcc += dt;
    while (this.timeAcc >= this.bal.timeStepRealMs) {
      this.timeAcc -= this.bal.timeStepRealMs;
      this.state.time += this.bal.timeStepGameMin;
      this.updateHud();
      if (this.state.time >= this.bal.forcedSleepMin) {
        this.timeAcc = 0;
        this.toast('深夜2時。たおれてしまった…');
        this.sleep(true);
        return;
      }
    }
  }

  update(time, delta) {
    Input.update(time);
    if (this.menu && !this.menu.closed) {
      this.menu.update();
      Input.consumeAll();
      return;
    }
    this.menu = null;

    const I = Input;
    if (I.pressed.pause) return this.openPause();
    if (I.pressed.inventory) return this.openInventory();
    const n = this.tools.length;
    if (I.pressed.toolPrev) { this.toolIndex = (this.toolIndex - 1 + n) % n; this.updateHud(); }
    if (I.pressed.toolNext) { this.toolIndex = (this.toolIndex + 1) % n; this.updateHud(); }
    for (let i = 0; i < n; i++) if (I.pressed['tool' + (i + 1)]) { this.toolIndex = i; this.updateHud(); }

    this.movePlayer(delta);
    const tt = this.targetTile();
    this.cursor.setPosition(tt.x * this.T, tt.y * this.T);
    if (I.pressed.confirm) this.useAction();

    if (!this.menu) this.advanceClock(delta);
  }
};
