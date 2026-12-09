// 効果音。Web Audioで鳴らす（遅延が小さい・音の高さを変えられる・重ねて鳴らせる）。
// 音声データは assets/se/se_data.js（base64）から読む。file:// で動かすため。
(function () {
  const AC = window.AudioContext || window.webkitAudioContext;
  const Sound = {
    ctx: null, buffers: {}, offsets: {}, ready: false,

    async init() {
      if (this.ctx || !AC) return;
      this.ctx = new AC();
      const src = window.GAME_SE || {};
      for (const name in src) {
        try {
          const bin = atob(src[name]);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          const buf = await this.ctx.decodeAudioData(bytes.buffer);
          this.buffers[name] = buf;
          this.offsets[name] = leadingSilence(buf);
        } catch (e) { console.error('SEの読み込み失敗', name, e); }
      }
      this.ready = true;
    },

    // ブラウザは操作があるまで音を出さない。キー・クリックで解除する
    unlock() {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    },

    get unlocked() { return !!this.ctx && this.ctx.state === 'running'; },

    // rate：1で元の高さ。2で1オクターブ上
    play(name, opts = {}) {
      const buf = this.buffers[name];
      if (!buf || !this.unlocked) return;
      const s = this.ctx.createBufferSource();
      s.buffer = buf;
      s.playbackRate.value = opts.rate || 1;
      const g = this.ctx.createGain();
      g.gain.value = opts.volume == null ? 1 : opts.volume;
      s.connect(g).connect(this.ctx.destination);
      s.start(0, this.offsets[name] || 0);
    },
  };

  // 頭の無音（MP3の詰め物を含む）を飛ばして、叩いた瞬間に鳴るようにする
  function leadingSilence(buf) {
    const d = buf.getChannelData(0);
    const th = 0.01;
    for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > th) return Math.max(0, i / buf.sampleRate - 0.002);
    return 0;
  }

  for (const ev of ['keydown', 'pointerdown', 'touchstart']) window.addEventListener(ev, () => Sound.unlock());
  Sound.init();
  window.Sound = Sound;
})();
