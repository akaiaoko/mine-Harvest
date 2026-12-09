// 文字表示とメニュー。メニューはキーボード／ゲームパッドだけで操作する。
window.UI = (function () {
  const FONT = '"Hiragino Kaku Gothic ProN", "Yu Gothic UI", "Meiryo", sans-serif';

  function text(scene, x, y, str, size = 16, color = '#ffffff') {
    return scene.add.text(x, y, str, {
      fontFamily: FONT, fontSize: size + 'px', color, resolution: 2,
    }).setScrollFactor(0);
  }

  // items: [{ label, onSelect, disabled }]
  // opts: { title, width, y, onCancel, keepOpen }  y を省くと画面中央
  class Menu {
    constructor(scene, opts, items) {
      this.scene = scene;
      this.opts = opts;
      this.index = 0;
      this.objs = [];
      this.closed = false;
      this.setItems(items);
    }

    setItems(items) {
      this.items = items;
      if (this.index >= items.length) this.index = Math.max(0, items.length - 1);
      this.render();
    }

    render() {
      for (const o of this.objs) o.destroy();
      this.objs = [];
      const s = this.scene;
      const lineH = 26;
      const w = this.opts.width || 320;
      const titleH = this.opts.title ? 34 : 0;
      const h = titleH + this.items.length * lineH + 20;
      const x = Math.round((960 - w) / 2);
      const y = this.opts.y != null ? this.opts.y : Math.round((540 - h) / 2);
      const add = (o) => { o.setScrollFactor(0).setDepth(1000); this.objs.push(o); return o; };
      add(s.add.rectangle(0, 0, 960, 540, 0x000000, 0.35).setOrigin(0));
      add(s.add.rectangle(x, y, w, h, 0x2b2238, 0.95).setOrigin(0).setStrokeStyle(2, 0xf2d16b));
      if (this.opts.title) add(text(s, x + 16, y + 10, this.opts.title, 16, '#f2d16b'));
      this.items.forEach((it, i) => {
        const iy = y + titleH + 10 + i * lineH;
        const sel = i === this.index;
        const color = it.disabled ? '#777777' : (sel ? '#ffffff' : '#c9c0d6');
        add(text(s, x + 36, iy, it.label, 16, color));
        if (sel) add(text(s, x + 14, iy, '▶', 16, '#f2d16b'));
      });
    }

    update() {
      if (this.closed) return;
      const I = window.Input;
      const n = this.items.length;
      if (n > 0 && I.nav.up) { this.index = (this.index - 1 + n) % n; this.render(); }
      if (n > 0 && I.nav.down) { this.index = (this.index + 1) % n; this.render(); }
      if (I.pressed.confirm && n > 0) {
        const it = this.items[this.index];
        if (it.disabled) return;
        if (!this.opts.keepOpen) this.close();
        it.onSelect && it.onSelect();
        return;
      }
      if (I.pressed.cancel && this.opts.onCancel !== false) {
        this.close();
        this.opts.onCancel && this.opts.onCancel();
      }
    }

    close() {
      this.closed = true;
      for (const o of this.objs) o.destroy();
      this.objs = [];
    }
  }

  return { text, Menu, FONT };
})();
