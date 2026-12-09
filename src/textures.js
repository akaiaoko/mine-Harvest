// 仮の絵（色付きの四角）を起動時に作る。本番では画像に差し替える。
window.makePlaceholderTextures = function (scene) {
  const T = 32;
  function tex(key, w, h, draw) {
    if (scene.textures.exists(key)) return;
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    draw(g);
    g.generateTexture(key, w, h);
    g.destroy();
  }
  const rect = (g, c, x, y, w, h) => { g.fillStyle(c, 1); g.fillRect(x, y, w, h); };

  tex('grass', T, T, (g) => { rect(g, 0x7cc86a, 0, 0, T, T); rect(g, 0x6db85c, 6, 8, 2, 3); rect(g, 0x6db85c, 22, 20, 2, 3); });
  tex('tree', T, T, (g) => { rect(g, 0x7cc86a, 0, 0, T, T); rect(g, 0x8a5a3b, 13, 20, 6, 12); g.fillStyle(0x3f8f4a, 1); g.fillCircle(16, 13, 13); });
  tex('house', T, T, (g) => { rect(g, 0xd9a066, 0, 0, T, T); rect(g, 0xb07a45, 0, 0, T, 2); rect(g, 0xb07a45, 0, 0, 2, T); });
  tex('door', T, T, (g) => { rect(g, 0xd9a066, 0, 0, T, T); rect(g, 0x7a4a2a, 6, 4, 20, 28); rect(g, 0xf2d16b, 21, 18, 3, 3); });
  tex('shipbox', T, T, (g) => { rect(g, 0x7cc86a, 0, 0, T, T); rect(g, 0x9c6b3e, 3, 8, 26, 22); rect(g, 0x6e4a2a, 3, 8, 26, 4); });
  tex('seedbox', T, T, (g) => { rect(g, 0x7cc86a, 0, 0, T, T); rect(g, 0x5a7fbf, 3, 8, 26, 22); rect(g, 0xffffff, 10, 15, 12, 8); });
  tex('field', T, T, (g) => { rect(g, 0x9fcf72, 0, 0, T, T); rect(g, 0x8fbf62, 0, 0, T, 1); rect(g, 0x8fbf62, 0, 0, 1, T); });
  tex('tilled', T, T, (g) => { rect(g, 0xa9784e, 0, 0, T, T); rect(g, 0x946640, 2, 8, 28, 2); rect(g, 0x946640, 2, 20, 28, 2); });
  tex('tilled_wet', T, T, (g) => { rect(g, 0x6e4a30, 0, 0, T, T); rect(g, 0x5c3d27, 2, 8, 28, 2); rect(g, 0x5c3d27, 2, 20, 28, 2); });

  // 主人公（向きごと）。目の位置で向きがわかる
  const dirs = { down: [[9, 10], [17, 10]], up: [], left: [[6, 10]], right: [[20, 10]] };
  for (const d in dirs) {
    tex('player_' + d, 26, 34, (g) => {
      rect(g, 0x5b3a29, 3, 0, 20, 8);         // 髪
      rect(g, 0xffd9b8, 3, 6, 20, 12);        // 顔
      if (d === 'up') rect(g, 0x5b3a29, 3, 6, 20, 10);
      for (const [x, y] of dirs[d]) rect(g, 0x222222, x, y, 3, 3);
      rect(g, 0xe86a8a, 1, 18, 24, 12);       // 服
      rect(g, 0x6b4a3a, 5, 30, 6, 4); rect(g, 0x6b4a3a, 15, 30, 6, 4);
    });
  }

  // 作物：段階 0〜3
  const crops = window.GAME_DATA.crops;
  for (const id in crops) {
    const c = parseInt(crops[id].color, 16);
    tex(`crop_${id}_0`, T, T, (g) => { rect(g, 0xe8d8a0, 14, 16, 4, 4); });
    tex(`crop_${id}_1`, T, T, (g) => { rect(g, 0x3fa34d, 15, 14, 2, 8); rect(g, 0x3fa34d, 11, 12, 4, 3); rect(g, 0x3fa34d, 17, 12, 4, 3); });
    tex(`crop_${id}_2`, T, T, (g) => { rect(g, 0x2f8a3d, 15, 8, 2, 16); rect(g, 0x3fa34d, 8, 8, 7, 5); rect(g, 0x3fa34d, 17, 8, 7, 5); rect(g, 0x3fa34d, 10, 15, 5, 4); rect(g, 0x3fa34d, 17, 15, 5, 4); });
    tex(`crop_${id}_3`, T, T, (g) => { rect(g, 0x2f8a3d, 15, 4, 2, 10); rect(g, 0x3fa34d, 9, 4, 6, 5); rect(g, 0x3fa34d, 17, 4, 6, 5); g.fillStyle(c, 1); g.fillCircle(16, 20, 8); g.lineStyle(1, 0x000000, 0.4); g.strokeCircle(16, 20, 8); });
    tex(`icon_${id}`, 20, 20, (g) => { g.fillStyle(c, 1); g.fillCircle(10, 11, 8); rect(g, 0x3fa34d, 8, 0, 4, 4); });
  }
  tex('icon_hoe', 20, 20, (g) => { rect(g, 0x8a5a3b, 9, 4, 3, 16); rect(g, 0x9aa4ad, 3, 2, 14, 4); });
  tex('icon_can', 20, 20, (g) => { rect(g, 0x5a9bd5, 3, 7, 12, 11); rect(g, 0x5a9bd5, 15, 6, 4, 3); rect(g, 0x3d7ab0, 5, 4, 8, 3); });
  tex('icon_seed', 20, 20, (g) => { rect(g, 0xe8d8a0, 3, 3, 14, 15); rect(g, 0xb89c5a, 3, 3, 14, 3); });
};
