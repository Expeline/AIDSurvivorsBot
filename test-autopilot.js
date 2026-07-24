"use strict";

const assert = require("node:assert/strict");
const { performance } = require("node:perf_hooks");
const core = require("./aid-survivors-autopilot.user.js");

function snapshot(weapons, passives = {}, extra = {}) {
  return {
    weapons,
    passives,
    weaponCount: Object.keys(weapons).length,
    passiveCount: Object.keys(passives).length,
    time: 0,
    hpRatio: 1,
    level: 1,
    ...extra,
  };
}

function game(extra = {}) {
  return {
    px: 0,
    py: 0,
    hp: 100,
    maxHp: 100,
    t: 120,
    level: 5,
    stats: { speed: 150 },
    weapons: { bolt: { lv: 2, evo: false } },
    enemies: [],
    eshots: [],
    gems: [],
    ...extra,
  };
}

{
  const player = game({ hp: 1, maxHp: 175, inv: 0, dying: 1 });
  assert.equal(core.applyInvulnerability(player), true);
  assert.equal(player.hp, 175);
  assert.equal(player.inv, 2);
  assert.equal(player.dying, 0);
  assert.equal(core.applyInvulnerability(game({ done: true })), false);
}

{
  const tracker = { game: null, naturalDamage: NaN, lastApplied: NaN };
  const player = game({ stats: { dmg: 2 } });

  assert.equal(core.applyDamage(player, tracker, 1_000), true);
  assert.equal(player.stats.dmg, 10_000);
  assert.equal(tracker.naturalDamage, 2);

  core.applyDamage(player, tracker, 1_000);
  assert.equal(player.stats.dmg, 10_000, "Boosted damage must not be multiplied repeatedly");

  core.applyDamage(player, tracker, 10_000);
  assert.equal(player.stats.dmg, 20_000, "Multiplier changes must reuse natural damage");

  player.stats.dmg = 3;
  core.applyDamage(player, tracker, 1_000);
  assert.equal(player.stats.dmg, 10_000);
  assert.equal(tracker.naturalDamage, 3, "Natural upgrades must become the new damage baseline");
}

{
  const tracker = {
    game: null,
    nextBossAt: NaN,
    forcedBosses: 0,
    activeEnemies: 0,
    damage: { game: null, naturalDamage: NaN, lastApplied: NaN },
  };
  const player = game({
    t: 0,
    hp: 1,
    maxHp: 200,
    inv: 0,
    dying: 1,
    curse: 5,
    curseDyn: 0,
    stats: { dmg: 2, magnet: 34 },
    dropLuck: 1,
    luckRank: 0,
    xpMul: 1,
    areaMul: 1,
    cdMul: 1,
    amt: 20,
    hypeT: 0,
    allPullT: 0,
    spawnT: 5,
    eliteT: 5,
    fieldT: 5,
    signT: 5,
    cacheT: 5,
    bossAt: 180,
    enemies: [{ on: true }, { on: true }, { on: false }],
  });

  assert.equal(core.applyMaxScoreBoosts(player, tracker), true);
  assert.equal(player.hp, 200);
  assert.equal(player.stats.dmg, 10_000);
  assert.equal(player.stats.magnet, 5_000);
  assert.equal(player.dropLuck, 3);
  assert.equal(player.luckRank, 5);
  assert.equal(player.xpMul, 10);
  assert.equal(player.areaMul, 2);
  assert.equal(player.cdMul, 1);
  assert.equal(player.amt, 2);
  assert.equal(player.curse + player.curseDyn, 1_000);
  assert.equal(player.spawnT, 5);
  assert.equal(player.eliteT, 5);
  assert.equal(player.fieldT, 5);
  assert.equal(player.signT, 5);
  assert.equal(player.cacheT, 5);
  assert.equal(tracker.activeEnemies, 2);

  core.applyMaxScoreBoosts(player, tracker);
  assert.equal(tracker.damage.naturalDamage, 2, "Score boosts must preserve natural damage");

  player.t = 60;
  core.applyMaxScoreBoosts(player, tracker);
  assert.equal(player.bossAt, 60);
  assert.equal(tracker.forcedBosses, 1);
}

