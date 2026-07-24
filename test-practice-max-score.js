"use strict";

const assert = require("node:assert/strict");
const lab = require("./aid-survivors-practice-max-score.user.js");

assert.equal(lab.isFinishRequest("https://aidcrypto.blog/api/game/finish"), true);
assert.equal(lab.isFinishRequest("/api/game/finish"), true);
assert.equal(lab.isFinishRequest("https://aidcrypto.blog/api/game/start"), false);
assert.equal(lab.isFinishRequest("https://example.com/api/game/finish"), false);
assert.equal(lab.amplifiedDamage(2), 10_000);
assert.equal(lab.activeEnemyCount({ enemies: [{ on: true }, { on: false }, { on: true }] }), 2);

const tracker = {
  game: null,
  naturalDamage: NaN,
  lastDamageApplied: NaN,
  originalCurseDyn: 0,
  nextBossAt: NaN,
  forcedBosses: 0,
  activeEnemies: 0,
};
const enemies = [{ on: true }, { on: true }, { on: false }];
const game = {
  done: false,
  t: 0,
  hp: 1,
  maxHp: 200,
  inv: 0,
  dying: 0.4,
  curse: 5,
  curseDyn: 0,
  stats: { dmg: 2, magnet: 34 },
  dropLuck: 1,
  luckRank: 0,
  xpMul: 1,
  areaMul: 1,
  cdMul: 1,
  amt: 0,
  hypeT: 0,
  allPullT: 0,
  spawnT: 5,
  eliteT: 5,
  fieldT: 5,
  signT: 5,
  cacheT: 5,
  bossAt: 180,
  enemies,
};

assert.equal(lab.applyMaxScoreBoosts(game, tracker), true);
assert.equal(game.hp, 200);
assert.equal(game.inv, 2);
assert.equal(game.stats.dmg, 10_000);
assert.equal(game.stats.magnet, 5_000);
assert.equal(game.curse + game.curseDyn, 100);
assert.equal(game.spawnT, 0);
assert.equal(game.eliteT, 0);
assert.equal(game.fieldT, 0);
assert.equal(game.signT, 0);
assert.equal(game.cacheT, 0);

// Repeated ticks must preserve the original damage baseline.
lab.applyMaxScoreBoosts(game, tracker);
assert.equal(game.stats.dmg, 10_000);
assert.equal(tracker.naturalDamage, 2);

// Force one extra boss only when the ten-second cadence is reached.
game.t = 10;
lab.applyMaxScoreBoosts(game, tracker);
assert.equal(game.bossAt, 10);
assert.equal(tracker.forcedBosses, 1);

console.log("AID max-score practice tests passed.");
