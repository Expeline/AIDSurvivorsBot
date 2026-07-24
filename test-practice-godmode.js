"use strict";

const assert = require("node:assert/strict");
const practice = require("./aid-survivors-practice-godmode.user.js");

assert.equal(practice.isFinishRequest("https://aidcrypto.blog/api/game/finish"), true);
assert.equal(practice.isFinishRequest("/api/game/finish"), true);
assert.equal(practice.isFinishRequest("https://aidcrypto.blog/api/game/start"), false);
assert.equal(practice.isFinishRequest("https://example.com/api/game/finish"), false);
assert.deepEqual(practice.practiceReward(), {
  reward: 0,
  dailyWin: 0,
  capped: true,
  ach: [],
  best: 0,
  practice: true,
});

const game = { hp: 1, maxHp: 240, inv: 0, dying: 0.4, done: false };
assert.equal(practice.lockGameState(game), true);
assert.deepEqual(game, { hp: 240, maxHp: 240, inv: 2, dying: 0, done: false });
assert.equal(practice.lockGameState({ done: true }), false);

console.log("AID practice-mode tests passed.");