{
  const regularA = { on: true, kind: "norm" };
  const regularB = { on: true, kind: "fast" };
  const boss = { on: true, kind: "boss" };
  assert.equal(core.trimActivePool([regularA, regularB, boss], 2, (enemy) => enemy.kind === "boss"), 1);
  assert.equal(boss.on, true, "Enemy trimming must preserve bosses");
  assert.equal([regularA, regularB, boss].filter((enemy) => enemy.on).length, 2);
}

{
  assert.equal(core.isHyperMode(game({ scoreMul: 1.5, curse: 0, curseDyn: 0 })), true);
  assert.equal(core.isHyperMode(game({ scoreMul: 1.2, curse: 2, curseDyn: 0 })), false);
  assert.equal(core.isHyperMode(game({ hyper: true, scoreMul: 1 })), true);
}

{
  const pursuer = { x: -90, y: 0, sp: 195 };
  const predicted = core.predictEnemyPosition(pursuer, 0, 0, 232.5, 0, 1.55);
  assert.ok(
    Math.abs(232.5 - predicted.x) < 32,
    "Future-aware pursuit must detect a Hyper enemy intercepting the player's new position",
  );
}

{
  assert.deepEqual(core.identifyItem("Аура Авроры · Ур. 2"), { id: "aura", kind: "weapon" });
  assert.deepEqual(core.identifyItem("Новый навык Verification"), { id: "verif", kind: "passive" });
}

{
  const build = snapshot({ bolt: { rank: 2, evolved: false } });
  const result = core.chooseUpgrade([
    "Новый навык Лайк",
    "Новый навык Даркмод",
    "Новое оружие Аура Авроры",
  ], build);
  assert.equal(result.index, 1, "The active Bolt recipe should take Dark Mode first");
}

{
  const starter = snapshot({ bolt: { rank: 2, evolved: false } });
  const result = core.chooseUpgrade([
    "Неоновый болт Ур. 3",
    "Новое оружие Аура Авроры",
    "Новое оружие Разлив",
  ], starter);
  assert.equal(result.index, 1, "Aura must be acquired before upgrading the starter weapon or taking Spill");
  assert.deepEqual(
    core.plannedWeapons(starter).slice(0, 2),
    ["aura", "spill"],
    "The six-slot plan must begin with Aura and Spill",
  );
}

{
  const auraBuild = snapshot({
    bolt: { rank: 2, evolved: false },
    aura: { rank: 2, evolved: false },
  });
  const result = core.chooseUpgrade([
    "Аура Авроры Ур. 3",
    "Новое оружие Разлив",
    "Новое оружие Спутники",
  ], auraBuild);
  assert.equal(result.index, 1, "Spill must be acquired immediately after Aura");
}

{
  const coreBuild = snapshot({
    aura: { rank: 2, evolved: false },
    spill: { rank: 2, evolved: false },
  });
  const result = core.chooseUpgrade([
    "Новый навык Алгоритм",
    "Новый навык Толпа",
    "Разлив Ур. 3",
  ], coreBuild);
  assert.equal(result.index, 0, "Algorithm must complete the Spill evolution recipe before side passives");
}

{
  const evolved = snapshot({
    aura: { rank: 5, evolved: true },
    spill: { rank: 5, evolved: true },
    orbit: { rank: 5, evolved: true },
    flood: { rank: 5, evolved: true },
    lightning: { rank: 5, evolved: true },
    bolt: { rank: 5, evolved: true },
  }, { like: 2, algo: 5, verif: 5, crowd: 5, repost: 2, darkmode: 5 });
  const result = core.chooseUpgrade([
    "Аура Авроры LB 1",
    "Лайк Ур. 3",
  ], evolved);
  assert.equal(result.index, 1, "All six passive skills must be capped before any Limit Break");
}

{
  const build = snapshot({
    bolt: { rank: 3, evolved: false },
    aura: { rank: 1, evolved: false },
  });
  assert.equal(core.activeEvolution(build).weapon, "aura", "Aura must take strategic priority over the starter Bolt");
}

{
  const build = snapshot(
    { aura: { rank: 3, evolved: false }, bolt: { rank: 5, evolved: true } },
    { darkmode: 1 },
  );
  const result = core.chooseUpgrade([
    "Новый навык Лайк",
    "Неоновый болт LB 1",
    "Новый навык Алгоритм",
  ], build);
  assert.equal(result.index, 0, "Aura should receive Like before off-build passives or limit breaks");
}

