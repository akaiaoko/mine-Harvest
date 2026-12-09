window.TitleScene = class TitleScene extends Phaser.Scene {
  constructor() { super('Title'); }

  create() {
    makePlaceholderTextures(this);
    Input.consumeAll();
    this.cameras.main.setBackgroundColor('#3b2f4a');
    UI.text(this, 480, 110, '鉱山牧場（仮）', 40, '#f2d16b').setOrigin(0.5);
    UI.text(this, 480, 160, '練習デモ', 20, '#ffffff').setOrigin(0.5);

    const help = [
      '移動：WASD／矢印　｜　左スティック／十字キー',
      '使う・調べる：Space／Enter　｜　A',
      'キャンセル：Esc／X　｜　B',
      '持ち物（食べる）：E／Tab　｜　Y',
      '道具切り替え：1〜5／Q・R　｜　LB・RB',
      'メニュー：Esc　｜　Start',
    ];
    UI.text(this, 480, 350, help.join('\n'), 14, '#c9c0d6').setOrigin(0.5, 0).setLineSpacing(4);
    this.padText = UI.text(this, 480, 515, '', 13, '#9fd0ff').setOrigin(0.5);

    this.openTop();
  }

  openTop() {
    const hasSave = GameState.hasSave();
    this.menu = new UI.Menu(this, { width: 240, onCancel: false }, [
      { label: 'つづきから', disabled: !hasSave, onSelect: () => this.start(GameState.load()) },
      { label: 'はじめから', onSelect: () => hasSave ? this.confirmNew() : this.start(GameState.newGame()) },
    ]);
    if (hasSave) this.menu.index = 0; else this.menu.index = 1;
    this.menu.render();
  }

  confirmNew() {
    this.menu = new UI.Menu(this, { title: '今のセーブは次に寝たとき上書きされる', width: 400, onCancel: () => this.openTop() }, [
      { label: 'はじめから遊ぶ', onSelect: () => this.start(GameState.newGame()) },
      { label: 'やめる', onSelect: () => this.openTop() },
    ]);
  }

  start(state) {
    if (!state) { this.openTop(); return; }   // ロード失敗時
    this.scene.start('Farm', { state });
  }

  update(time) {
    Input.update(time);
    this.padText.setText(Input.padConnected
      ? 'ゲームパッド接続中'
      : 'ゲームパッドはボタンを1回押すと認識される');
    if (this.menu && !this.menu.closed) this.menu.update();
  }
};
