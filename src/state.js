// ゲームの状態とルール（画面に依存しない処理）。セーブ・日付・1日の進行。
(function () {
  const SAVE_VERSION = 1;
  const SAVE_KEY = 'mineHarvest.demo.slot1';

  const B = () => window.GAME_DATA.balance;
  const CROPS = () => window.GAME_DATA.crops;

  const GameState = {
    newGame() {
      const bal = B();
      const farm = {};
      window.GAME_DATA.map.forEach((row, y) => {
        [...row].forEach((c, x) => {
          if (c === 'F') farm[x + ',' + y] = { tilled: false, watered: false, idleDays: 0, crop: null };
        });
      });
      const seeds = {}, items = {};
      for (const id in CROPS()) { seeds[id] = 0; items[id] = 0; }
      Object.assign(seeds, bal.startSeeds);
      return {
        version: SAVE_VERSION,
        day: 1,                       // 通算日（1始まり）。暦は calendar() で計算する
        time: bal.dayStartMin,        // 0:00からの分。24時以降も増え続ける（2時=1560）
        money: bal.startMoney,
        stamina: bal.staminaMax,
        staminaMax: bal.staminaMax,
        seeds, items,
        shipping: {},                 // 今日出荷した物 {cropId: 個数}
        farm,
      };
    },

    calendar(day) {
      const bal = B();
      const d0 = day - 1;
      const perYear = bal.daysPerSeason * bal.seasons.length;
      return {
        year: Math.floor(d0 / perYear) + 1,
        season: bal.seasons[Math.floor(d0 / bal.daysPerSeason) % bal.seasons.length],
        dayOfSeason: (d0 % bal.daysPerSeason) + 1,
        weekday: bal.weekdays[d0 % bal.weekdays.length],
      };
    },

    dateText(day) {
      const c = this.calendar(day);
      return `${c.year}年目 ${c.season} ${c.dayOfSeason}日（${c.weekday}）`;
    },

    timeText(min) {
      const h = Math.floor(min / 60) % 24;
      const m = min % 60;
      return `${h}:${String(m).padStart(2, '0')}`;
    },

    isMature(crop) {
      const def = CROPS()[crop.id];
      const need = crop.regrowing ? def.regrowDays : def.growDays;
      return crop.growth >= need;
    },

    // 見た目の段階 0=種 1=芽 2=育ち中 3=収穫できる
    cropStage(crop) {
      if (this.isMature(crop)) return 3;
      const def = CROPS()[crop.id];
      const need = crop.regrowing ? def.regrowDays : def.growDays;
      if (crop.regrowing) return 2;
      return Math.min(2, Math.floor((crop.growth / need) * 3));
    },

    // 寝たときに呼ぶ。翌日に進めて、集計を返す
    advanceDay(s, penalty) {
      const bal = B();
      const summary = { lines: [], income: 0, penalty };
      for (const id in s.shipping) {
        const n = s.shipping[id];
        const gain = n * CROPS()[id].sellPrice;
        summary.lines.push(`${CROPS()[id].name} ×${n}  ${gain}G`);
        summary.income += gain;
      }
      s.money += summary.income;
      s.shipping = {};

      for (const key in s.farm) {
        const t = s.farm[key];
        if (t.crop) {
          if (t.watered && !this.isMature(t.crop)) t.crop.growth += 1;
          t.idleDays = 0;
        } else if (t.tilled) {
          t.idleDays += 1;
          if (t.idleDays >= bal.tilledRevertDays) { t.tilled = false; t.idleDays = 0; }
        }
        t.watered = false;
      }

      s.day += 1;
      s.time = bal.dayStartMin;
      s.stamina = penalty ? Math.floor(s.staminaMax * bal.penaltyStaminaRatio) : s.staminaMax;
      return summary;
    },

    hasSave() {
      try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; }
    },

    save(s) {
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); return true; }
      catch (e) { console.error('セーブ失敗', e); return false; }
    },

    load() {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return null;
        const s = JSON.parse(raw);
        if (s.version !== SAVE_VERSION) return null;   // 形式が変わったら読まない
        // 作物を追加したときに古いセーブで undefined にならないようにする
        for (const id in CROPS()) {
          if (s.seeds[id] == null) s.seeds[id] = 0;
          if (s.items[id] == null) s.items[id] = 0;
        }
        return s;
      } catch (e) { console.error('ロード失敗', e); return null; }
    },
  };

  window.GameState = GameState;
})();