{
  const build = snapshot(
    { bolt: { rank: 5, evolved: false }, aura: { rank: 3, evolved: false } },
    { darkmode: 1 },
  );
  const result = core.chooseUpgrade([
    "Неоновый болт Ур. 5",
    "Аура Авроры Ур. 4",
  ], build);
  assert.equal(result.index, 1, "A chest-ready weapon must not consume further level choices");
}

{
  const build = snapshot({ bolt: { rank: 2, evolved: false } });
  const offeredUnlockedFallback = core.chooseUpgrade([
    "Новое оружие Молния",
    "Новый навык Заряд",
  ], build, { allowCursed: true });
  assert.equal(offeredUnlockedFallback.index, 0, "An actually offered unlocked weapon must beat an unusable passive");
}

{
  const build = snapshot({ bolt: { rank: 2, evolved: false } }, {}, { time: 700, hpRatio: 0.9 });
  const safe = core.chooseUpgrade([
    "ПРОКЛЯТ Неоновый болт Ур. 3",
    "Новый навык Даркмод",
  ], build, { allowCursed: false });
  assert.equal(safe.index, 1, "Cursed cards can still be disabled from config");
  const rambo = core.chooseUpgrade([
    "ПРОКЛЯТ Неоновый болт Ур. 3",
    "Новый навык Даркмод",
  ], build, { allowCursed: true });
  assert.equal(rambo.index, 1, "A missing evolution passive must beat even a useful cursed weapon rank");
  const paired = snapshot({ bolt: { rank: 2, evolved: false } }, { darkmode: 1 });
  const pairedRambo = core.chooseUpgrade([
    "ПРОКЛЯТ Неоновый болт Ур. 3",
    "Даркмод Ур. 2",
  ], paired, { allowCursed: true });
  assert.equal(pairedRambo.index, 0, "Once the recipe exists, a useful cursed weapon rank remains valuable");
}

{
  const build = snapshot(
    {
      bolt: { rank: 5, evolved: true },
      aura: { rank: 2, evolved: false },
    },
    { darkmode: 5, like: 1 },
  );
  const result = core.chooseUpgrade([
    "Неоновый болт LB 4",
    "Аура Авроры Ур. 3",
  ], build);
  assert.equal(result.index, 1, "An unfinished evolution must always beat Limit Break on an old evolution");
}

{
  const build = snapshot(
    {
      bolt: { rank: 5, evolved: true },
      orbit: { rank: 4, evolved: false },
    },
    { darkmode: 5 },
  );
  const result = core.chooseUpgrade([
    "Неоновый болт LB 8",
    "Новый навык Верификация",
  ], build);
  assert.equal(result.index, 1, "A missing passive for an owned weapon must be taken immediately");
  assert.equal(core.readyEvolutionCount(snapshot(
    { orbit: { rank: 5, evolved: false } },
    { verif: 1 },
  )), 1, "Chest-ready recipes must be detected");
}

{
  const early = core.choosePermanentUpgrade([
    "Проклятие +10% очков 16 660 AID",
    "Реген +0.1 HP/с 2 000 AID",
  ], { bestTime: 500, goal: "score" });
  assert.equal(early.id, "curse", "Permanent Curse is a score and spawn multiplier");
  const rich = core.choosePermanentUpgrade([
    "Дубликатор +1 снаряд 50 000 AID",
    "Мощь +5% урона 2 000 AID",
  ], { bestTime: 900, goal: "score" });
  assert.equal(rich.id, "amount", "Duplicator is the strongest affordable power spike");
}

{
  const tarot = [
    "Оверклок Каждые 30с фаза",
    "Роевой режим Больше врагов",
    "Без карты Классический забег",
  ];
  assert.equal(core.chooseTarot(tarot, { bestTime: 400 }).id, "swarm");
  assert.equal(core.chooseTarot(tarot, { bestTime: 900 }).id, "swarm");
}

{
  const lootMap = game({
    fields: [
      { on: true, x: 420, y: 0, kind: "hype", life: 20 },
      { on: true, x: 120, y: 0, kind: "pizza", life: 20 },
    ],
    caches: [{ on: true, taken: false, x: -700, y: 0 }],
  });
  assert.equal(core.chooseWorldTarget(lootMap).kind, "cache:skills", "A chest that still grants skill ranks should beat a temporary Hype detour");
}

{
  const cacheMap = game({ caches: [{ on: true, taken: false, x: 650, y: 0 }] });
  assert.equal(core.chooseWorldTarget(cacheMap).kind, "cache:skills", "World caches with available skill ranks must be actively collected");
}

