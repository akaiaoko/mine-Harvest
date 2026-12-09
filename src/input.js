// キーボードとゲームパッドをまとめて「操作」に変換する。
// ゲーム側はキーやボタン番号を直接見ず、必ずここの操作名を使う。
(function () {
  // 操作名 → キーボード(e.code) と ゲームパッドのボタン番号（標準配置）
  const BINDINGS = {
    up:        { keys: ['KeyW', 'ArrowUp'],    pad: [12] },
    down:      { keys: ['KeyS', 'ArrowDown'],  pad: [13] },
    left:      { keys: ['KeyA', 'ArrowLeft'],  pad: [14] },
    right:     { keys: ['KeyD', 'ArrowRight'], pad: [15] },
    confirm:   { keys: ['Space', 'Enter', 'KeyZ'], pad: [0] },     // A
    cancel:    { keys: ['Escape', 'KeyX'],     pad: [1] },          // B
    inventory: { keys: ['KeyE', 'Tab'],        pad: [3] },          // Y
    toolPrev:  { keys: ['KeyQ'],               pad: [4] },          // LB
    toolNext:  { keys: ['KeyR'],               pad: [5] },          // RB
    pause:     { keys: ['Escape'],             pad: [9] },          // Start
    export:    { keys: ['KeyP'],               pad: [9] },          // Start（割り心地テスト：書き出し）
    reset:     { keys: ['Backspace'],          pad: [8] },          // Back（割り心地テスト：初期値に戻す）
    tool1: { keys: ['Digit1'], pad: [] },
    tool2: { keys: ['Digit2'], pad: [] },
    tool3: { keys: ['Digit3'], pad: [] },
    tool4: { keys: ['Digit4'], pad: [] },
    tool5: { keys: ['Digit5'], pad: [] },
  };
  const STICK_DEADZONE = 0.35;
  const REPEAT_DELAY = 320;   // メニューでカーソルを押しっぱなしにしたときの初回待ち(ms)
  const REPEAT_RATE = 110;

  const keysDown = new Set();
  const PREVENT = new Set(['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

  window.addEventListener('keydown', (e) => {
    keysDown.add(e.code);
    if (PREVENT.has(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => keysDown.delete(e.code));
  // ウィンドウ外に出たときにキーが押しっぱなし扱いになるのを防ぐ
  window.addEventListener('blur', () => keysDown.clear());

  function getPad() {
    if (!navigator.getGamepads) return null;
    const pads = navigator.getGamepads();
    for (const p of pads) if (p && p.connected) return p;
    return null;
  }

  const Input = {
    held: {}, pressed: {}, prevHeld: {},
    moveX: 0, moveY: 0,
    nav: { up: false, down: false, left: false, right: false },
    repeatTimer: {},
    padConnected: false,
    lastTime: 0,

    // 毎フレーム1回だけ呼ぶ
    update(now) {
      const dt = this.lastTime ? now - this.lastTime : 16;
      this.lastTime = now;
      const pad = getPad();
      this.padConnected = !!pad;

      let sx = 0, sy = 0;
      if (pad && pad.axes.length >= 2) {
        sx = Math.abs(pad.axes[0]) > STICK_DEADZONE ? pad.axes[0] : 0;
        sy = Math.abs(pad.axes[1]) > STICK_DEADZONE ? pad.axes[1] : 0;
      }

      for (const name in BINDINGS) {
        const b = BINDINGS[name];
        let h = b.keys.some((k) => keysDown.has(k));
        if (!h && pad) h = b.pad.some((i) => pad.buttons[i] && pad.buttons[i].pressed);
        if (name === 'up' && sy < 0) h = true;
        if (name === 'down' && sy > 0) h = true;
        if (name === 'left' && sx < 0) h = true;
        if (name === 'right' && sx > 0) h = true;
        this.pressed[name] = h && !this.prevHeld[name];
        this.held[name] = h;
        this.prevHeld[name] = h;
      }

      // 移動量（-1〜1）。スティックはアナログ、キーと十字キーはデジタル
      let mx = (this.held.right ? 1 : 0) - (this.held.left ? 1 : 0);
      let my = (this.held.down ? 1 : 0) - (this.held.up ? 1 : 0);
      if (sx !== 0 || sy !== 0) { mx = sx; my = sy; }
      const len = Math.hypot(mx, my);
      if (len > 1) { mx /= len; my /= len; }
      this.moveX = mx; this.moveY = my;

      // メニュー用：押した瞬間＋押しっぱなしのリピート
      for (const d of ['up', 'down', 'left', 'right']) {
        if (this.pressed[d]) { this.nav[d] = true; this.repeatTimer[d] = REPEAT_DELAY; }
        else if (this.held[d]) {
          this.repeatTimer[d] -= dt;
          this.nav[d] = this.repeatTimer[d] <= 0;
          if (this.nav[d]) this.repeatTimer[d] = REPEAT_RATE;
        } else this.nav[d] = false;
      }
    },

    // 画面切り替え直後に、前の画面の決定ボタンが次の画面で反応するのを防ぐ
    consumeAll() {
      for (const name in this.pressed) this.pressed[name] = false;
      for (const d in this.nav) this.nav[d] = false;
    },
  };

  window.Input = Input;
})();
