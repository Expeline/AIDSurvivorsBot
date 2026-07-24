"use strict";

const assert = require("node:assert/strict");
const damage = require("./aid-survivors-practice-damage.user.js");

assert.equal(damage.isFinishRequest("https://aidcrypto.blog/api/game/finish"), true);
assert.equal(damage.isFinishRequest("/api/game/finish"), true);
assert.equal(damage.isFinishRequest("https://aidcrypto.blog/api/game/start"), false);
assert.equal(damage.isFinishRequest("https://example.com/api/game/finish"), false);
assert.equal(damage.amplifiedDamage(2, 1_000), 10_000);
assert.equal(damage.amplifiedDamage(20, 1_000), 20_000);

const tracker = { game: null, naturalDamage: NaN, lastApplied: NaN };
const game = { done: false, stats: { dmg: 2 } };
assert.equal(damage.applyDamage(game, tracker, 1_000), true);
assert.equal(game.stats.dmg, 10_000);
assert.equal(tracker.naturalDamage, 2);

// Repeated ticks must not multiply already boosted damage exponentially.
damage.applyDamage(game, tracker, 1_000);
assert.equal(game.stats.dmg, 10_000);
assert.equal(tracker.naturalDamage, 2);

// Changing the multiplier must reuse the natural baseline, not 10,000.
damage.applyDamage(game, tracker, 10_000);
assert.equal(game.stats.dmg, 20_000);
assert.equal(tracker.naturalDamage, 2);

// A legitimate game recalculation after an upgrade becomes the new baseline.
game.stats.dmg = 3;
damage.applyDamage(game, tracker, 1_000);
assert.equal(game.stats.dmg, 10_000);
assert.equal(tracker.naturalDamage, 3);

console.log("AID practice-damage tests passed.");