{
  const bootstrapMap = game({
    t: 10,
    level: 1,
    caches: [{ on: true, taken: false, x: 700, y: 0 }],
    gems: Array.from({ length: 8 }, (_, index) => ({
      on: true,
      x: 130 + index * 4,
      y: (index % 2) * 10,
      kind: "xp",
      v: 1,
      ttl: 30,
    })),
  });
  const targets = core.collectWorldTargets(bootstrapMap);
  assert.equal(targets.some((target) => target.kind === "cache:skills"), true, "An early chest rank is part of the power ramp");
  assert.equal(core.chooseWorldTarget(bootstrapMap).kind, "cache:skills", "Early guaranteed skill ranks should beat ordinary XP");
}

{
  const finishedBuild = game({
    weapons: {
      bolt: { lv: 5, evo: true },
      aura: { lv: 5, evo: true },
      orbit: { lv: 5, evo: true },
      lightning: { lv: 5, evo: true },
      spill: { lv: 5, evo: true },
      flood: { lv: 5, evo: true },
    },
    taken: { darkmode: 5, like: 5, verif: 5, repost: 2, algo: 5, crowd: 5 },
  });
  assert.equal(core.buildComplete(finishedBuild), true, "Six evolved weapons and six capped passives finish the updated build");
  finishedBuild.taken.repost = 1;
  assert.equal(core.buildComplete(finishedBuild), false, "Repost must reach its real rank-2 cap");
}

{
  const progress = core.chestProgress(game({
    weapons: {
      aura: { lv: 5, evo: false },
      spill: { lv: 4, evo: false },
    },
    taken: { like: 1, algo: 2 },
  }));
  assert.equal(progress.coreEvolutionReady, true, "A chest must recognize a ready Aura evolution");
  assert.ok(progress.miniUpgrades >= 2, "Map caches must remain valuable while owned skills can gain ranks");
  assert.ok(progress.giftUpgrades > progress.miniUpgrades, "Boss gifts can also fill empty passive slots");
}

{
  const cursedHyperBuild = game({
    t: 30,
    scoreMul: 2.25,
    curse: 5,
    weapons: {
      aura: { lv: 3, evo: false },
      spill: { lv: 5, evo: true },
    },
  });
  assert.equal(core.combatRange(cursedHyperBuild), 215, "Evolved Spill must kite Curse-5 Hyper packs at long range");
  assert.ok(core.earlySafetyFactor(cursedHyperBuild) > 0.3, "Curse-5 Hyper safety must persist beyond the old opening window");
}

{
  const enemies = Array.from({ length: 8 }, (_, index) => ({
    on: true,
    x: 120 + Math.cos(index) * 30,
    y: Math.sin(index) * 30,
    r: 12,
    sp: 30,
    hp: 18,
    score: 10,
    dmg: 8,
    type: "norm",
  }));
  const postBuild = game({
    t: 1_050,
    scoreMul: 2,
    weapons: {
      bolt: { lv: 5, evo: true },
      aura: { lv: 5, evo: true },
      orbit: { lv: 5, evo: true },
      lightning: { lv: 5, evo: true },
      spill: { lv: 5, evo: true },
      flood: { lv: 5, evo: true },
    },
    taken: { darkmode: 5, like: 5, verif: 5, repost: 2, algo: 5, crowd: 5 },
    enemies,
    caches: [{ on: true, taken: false, x: 250, y: 0 }],
  });
  assert.equal(
    core.chooseWorldTarget(postBuild).kind,
    "kill-pack",
    "After the full build, a 150-point cache must lose to sustained kills",
  );
  postBuild.caches[0].x = 400;
  assert.equal(
    core.collectWorldTargets(postBuild).some((target) => target.kind === "cache:score150"),
    false,
    "A post-build cache without an XP backlog is ignored when it requires a long detour",
  );
}

