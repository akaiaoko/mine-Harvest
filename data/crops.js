// 作物データ。seasons は将来の季節対応用（今は全部通年）
window.GAME_DATA = window.GAME_DATA || {};
window.GAME_DATA.crops = {
  "turnip": {
    "name": "カブ", "seedName": "カブの種", "seedPrice": 20, "sellPrice": 60,
    "growDays": 4, "regrowDays": null, "eatStamina": 10,
    "color": "0xf2f2f2", "seasons": ["all"]
  },
  "potato": {
    "name": "ジャガイモ", "seedName": "ジャガイモの種", "seedPrice": 50, "sellPrice": 150,
    "growDays": 6, "regrowDays": null, "eatStamina": 15,
    "color": "0xc8a165", "seasons": ["all"]
  },
  "strawberry": {
    "name": "イチゴ", "seedName": "イチゴの種", "seedPrice": 100, "sellPrice": 90,
    "growDays": 8, "regrowDays": 3, "eatStamina": 8,
    "color": "0xe8394a", "seasons": ["all"]
  }
};
