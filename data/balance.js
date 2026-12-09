// 調整値。JSON形式で書く（file:// で動かすため .js に入れている）
window.GAME_DATA = window.GAME_DATA || {};
window.GAME_DATA.balance = {
  "startMoney": 200,
  "startSeeds": { "turnip": 6 },
  "staminaMax": 100,
  "staminaCost": { "till": 2, "water": 1 },
  "penaltyStaminaRatio": 0.5,
  "timeStepRealMs": 7000,
  "timeStepGameMin": 10,
  "dayStartMin": 360,
  "forcedSleepMin": 1560,
  "tilledRevertDays": 3,
  "playerSpeed": 120,
  "daysPerSeason": 28,
  "seasons": ["春", "夏", "秋", "冬"],
  "weekdays": ["月", "火", "水", "木", "金", "土", "日"]
};