{
  const completeWeapons = {
    bolt: { lv: 5, evo: true },
    aura: { lv: 5, evo: true },
    orbit: { lv: 5, evo: true },
    lightning: { lv: 5, evo: true },
    spill: { lv: 5, evo: true },
    flood: { lv: 5, evo: true },
  };
  const completePassives = { darkmode: 5, like: 5, verif: 5, repost: 2, algo: 5, crowd: 5 };
  const droppedGift = { on: true, x: 620, y: 0, kind: "gift", ttl: 18 };
  const postBuildGift = game({
    t: 1_100,
    scoreMul: 1.5,
    weapons: completeWeapons,
    taken: completePassives,
    gems: [
      droppedGift,
      ...Array.from({ length: 30 }, (_, index) => ({
        on: true,
        x: 500 + (index % 10) * 10,
        y: Math.floor(index / 10) * 12,
        kind: "xp",
        v: 1,
        ttl: 30,
      })),
    ],
  });
  assert.equal(
    core.chooseWorldTarget(postBuildGift).kind,
    "gift:vacuum150",
    "A dropped gift must remain valuable after the build because it vacuums the XP backlog",
  );
}

{
  const firstGift = { on: true, x: 300, y: 0, kind: "gift", ttl: 18 };
  const temptingGift = { on: true, x: 100, y: 30, kind: "gift", ttl: 18 };
  const giftMap = game({ gems: [firstGift, temptingGift] });
  const locked = core.collectWorldTargets(giftMap).find((target) => target.object === firstGift);
  assert.equal(
    core.chooseWorldTarget(giftMap, locked).object,
    firstGift,
    "The planner must finish a viable gift route instead of switching targets every tick",
  );
}

{
  const gift = { on: true, x: 160, y: 0, kind: "gift", ttl: 18 };
  const heart = { on: true, x: -120, y: 0, kind: "heart", ttl: 18 };
  const criticalMap = game({ hp: 40, gems: [gift, heart] });
  const lockedGift = core.collectWorldTargets(criticalMap).find((target) => target.object === gift);
  assert.equal(
    core.chooseWorldTarget(criticalMap, lockedGift).kind,
    "heart",
    "Critical healing must interrupt even a committed gift route",
  );
}

{
  const collectorMap = game({
    t: 1_200,
    enemies: [{
      on: true,
      x: 380,
      y: 0,
      r: 25,
      sp: 90,
      hp: 2_500,
      score: 500,
      dmg: 40,
      type: "boss",
      collector: true,
    }],
  });
  const collector = core.collectWorldTargets(collectorMap).find((target) => target.kind === "collector");
  assert.ok(collector && collector.desiredRange >= 235, "Collectors must be attacked from a safe kiting radius in overtime");
}

{
  assert.equal(core.shouldAutoStart("Играть +300"), true);
  assert.equal(core.shouldAutoStart("Играть +300 реклама"), false);
  assert.equal(core.shouldAutoStart("Play +300 ad"), false);
}

{
  const eastThreat = game({
    enemies: [{ on: true, x: 48, y: 0, r: 16, sp: 80, dmg: 12, type: "fast" }],
  });
  const plan = core.planDirection(eastThreat, { angle: 0, orbitSign: 1, directionCount: 24 });
  assert.ok(plan.x < 0.25, "Planner should leave the cone occupied by a close eastern enemy");
  assert.equal(plan.predictedDamage, 0, "Chosen escape should avoid predicted contact");
}

{
  const earlyThreat = game({
    t: 8,
    level: 1,
    gems: [{ on: true, x: 320, y: 0, kind: "gift", ttl: 20 }],
    enemies: [{ on: true, x: 72, y: 0, r: 16, sp: 80, dmg: 12, type: "fast" }],
  });
  const plan = core.planDirection(earlyThreat, { angle: 0, orbitSign: 1, directionCount: 32 });
  assert.ok(plan.earlySafety > 0.5, "A weak opening build should activate bootstrap safety");
  assert.equal(plan.predictedDamage, 0, "Opening movement must reject contact damage when a safe route exists");
  assert.ok(plan.x < 0.4, "Opening loot must not pull the player through an enemy");
}

{
  const hyperOpening = game({
    t: 20,
    level: 1,
    scoreMul: 1.5,
    curse: 0,
    curseDyn: 0,
    gems: [{ on: true, x: 360, y: 0, kind: "gift", ttl: 20 }],
    enemies: [
      { on: true, x: 82, y: 0, r: 16, sp: 145, dmg: 12, type: "fast" },
      { on: true, x: 45, y: 70, r: 14, sp: 120, dmg: 8, type: "norm" },
    ],
  });
  const plan = core.planDirection(hyperOpening, { angle: 0, orbitSign: 1, directionCount: 32, enemyLimit: 56 });
  assert.ok(plan.earlySafety > 0.65, "Hyper opening protection must remain active while the build is weak");
  assert.equal(plan.target.kind, "gift:skills", "A safe dropped gift must stay the active Hyper objective");
  assert.equal(plan.predictedDamage, 0, "Hyper opening must prefer a zero-contact route");
  assert.ok(plan.x < 0.35, "Hyper loot must not pull the player into an intercepting pack");
}

{
  const curseFiveOpening = game({
    t: 35,
    level: 3,
    hp: 100,
    maxHp: 100,
    scoreMul: 2.25,
    curse: 5,
    curseDyn: 0,
    weapons: { bolt: { lv: 2, evo: false }, aura: { lv: 2, evo: false } },
    taken: { like: 1 },
    gems: [{ on: true, x: 380, y: 0, kind: "gift", ttl: 20 }],
    enemies: [
      { on: true, x: 145, y: 0, r: 16, sp: 190, dmg: 14, type: "fast" },
      { on: true, x: 40, y: 135, r: 14, sp: 135, dmg: 10, type: "norm" },
      { on: true, x: 35, y: -145, r: 14, sp: 135, dmg: 10, type: "norm" },
    ],
  });
  const plan = core.planDirection(curseFiveOpening, { angle: 0, orbitSign: 1, directionCount: 32, enemyLimit: 56 });
  assert.ok(plan.earlySafety > 0.65, "Curse-5 Hyper must retain strong opening protection");
  assert.equal(plan.predictedDamage, 0, "Curse-5 Hyper must route around fast interceptors instead of trading HP");
  assert.ok(plan.x < 0.4, "A skill chest must not cause a direct run through a Curse-5 interceptor");
}

{
  const crossingShot = game({
    gems: [{ on: true, x: 360, y: 0, kind: "gift", ttl: 12 }],
    eshots: [{ on: true, x: 115, y: 0, vx: -170, vy: 0, dmg: 18, r: 6 }],
  });
  const plan = core.planDirection(crossingShot, { angle: 0, orbitSign: 1, directionCount: 32 });
  assert.equal(plan.predictedDamage, 0, "Rambo route must sidestep a crossing projectile instead of face-tanking it");
}

{
  const pack = game({
    weapons: { bolt: { lv: 4, evo: false }, aura: { lv: 4, evo: false } },
    enemies: Array.from({ length: 8 }, (_, index) => ({
      on: true,
      x: 150 + Math.cos(index) * 45,
      y: Math.sin(index) * 45,
      r: 12,
      sp: 30,
      hp: 18,
      score: 10,
      dmg: 8,
      type: "norm",
    })),
  });
  const plan = core.planDirection(pack, { angle: Math.PI / 2, orbitSign: 1, directionCount: 32 });
  assert.equal(plan.target.kind, "kill-pack", "Without better loot, the planner should attack the richest pack");
  assert.ok(plan.killPressure > 0, "Combat route should keep enemies inside weapon reach");
}

{
  const eastLoot = game({ gems: [{ on: true, x: 320, y: 0, kind: "gift" }] });
  const plan = core.planDirection(eastLoot, { angle: 0, orbitSign: 1, directionCount: 24 });
  assert.ok(plan.x > 0.8, "With no threats, the planner should run toward valuable loot");
  assert.equal(plan.target.kind, "gift:skills");
}

{
  const enemies = Array.from({ length: 100 }, (_, index) => ({
    on: true,
    x: Math.cos(index) * (80 + index * 3),
    y: Math.sin(index) * (80 + index * 3),
    r: 12,
    sp: 55 + (index % 4) * 12,
    dmg: 8,
    type: index % 17 === 0 ? "kamikaze" : "norm",
  }));
  const busy = game({ enemies, gems: [{ on: true, x: 500, y: 100, kind: "bear" }] });
  const started = performance.now();
  for (let index = 0; index < 500; index += 1) {
    core.planDirection(busy, { angle: index * 0.01, orbitSign: 1, directionCount: 32, enemyLimit: 56 });
  }
  const elapsed = performance.now() - started;
  assert.ok(elapsed < 1_500, `Planner is too heavy: ${elapsed.toFixed(1)} ms for 500 decisions`);
  console.log(`Planner benchmark: ${elapsed.toFixed(1)} ms / 500 decisions`);
}

console.log("All AID Survivors autopilot tests passed.");
