// ==UserScript==
// @name         AID Survivors Accessibility Autopilot
// @namespace    local.codex.aid-survivors
// @version      4.0.1
// @description  Performance-friendly autopilot with invulnerability, combat boosts, adaptive loot, and run analytics.
// @match        https://aidcrypto.blog/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function createAidAutopilot() {
  "use strict";

  const ITEM_NAMES = {
    bolt: ["Неоновый болт", "Neon bolt"],
    aura: ["Аура Авроры", "Aurora aura"],
    orbit: ["Спутники", "Satellites", "Orbiters"],
    whip: ["Неоновый хлыст", "Neon whip"],
    lightning: ["Молния", "Lightning"],
    spill: ["Разлив", "Spill"],
    mute: ["Мьют", "Mute"],
    premium: ["Премиум", "Premium"],
    forward: ["Форвард", "Forward"],
    flood: ["Флудшторм", "Floodstorm"],
    deadline: ["Дедлайн", "Deadline"],
    pump: ["Памп", "Pump"],
    energy: ["Энергетик", "Energy Drink"],
    like: ["Лайк", "Like"],
    darkmode: ["Даркмод", "Dark Mode"],
    neon: ["Неонка", "Neon Sign"],
    boost: ["Буст", "Boost"],
    algo: ["Алгоритм", "Algorithm"],
    verif: ["Верификация", "Verification"],
    repost: ["Репост", "Repost"],
    viral: ["Вирусность", "Virality"],
    crowd: ["Толпа", "Crowd"],
    freeze: ["Заморозка", "Freeze"],
    charge: ["Заряд", "Charge"],
  };

  const WEAPONS = new Set([
    "bolt", "aura", "orbit", "whip", "lightning", "spill",
    "mute", "premium", "forward", "flood", "deadline", "pump",
  ]);
  const PASSIVES = new Set([
    "energy", "like", "darkmode", "neon", "boost", "algo",
    "verif", "repost", "viral", "crowd", "freeze", "charge",
  ]);
  const PASSIVE_MAX = {
    energy: 5, like: 5, darkmode: 5, neon: 5, boost: 5, algo: 5,
    verif: 5, repost: 2, viral: 5, crowd: 5, freeze: 5, charge: 5,
  };
  const RECIPES = {
    bolt: { passive: "darkmode", evolution: "starfall" },
    aura: { passive: "like", evolution: "neon-heart" },
    orbit: { passive: "verif", evolution: "diamond-belt" },
    whip: { passive: "energy", evolution: "storm" },
    lightning: { passive: "repost", evolution: "blackout" },
    spill: { passive: "algo", evolution: "neon-sea" },
    mute: { passive: "neon", evolution: "ban-hammer" },
    premium: { passive: "boost", evolution: "immunity" },
    forward: { passive: "viral", evolution: "viral" },
    flood: { passive: "crowd", evolution: "raid" },
    deadline: { passive: "freeze", evolution: "blockchain" },
    pump: { passive: "charge", evolution: "to-the-moon" },
  };

  // First three recipes are available to a fresh account. Later entries are
  // picked automatically as soon as the game unlocks and offers them.
  const BUILD_ORDER = [
    "aura", "spill", "orbit", "flood", "lightning", "bolt",
    "deadline", "premium", "mute", "whip", "forward", "pump",
  ];
  const WEAPON_BASE = {
    aura: 900, spill: 875, orbit: 635, flood: 625, lightning: 615,
    bolt: 590, deadline: 575, premium: 550, mute: 535, whip: 515,
    forward: 495, pump: 485,
  };
  const PASSIVE_BASE = {
    like: 850, algo: 825, darkmode: 600, verif: 580, freeze: 560,
    repost: 540, boost: 530, neon: 510, energy: 500,
    crowd: 480, viral: 465, charge: 450,
  };
  const CORE_WEAPON_BONUS = { aura: 20_000, spill: 18_500 };

  const PERMANENT_PATTERNS = [
    { id: "amount", pattern: /Дубликатор|Duplicator/i, score: 1_000 },
    { id: "curse", pattern: /Проклятие|Curse/i, score: 970 },
    { id: "might", pattern: /Мощь|Might/i, score: 940 },
    { id: "revive", pattern: /Второе дыхание|Second Wind/i, score: 925 },
    { id: "area", pattern: /Область|Area/i, score: 915 },
    { id: "tempo", pattern: /Темп|Tempo/i, score: 905 },
    { id: "regen", pattern: /Реген|Regen/i, score: 875 },
    { id: "armor", pattern: /Броня|Armor/i, score: 860 },
    { id: "maxhp", pattern: /Живучесть|Vitality|Max HP/i, score: 850 },
    { id: "magnet", pattern: /Магнит|Magnet/i, score: 825 },
    { id: "luck", pattern: /Удача|Luck/i, score: 805 },
    { id: "growth", pattern: /Мудрость|Wisdom/i, score: 790 },
    { id: "speed", pattern: /Ботинки|Boots/i, score: 770 },
    { id: "reroll", pattern: /Реролл|Reroll/i, score: 745 },
    { id: "banish", pattern: /Изгнание|Banish/i, score: 735 },
    { id: "greed", pattern: /Жадность|Greed/i, score: 80 },
  ];

  const TAROT_PATTERNS = [
    { id: "swarm", pattern: /Роевой режим|Swarm mode/i, score: 1_000 },
    { id: "allin", pattern: /Ва-банк|All-in/i, score: 975 },
    { id: "feed", pattern: /Штурм-фид|Storm feed/i, score: 955 },
    { id: "aurora", pattern: /Аврора-шторм|Aurora Storm/i, score: 935 },
    { id: "mirror", pattern: /Зеркало|Mirror/i, score: 915 },
    { id: "overclock", pattern: /Оверклок|Overclock/i, score: 900 },
    { id: "harvest", pattern: /Кровавая жатва|Blood Harvest/i, score: 880 },
    { id: "vitrine", pattern: /Витрина|Showcase/i, score: 855 },
    { id: "sync", pattern: /Синк|Sync/i, score: 840 },
    { id: "ice", pattern: /Лёд-протокол|Ice protocol/i, score: 825 },
    { id: "solo", pattern: /Соло-стрим|Solo stream/i, score: 800 },
    { id: "flash", pattern: /Вспышка|Flashback/i, score: 780 },
    { id: "vitamin", pattern: /Витамин|Vitamin/i, score: 750 },
    { id: "none", pattern: /Без карты|No card/i, score: 1 },
  ];

  const ENEMY_WEIGHT = {
    norm: 1, fast: 1.35, tank: 1.55, boss: 5.5, swarm: 0.55,
    spitter: 1.7, kamikaze: 5.2, shield: 1.8, ghost: 2.1,
  };
  const GEM_WEIGHT = {
    gift: 8_000, mini: 6_500, bear: 6_000, star: 4_200,
    heart: 2_000, xp: 55,
  };
  const FIELD_WEIGHT = {
    hype: 9_500, ban: 8_500, mute: 7_500, magnet: 7_200, pizza: 2_200,
  };

  const DEFAULT_DAMAGE_MULTIPLIER = 1_000;
  const MINIMUM_DAMAGE = 10_000;

  const CONFIG_DEFAULTS = {
    enabled: true,
    damageMultiplier: DEFAULT_DAMAGE_MULTIPLIER,
    curseTarget: 1_000,
    dropLuck: 3,
    luckRank: 5,
    xpMultiplier: 10,
    magnet: 5_000,
    areaMultiplier: 2,
    cooldownMultiplier: 1,
    maxExtraProjectiles: 2,
    bossEverySeconds: 60,
    maxActiveEnemies: 120,
    maxEnemyProjectiles: 80,
    maxGroundDrops: 160,
    scoreFirst: true,
    targetMinutes: 30,
    movementIntervalMs: 90,
    uiIntervalMs: 260,
    hudIntervalMs: 500,
    enemyLimit: 56,
    shotLimit: 24,
    directionCount: 32,
    autoPermanentUpgrades: true,
    autoTarot: true,
    autoStartFreeRuns: true,
    autoHyperMode: true,
    allowCursedCards: true,
    showHud: true,
    persistRunStats: true,
  };

  function clamp(value, low, high) {
    return Math.max(low, Math.min(high, value));
  }

  function normalizeText(value) {
    return String(value || "")
      .replace(/[\u00a0\u202f]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function angleDistance(a, b) {
    return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  }

  function identifyItem(text) {
    const normalized = normalizeText(text).toLocaleLowerCase("ru-RU");
    for (const [id, names] of Object.entries(ITEM_NAMES)) {
      if (names.some((name) => normalized.includes(name.toLocaleLowerCase("ru-RU")))) {
        return { id, kind: WEAPONS.has(id) ? "weapon" : "passive" };
      }
    }
    return null;
  }

  function nextRankFromText(text) {
    const match = normalizeText(text).match(/(?:Ур\.|Lv\.?)[\s:]*(\d+)/i);
    return match ? Number(match[1]) : 1;
  }

  function makeBuildSnapshot(game, fallback) {
    const weapons = {};
    const passives = {};
    if (game && game.weapons) {
      for (const [id, weapon] of Object.entries(game.weapons)) {
        if (weapon) weapons[id] = { rank: Number(weapon.lv) || 1, evolved: !!weapon.evo };
      }
    } else if (fallback && fallback.weapons) {
      for (const id of fallback.weapons) weapons[id] = { rank: fallback.ranks[id] || 1, evolved: false };
    }
    if (game && game.taken) {
      for (const id of PASSIVES) {
        const rank = Number(game.taken[id]) || 0;
        if (rank) passives[id] = rank;
      }
    } else if (fallback && fallback.passives) {
      for (const id of fallback.passives) passives[id] = fallback.ranks[id] || 1;
    }
    return {
      weapons,
      passives,
      weaponCount: Object.keys(weapons).length,
      passiveCount: Object.keys(passives).length,
      weaponSlots: Number(game?.arc?.wslots) || 6,
      passiveSlots: 6,
      time: Number(game && game.t) || 0,
      hpRatio: game ? (Number(game.hp) || 0) / Math.max(1, Number(game.maxHp) || 1) : 1,
      level: Number(game && game.level) || 1,
    };
  }

  function plannedWeapons(snapshot) {
    const slotLimit = Number(snapshot.weaponSlots) || 6;
    const selected = Object.keys(snapshot.weapons);
    const ordered = BUILD_ORDER.filter((id) => selected.includes(id));
    for (const id of selected) if (!ordered.includes(id)) ordered.push(id);
    for (const id of BUILD_ORDER) {
      if (ordered.length >= slotLimit) break;
      if (!ordered.includes(id)) ordered.push(id);
    }
    return ordered
      .slice(0, slotLimit)
      .sort((a, b) => {
        const ai = BUILD_ORDER.indexOf(a);
        const bi = BUILD_ORDER.indexOf(b);
        return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi);
      });
  }

  function activeEvolution(snapshot) {
    const plan = plannedWeapons(snapshot);
    const candidates = plan
      .map((weaponId, index) => {
        const weapon = snapshot.weapons[weaponId];
        const recipe = RECIPES[weaponId];
        if (!weapon || !recipe || weapon.evolved) return null;
        const hasPassive = !!snapshot.passives[recipe.passive];
        const ready = weapon.rank >= 5 && hasPassive;
        return {
          index,
          weapon: weaponId,
          passive: recipe.passive,
          phase: ready ? "chest" : "recipe",
          // Keep working on the most advanced pair. Merely accepting a new
          // weapon must never abandon the recipe that was already in progress.
          progress: (ready ? 10_000 : 0)
            + (weaponId === "aura" ? 6_000 : weaponId === "spill" ? 5_400 : 0)
            + (hasPassive ? 1_000 : 0)
            + weapon.rank * 100 - index,
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.progress - a.progress);
    if (candidates.length) return candidates[0];
    return { index: plan.length, weapon: null, passive: null, phase: "complete" };
  }

  function readyEvolutionCount(snapshot) {
    return Object.entries(snapshot.weapons || {}).reduce((count, [weaponId, weapon]) => {
      const recipe = RECIPES[weaponId];
      return count + (!weapon.evolved && weapon.rank >= 5 && recipe && snapshot.passives[recipe.passive] ? 1 : 0);
    }, 0);
  }

  function scoreUpgradeText(text, snapshot, options = {}) {
    const item = identifyItem(text);
    if (!item) return -50_000;
    const cursed = /ПРОКЛЯТ|CURSED/i.test(text);
    const allowCursed = options.allowCursed !== false;
    // A cursed choice grants two ranks for one level-up and only adds 0.08
    // curse: +0.8% score/enemy scaling. For a score build this is a bargain.
    let score = cursed ? (allowCursed ? 2_600 : -20_000) : 0;
    const focus = activeEvolution(snapshot);
    const plan = plannedWeapons(snapshot);
    const evolutionWorkLeft = plan.some((weaponId) => !snapshot.weapons[weaponId]?.evolved);
    const passiveWorkLeft = snapshot.passiveCount < (snapshot.passiveSlots || 6)
      || Object.entries(snapshot.passives).some(([id, rank]) => rank < (PASSIVE_MAX[id] || 5));
    const newItem = /Новое оружие|Новый навык|New weapon|New skill/i.test(text);
    const limitBreak = /\bLB\s*\d+|Limit Break/i.test(text);

    if (item.kind === "weapon") {
      const current = snapshot.weapons[item.id];
      const rank = current ? current.rank : 0;
      const planIndex = plan.indexOf(item.id);
      if (!current && snapshot.weaponCount >= (snapshot.weaponSlots || 6)) return score - 30_000;
      if (planIndex < 0) {
        // Locked weapons never appear. Accept the best actually offered weapon
        // when a slot is free instead of waiting forever for a locked ideal.
        return score + (WEAPON_BASE[item.id] || 300) + (newItem ? 520 : 260);
      }
      if (current && current.evolved) {
        if (evolutionWorkLeft) return score - 20_000;
        if (passiveWorkLeft) return score - 12_000;
        return score + (limitBreak ? 3_400 : 1_300) + (WEAPON_BASE[item.id] || 0);
      }
      if (current && rank >= 5 && !current.evolved) return score - 12_000;
      if (focus.phase === "chest" && item.id !== focus.weapon && rank >= 4) {
        return score - 18_000;
      }
      score += WEAPON_BASE[item.id] || 300;
      score += current ? 1_250 : 720;
      if (CORE_WEAPON_BONUS[item.id]) {
        score += current ? CORE_WEAPON_BONUS[item.id] * 0.42 : CORE_WEAPON_BONUS[item.id];
      }
      if (current && RECIPES[item.id] && snapshot.passives[RECIPES[item.id].passive]) {
        score += 8_500;
      }
      if (item.id === focus.weapon) score += 7_000 + Math.max(0, 5 - rank) * 120;
      else if (rank > 0) score += 1_400 - Math.max(0, rank - 3) * 350;
      else score += Math.max(0, 4 - planIndex) * 120;
      if (/Ур\.\s*5|Lv\.\s*5|До эволюции|Evolution/i.test(text)) score += 1_700;
      if (newItem && !current) score += 180;
      return score;
    }

    const current = snapshot.passives[item.id] || 0;
    if (!current && snapshot.passiveCount >= (snapshot.passiveSlots || 6)) return score - 30_000;
    const pairedWeapon = Object.keys(RECIPES).find((id) => RECIPES[id].passive === item.id);
    const pairIndex = plan.indexOf(pairedWeapon);
    if (pairIndex < 0) return score - 8_000;
    const ownedPair = snapshot.weapons[pairedWeapon];
    score += PASSIVE_BASE[item.id] || 300;
    if (!current && ownedPair && !ownedPair.evolved) {
      score += 16_000 + ownedPair.rank * 500;
    } else if (!current && pairedWeapon && ownedPair) {
      score += 2_200;
    }
    if (item.id === focus.passive && !current) score += 8_200;
    else if (!current) score += 1_000 + Math.max(0, 4 - pairIndex) * 100;
    else if (focus.phase !== "complete") score -= 2_400 + current * 180;
    else score += 6_200 - current * 90;
    return score;
  }

  function chooseUpgrade(texts, snapshot, options = {}) {
    let best = null;
    texts.forEach((text, index) => {
      const score = scoreUpgradeText(text, snapshot, options);
      if (!best || score > best.score) best = { index, score, text };
    });
    return best;
  }

  function rememberUpgrade(text, fallback) {
    const item = identifyItem(text);
    if (!item) return;
    const nextRank = nextRankFromText(text);
    fallback.ranks[item.id] = Math.max(fallback.ranks[item.id] || 0, nextRank);
    if (item.kind === "weapon") fallback.weapons.add(item.id);
    else fallback.passives.add(item.id);
  }

  function parsePrice(text) {
    const match = normalizeText(text).match(/(\d[\d ]*)\s*AID/i);
    return match ? Number(match[1].replace(/\s/g, "")) : Infinity;
  }

  function choosePermanentUpgrade(texts, context = {}) {
    let best = null;
    for (let index = 0; index < texts.length; index += 1) {
      const text = normalizeText(texts[index]);
      const found = PERMANENT_PATTERNS.find((entry) => entry.pattern.test(text));
      if (!found) continue;
      const price = parsePrice(text);
      let score = found.score;
      // Greed affects withdrawal, not survival or leaderboard points.
      if (found.id === "greed" && context.goal !== "withdrawal") score = 10;
      // Small tie-breaker prevents buying an expensive side-grade before a
      // nearly equal core stat, while preserving the two power spikes above.
      if (found.id !== "revive" && found.id !== "amount") score -= Math.min(90, price / 2_000);
      if (!best || score > best.score) best = { index, id: found.id, score, price, text };
    }
    return best;
  }

  function chooseTarot(texts, context = {}) {
    let best = null;
    texts.forEach((text, index) => {
      const found = TAROT_PATTERNS.find((entry) => entry.pattern.test(normalizeText(text)));
      if (!found) return;
      const score = found.score;
      if (!best || score > best.score) best = { index, id: found.id, score, text };
    });
    return best;
  }

  function shouldAutoStart(text) {
    const normalized = normalizeText(text);
    return /^(Играть|Play)(?:\s|$)/i.test(normalized) && !/реклама|advert|\bad\b/i.test(normalized);
  }

  function nearestActive(items, x, y, limit) {
    return (items || [])
      .filter((item) => item && item.on !== false)
      .map((item) => ({ item, d2: (item.x - x) ** 2 + (item.y - y) ** 2 }))
      .sort((a, b) => a.d2 - b.d2)
      .slice(0, limit)
      .map((entry) => entry.item);
  }

  function combatPower(game) {
    const stats = game.stats || {};
    let power = Math.max(0.6, (stats.dmg || 1) * (stats.rateB || 1));
    for (const weapon of Object.values(game.weapons || {})) {
      if (!weapon) continue;
      power += (weapon.lv || 1) * 0.72 + (weapon.evo ? 5.5 : 0);
    }
    if ((game.hypeT || 0) > 0) power *= 1.65;
    power *= Math.max(1, game.areaMul || 1);
    return power;
  }

  function isHyperMode(game) {
    if (game && game.hyper === true) return true;
    const curse = (Number(game && game.curse) || 0) + (Number(game && game.curseDyn) || 0);
    const baseScoreMultiplier = 1 + curse * 0.1;
    const observedMultiplier = Number(game && game.scoreMul) || baseScoreMultiplier;
    // The live game does not copy the `hyper` flag into its public combat
    // object. It does, however, apply the exact x1.5 Hyper score multiplier.
    return observedMultiplier / Math.max(1, baseScoreMultiplier) >= 1.42;
  }

  function earlySafetyFactor(game, power = combatPower(game)) {
    const hyper = isHyperMode(game);
    const curse = (Number(game && game.curse) || 0) + (Number(game && game.curseDyn) || 0);
    const highCurseHyper = hyper && curse >= 3;
    const safetyWindow = highCurseHyper ? 180 : hyper ? 125 : 75;
    const timeProtection = clamp((safetyWindow - (Number(game.t) || 0)) / safetyWindow, 0, 1);
    const safePower = highCurseHyper ? 18 : 10;
    const weakBuild = clamp((safePower - power) / (safePower - 2), 0, 1);
    return clamp(timeProtection * weakBuild * (hyper ? 1.18 : 1), 0, 1);
  }

  function buildComplete(game) {
    const weapons = Object.values(game.weapons || {}).filter(Boolean);
    const requiredWeapons = game.arc?.wslots === 2 ? 2 : 6;
    if (weapons.length < requiredWeapons || !weapons.every((weapon) => weapon.evo)) return false;
    const taken = game.taken || {};
    const selectedPassives = Object.keys(taken).filter((id) => (taken[id] || 0) > 0);
    if (selectedPassives.length < 6) return false;
    return selectedPassives.every((id) => (taken[id] || 0) >= (PASSIVE_MAX[id] || 5));
  }

  function chestProgress(game) {
    const weapons = Object.entries(game.weapons || {}).filter(([, weapon]) => weapon);
    const taken = game.taken || {};
    const ownedPassives = Object.keys(taken).filter((id) => (taken[id] || 0) > 0);
    const weaponLevels = weapons.filter(([, weapon]) => !weapon.evo && (weapon.lv || 1) < 5).length;
    const passiveLevels = ownedPassives.filter((id) => (taken[id] || 0) < (PASSIVE_MAX[id] || 5)).length;
    const readyEvolutions = weapons.filter(([id, weapon]) => (
      !weapon.evo && (weapon.lv || 1) >= 5 && RECIPES[id] && (taken[RECIPES[id].passive] || 0) > 0
    ));
    const coreEvolutionReady = readyEvolutions.some(([id]) => id === "aura" || id === "spill");
    return {
      miniUpgrades: weaponLevels + passiveLevels,
      giftUpgrades: weaponLevels + passiveLevels + Math.max(0, 6 - ownedPassives.length),
      readyEvolutions: readyEvolutions.length,
      coreEvolutionReady,
    };
  }

  function combatRange(game) {
    const weapons = game.weapons || {};
    const aura = auraRadius(game);
    const orbit = weapons.orbit;
    const orbitRadii = [56, 62, 68, 76, 84];
    const orbitRange = orbit
      ? (orbit.evo ? 78 : orbitRadii[clamp((orbit.lv || 1) - 1, 0, 4)]) + 22
      : 0;
    const closeRange = Math.max(aura ? aura * 0.74 : 0, orbitRange);
    const curse = (Number(game.curse) || 0) + (Number(game.curseDyn) || 0);
    const highThreatHyper = isHyperMode(game) && curse >= 3;
    if (highThreatHyper && weapons.spill) {
      return weapons.spill.evo ? 215 : 175;
    }
    if (highThreatHyper && closeRange) return clamp(Math.max(closeRange, 138), 120, 165);
    if (closeRange) return clamp(closeRange, 58, 145);
    if (weapons.whip) return 115;
    return 175;
  }

  function targetScore(value, distance, speed, ttl = Infinity) {
    const eta = distance / Math.max(1, speed);
    if (Number.isFinite(ttl) && ttl > 0 && eta > ttl - 0.25) return -Infinity;
    const urgency = Number.isFinite(ttl) && ttl > 0 ? 1 + clamp((eta + 2) / ttl, 0, 0.8) : 1;
    return (value * urgency) / (1 + distance / 310);
  }

  function collectWorldTargets(game) {
    const px = game.px || 0;
    const py = game.py || 0;
    const speed = (game.stats && game.stats.speed) || 150;
    const hpRatio = (game.hp || 0) / Math.max(1, game.maxHp || 1);
    const overtime = clamp(((game.t || 0) - 900) / 900, 0, 1);
    const completedBuild = buildComplete(game);
    const scoreMultiplier = Number(game.scoreMul) || 1;
    const earlySafety = earlySafetyFactor(game);
    const curse = (Number(game.curse) || 0) + (Number(game.curseDyn) || 0);
    const hyper = isHyperMode(game);
    const evolutionReady = readyEvolutionCount(makeBuildSnapshot(game, null));
    const chest = chestProgress(game);
    const enemies = nearestActive(game.enemies, px, py, 80);
    const activeCount = enemies.length;
    const xpGems = [];
    const targets = [];
    const add = (x, y, kind, value, options = {}) => {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      const distance = Math.hypot(x - px, y - py);
      const maxDistance = options.maxDistance || 2_200;
      if (distance > maxDistance) return;
      const score = targetScore(value, distance, speed, options.ttl);
      if (!Number.isFinite(score)) return;
      targets.push({
        x, y, kind, value, distance, score,
        pickup: options.pickup !== false,
        desiredRange: options.desiredRange || 0,
        object: options.object || null,
      });
    };

    // Field items are the strongest temporary combat swings. Hype doubles
    // attack rate; Ban damages the entire screen; Mute freezes it; Magnet
    // converts the XP backlog into levels and score.
    for (const field of game.fields || []) {
      if (!field || field.on === false) continue;
      let value = FIELD_WEIGHT[field.kind] || 1_000;
      if (field.kind === "hype" && (game.hypeT || 0) > 6) value *= 0.28;
      if (field.kind === "magnet" && (game.allPullT || 0) > 1) value *= 0.3;
      if (field.kind === "ban") value *= 0.65 + Math.min(1.7, activeCount / 18);
      if (field.kind === "mute") value *= 0.7 + Math.min(1.4, activeCount / 24);
      if (field.kind === "pizza") {
        const pizzaThreshold = 0.7 + overtime * 0.16;
        value *= hpRatio < pizzaThreshold ? 2.4 : hpRatio < pizzaThreshold + 0.1 ? 0.8 : 0.08;
      }
      add(field.x, field.y, `field:${field.kind}`, value, {
        ttl: field.life,
        maxDistance: 2_200 - earlySafety * 1_450,
        object: field,
      });
    }

    // World caches give an upgrade or 150 score and vacuum. They respawn every
    // 18–30 seconds, so ignoring them throws away a large part of a run.
    for (const cache of game.caches || []) {
      if (cache && cache.on !== false && !cache.taken) {
        const xpBacklog = (game.gems || []).filter((gem) => gem && gem.on && gem.kind === "xp" && !gem.stealBy).length;
        const hasSkillUpgrade = chest.miniUpgrades > 0;
        const value = hasSkillUpgrade
          ? 17_000 + chest.miniUpgrades * 1_350 + xpBacklog * 18
          : 150 * scoreMultiplier + xpBacklog * 10;
        add(cache.x, cache.y, hasSkillUpgrade ? "cache:skills" : "cache:score150", value, {
          maxDistance: hasSkillUpgrade
            ? Math.max(720, 1_750 - earlySafety * 850 - (hyper && curse >= 5 ? 180 : 0))
            : (xpBacklog > 25 ? 560 : 300),
          object: cache,
        });
      }
    }

    // The guarded location chest is worth routing across the map for. Once its
    // guard exists, target the guard so weapons actively finish the objective.
    if (game.guardPos && !game.guardOpened) {
      if (game.guardAlive && game.guardEnemy && game.guardEnemy.on) {
        add(game.guardEnemy.x, game.guardEnemy.y, "guard", 12_000, {
          pickup: false,
          desiredRange: combatRange(game) + earlySafety * 35,
          maxDistance: 2_500 - earlySafety * 1_750,
          object: game.guardEnemy,
        });
      } else {
        add(game.guardPos.x, game.guardPos.y, "guard-cache", completedBuild ? 1_500 : 11_000, {
          maxDistance: completedBuild ? 450 : 2_500 - earlySafety * 1_850,
        });
      }
    }

    const activeGems = nearestActive(game.gems, px, py, 120).filter((gem) => !gem.stealBy);
    for (const gem of activeGems) {
      if ((gem.kind || "xp") === "xp") xpGems.push(gem);
    }
    for (const gem of activeGems) {
      if (gem.stealBy) continue;
      const kind = gem.kind || "xp";
      if (kind === "xp") continue;
      let value = GEM_WEIGHT[kind] || 250;
      if (kind === "heart") {
        const healThreshold = 0.72 + overtime * 0.16 + earlySafety * 0.18 + (hyper ? 0.08 : 0);
        value *= hpRatio < healThreshold - 0.22 ? 2.8 : hpRatio < healThreshold ? 1.25 : 0.05;
      }
      if (kind === "bear") value *= (game.allPullT || 0) > 0 ? 0.15 : 1 + xpGems.length / 45;
      if (kind === "star") value *= 0.55 + Math.min(2, activeCount / 22);
      let chestKind = kind;
      if (kind === "gift") {
        const bigGiftMultiplier = Number(gem.v) >= 2 ? 1.75 : 1;
        if (chest.readyEvolutions > 0) {
          value = (chest.coreEvolutionReady ? 72_000 : 42_000)
            + chest.readyEvolutions * 5_000;
          chestKind = "gift:evolution";
        } else if (chest.giftUpgrades > 0) {
          value = (24_000 + chest.giftUpgrades * 1_700) * bigGiftMultiplier;
          chestKind = "gift:skills";
        } else {
          value = 6_200 + 150 * scoreMultiplier + Math.min(3_600, xpGems.length * 36);
          chestKind = "gift:vacuum150";
        }
      } else if (kind === "mini") {
        if (chest.miniUpgrades > 0) {
          value = 16_000 + chest.miniUpgrades * 1_250;
          chestKind = "mini:skills";
        } else {
          value = 4_400 + 150 * scoreMultiplier + Math.min(2_400, xpGems.length * 24);
          chestKind = "mini:vacuum150";
        }
      }
      add(gem.x, gem.y, chestKind, value, {
        ttl: gem.ttl,
        maxDistance: kind === "gift" && (chest.readyEvolutions > 0 || chest.giftUpgrades > 0)
          ? 2_200 - earlySafety * 650
          : kind === "mini" && chest.miniUpgrades > 0
            ? 1_750 - earlySafety * 650
            : (kind === "gift" ? 1_150 : kind === "mini" ? 900 : 1_900 - earlySafety * 1_000),
        object: gem,
      });
    }

    // Cluster crystals instead of chasing one crystal at a time. Crystal value
    // is both direct score and the level-ups that create the kill build.
    if (!(game.allPullT > 0) && xpGems.length) {
      let bestCluster = null;
      const seeds = xpGems.slice(0, 32);
      for (let index = 0; index < seeds.length; index += 2) {
        const seed = seeds[index];
        let sx = 0;
        let sy = 0;
        let total = 0;
        let count = 0;
        let ttl = Infinity;
        for (const gem of xpGems) {
          if ((gem.x - seed.x) ** 2 + (gem.y - seed.y) ** 2 > 155 ** 2) continue;
          const value = Math.max(1, Number(gem.v) || 1);
          sx += gem.x * value;
          sy += gem.y * value;
          total += value;
          count += 1;
          if (Number.isFinite(gem.ttl) && gem.ttl > 0) ttl = Math.min(ttl, gem.ttl);
        }
        const cluster = { x: sx / total, y: sy / total, total, count, ttl };
        if (!bestCluster || total > bestCluster.total) bestCluster = cluster;
      }
      if (bestCluster) {
        const earlyLevelBoost = 1
          + clamp((24 - (game.level || 1)) / 24, 0, 1.1)
          + earlySafety * 0.7;
        add(bestCluster.x, bestCluster.y, "xp-cluster", 320 + bestCluster.total * 95 * earlyLevelBoost, {
          maxDistance: 1_550 - earlySafety * 300,
          ttl: bestCluster.ttl,
        });
      }
    }

    // Signs burst into gems and sometimes gifts/fields. They are secondary
    // objectives: take nearby ones, but never cross the whole map for one.
    for (const sign of nearestActive(game.signs, px, py, 16)) {
      add(sign.x, sign.y, "sign", 760, { maxDistance: 720, object: sign });
    }

    const preferredRange = combatRange(game);
    // Bosses, collectors and elites are direct score plus guaranteed chests.
    for (const enemy of enemies) {
      if (!(enemy.collector || enemy.type === "boss" || enemy.elite || enemy.guard)) continue;
      const baseScore = Number(enemy.score) || (enemy.type === "boss" ? 250 : 35);
      let value = enemy.collector
        ? Math.max(14_000, baseScore * 50)
        : enemy.type === "boss"
          ? Math.max(8_000, baseScore * 30)
          : enemy.guard
            ? 9_000
            : Math.max(4_200, baseScore * 15);
      if (!completedBuild && evolutionReady > 0 && (enemy.type === "boss" || enemy.elite)) {
        value *= 1.65;
      }
      add(enemy.x, enemy.y, enemy.collector ? "collector" : enemy.guard ? "guard" : enemy.elite ? "elite" : "boss", value, {
        pickup: false,
        desiredRange: enemy.collector
          ? Math.max(235, preferredRange)
          : enemy.type === "boss" && overtime > 0
            ? Math.max(180, preferredRange)
            : preferredRange + earlySafety * 35 + (hyper ? 24 : 0),
        maxDistance: 1_800,
        object: enemy,
      });
    }

    // Find the richest nearby pack. The bot circles its kill radius instead of
    // fleeing from it, which keeps Aura/Orbit and automatic weapons productive.
    let bestPack = null;
    for (const seed of enemies.slice(0, 22)) {
      let sx = 0;
      let sy = 0;
      let weight = 0;
      let value = 0;
      let count = 0;
      for (const enemy of enemies) {
        if ((enemy.x - seed.x) ** 2 + (enemy.y - seed.y) ** 2 > 210 ** 2) continue;
        const enemyScore = Number(enemy.score) || ({ norm: 10, fast: 15, tank: 30, swarm: 3, spitter: 25, kamikaze: 20, shield: 35, ghost: 25 }[enemy.type] || 10);
        const killability = 1 / Math.max(8, Number(enemy.hp) || 8);
        const w = enemyScore * killability;
        sx += enemy.x * w;
        sy += enemy.y * w;
        weight += w;
        value += enemyScore;
        count += 1;
      }
      const pack = { x: sx / Math.max(0.001, weight), y: sy / Math.max(0.001, weight), value, count };
      const packScore = value + count * 18;
      if (!bestPack || packScore > bestPack.packScore) bestPack = { ...pack, packScore };
    }
    if (bestPack && bestPack.count >= 2) {
      add(bestPack.x, bestPack.y, "kill-pack", 700 + bestPack.packScore * 8, {
        pickup: false,
        desiredRange: Math.max(preferredRange + earlySafety * 35 + (hyper ? 24 : 0), 70 + overtime * 45),
        maxDistance: 1_200,
      });
    }
    return targets;
  }

  function isGiftTarget(target) {
    return Boolean(target && (/^(gift|mini)(?::|$)/.test(target.kind) || target.kind === "cache:skills"));
  }

  function chooseWorldTarget(game, lockedTarget = null) {
    const targets = collectWorldTargets(game).sort((a, b) => b.score - a.score);
    const best = targets[0] || null;
    const hpRatio = (Number(game.hp) || 0) / Math.max(1, Number(game.maxHp) || 1);
    const healing = targets.find((target) => target.kind === "heart" || target.kind === "field:pizza");
    if (healing && (hpRatio < 0.46 || (hpRatio < 0.62 && healing.score >= (best?.score || 0) * 0.55))) {
      return healing;
    }
    if (!lockedTarget || !isGiftTarget(lockedTarget)) return best;

    // Object identity is stable in the live game's object pool. Keeping the
    // same skill chest prevents 90 ms retargeting jitter when pack scores move.
    const locked = targets.find((target) => (
      target.object && lockedTarget.object && target.object === lockedTarget.object
    ));
    if (!locked) return best;

    const urgentHeal = best && (best.kind === "heart" || best.kind === "field:pizza") && hpRatio < 0.58;
    const criticalObjective = best && /^(collector|boss|guard)/.test(best.kind) && best.score > locked.score * 2.4;
    if (urgentHeal || criticalObjective) return best;
    return locked.score >= (best?.score || 0) * 0.42 ? locked : best;
  }

  function advanceToward(x, y, targetX, targetY, distance) {
    const dx = targetX - x;
    const dy = targetY - y;
    const remaining = Math.hypot(dx, dy);
    if (!remaining || distance >= remaining) return { x: targetX, y: targetY };
    return { x: x + (dx / remaining) * distance, y: y + (dy / remaining) * distance };
  }

  function predictEnemyPosition(enemy, px, py, playerX, playerY, horizon) {
    if (Number.isFinite(enemy.vx) && Number.isFinite(enemy.vy)) {
      return { x: enemy.x + enemy.vx * horizon, y: enemy.y + enemy.vy * horizon };
    }
    const speed = Number(enemy.sp) || 0;
    // Live enemies steer toward the player's current position every frame.
    // Two pursuit steps approximate that curved interception path; projecting
    // toward the old player position (the 3.3 behaviour) badly underestimated
    // contact risk when Hyper made enemies 30% faster.
    const midPlayerX = (px + playerX) * 0.5;
    const midPlayerY = (py + playerY) * 0.5;
    const first = advanceToward(enemy.x, enemy.y, midPlayerX, midPlayerY, speed * horizon * 0.5);
    return advanceToward(first.x, first.y, playerX, playerY, speed * horizon * 0.5);
  }

  function auraRadius(game) {
    const aura = game.weapons && game.weapons.aura;
    if (!aura) return 0;
    const radii = [56, 66, 78, 90, 104];
    const rank = clamp((aura.lv || 1) - 1, 0, 4);
    return (aura.evo ? 146 : radii[rank]) * (game.areaMul || 1);
  }

  function scoreDirection(game, angle, scene, target, memory) {
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    const speed = (game.stats && game.stats.speed) || 150;
    const hpRatio = (game.hp || 0) / Math.max(1, game.maxHp || 1);
    const time = game.t || 0;
    const overtime = clamp((time - 900) / 900, 0, 1);
    const hyper = scene.hyper;
    const curse = (Number(game.curse) || 0) + (Number(game.curseDyn) || 0);
    const highCurseHyper = hyper && curse >= 3;
    const earlySafety = earlySafetyFactor(game, scene.power);
    const emergencyThreshold = 0.34 + overtime * 0.16 + earlySafety * 0.14 + (hyper ? 0.08 : 0);
    const emergency = hpRatio < emergencyThreshold;
    const aggression = clamp(0.72 + scene.power / 28 + hpRatio * 0.35, 0.85, 1.7);
    const dangerScale = ((0.75 + overtime * 1.25 + (1 - hpRatio) * 2.2) / aggression)
      * (1 + earlySafety * 2.4)
      * (hyper ? 1.55 : 1)
      * (1 + Math.max(0, curse - 2) * 0.14);
    let score = 0;
    let predictedDamage = 0;
    let closest = Infinity;
    let killPressure = 0;

    if (target) {
      const tx = target.x - game.px;
      const ty = target.y - game.py;
      const td = Math.hypot(tx, ty) || 1;
      const alignment = (tx * dirX + ty * dirY) / td;
      const projectedX = game.px + dirX * speed * 0.72;
      const projectedY = game.py + dirY * speed * 0.72;
      const projectedDistance = Math.hypot(target.x - projectedX, target.y - projectedY);
      const permission = emergency && target.kind !== "heart" && target.kind !== "field:pizza" ? 0.3 : 1;
      if (target.pickup) {
        const progress = td - projectedDistance;
        score += (progress / Math.max(1, speed * 0.72)) * Math.min(3_200, target.score * 2.3) * permission;
      } else {
        const desired = target.desiredRange || scene.combatRange;
        const rangeError = Math.abs(projectedDistance - desired);
        score += Math.max(-1_500, target.score * 1.6 - rangeError * 7.5) * permission;
        if (Math.abs(td - desired) < 85) {
          const strafe = Math.abs((-ty / td) * dirX + (tx / td) * dirY);
          score += strafe * Math.min(1_100, target.score);
        } else {
          score += alignment * Math.min(900, target.score);
        }
      }
    }

    const turn = angleDistance(angle, memory.angle);
    score -= turn * (scene.immediateDanger ? 18 : 42);
    const curveAngle = memory.angle + memory.orbitSign * 0.2;
    score -= angleDistance(angle, curveAngle) * 13;

    const horizons = highCurseHyper
      ? [0.14, 0.32, 0.58, 0.9, 1.3, 1.85]
      : hyper
        ? [0.18, 0.42, 0.78, 1.2, 1.7]
        : [0.28, 0.62, 1.05, 1.45];
    const combatHorizonIndex = 2;
    const aura = scene.aura;
    let auraTargets = 0;
    for (const enemy of scene.enemies) {
      const weight = ENEMY_WEIGHT[enemy.type] || 1;
      const enemyRadius = Number(enemy.r) || 12;
      const contact = enemyRadius + 17 + (enemy.collector || enemy.type === "boss" ? 22 : 7);
      let minDistance = Infinity;
      let combatDistance = Infinity;
      for (let horizonIndex = 0; horizonIndex < horizons.length; horizonIndex += 1) {
        const horizon = horizons[horizonIndex];
        const playerX = game.px + dirX * speed * horizon;
        const playerY = game.py + dirY * speed * horizon;
        const predictedEnemy = predictEnemyPosition(enemy, game.px, game.py, playerX, playerY, horizon);
        const distance = Math.hypot(predictedEnemy.x - playerX, predictedEnemy.y - playerY);
        minDistance = Math.min(minDistance, distance);
        if (horizonIndex === combatHorizonIndex) combatDistance = distance;
      }
      closest = Math.min(closest, minDistance - contact);
      const enemyScore = Number(enemy.score) || ({ norm: 10, fast: 15, tank: 30, boss: 250, swarm: 3, spitter: 25, kamikaze: 20, shield: 35, ghost: 25 }[enemy.type] || 10);
      const killability = clamp((scene.power * 26) / Math.max(12, Number(enemy.hp) || 12), 0.15, 2.2);
      if (combatDistance < scene.attackRange) {
        const rangeQuality = 1 - Math.abs(combatDistance - scene.combatRange) / Math.max(scene.attackRange, 1);
        const offense = enemyScore * killability * (2.4 + Math.max(0, rangeQuality) * 2.8);
        killPressure += offense;
        score += offense;
      }
      const pressureRange = contact
        + (emergency ? 140 : 72 + overtime * 48 + earlySafety * 72)
        + (hyper ? 48 : 0)
        + (highCurseHyper ? 34 : 0);
      if (minDistance < pressureRange) {
        const pressure = 1 - (minDistance - contact) / Math.max(1, pressureRange - contact);
        const special = enemy.collector
          ? 2.8 + overtime
          : enemy.type === "kamikaze" || enemy.type === "boss"
            ? 1.8 + overtime * 0.5
            : 1;
        score -= clamp(pressure, 0, 1) ** 2
          * (emergency ? 560 : 145 + earlySafety * 320)
          * weight * special * dangerScale;
      }
      if (minDistance < contact) {
        const damage = Math.max(1, Number(enemy.dmg) || 8) * weight;
        predictedDamage += damage;
        score -= damage * (emergency ? 420 : 155 + earlySafety * 360) * dangerScale;
      }
      if (aura && minDistance < aura * 0.9 && !enemy.collector) auraTargets += 1;
    }

    for (const shot of scene.shots) {
      const vx = Number(shot.vx) || 0;
      const vy = Number(shot.vy) || 0;
      let minDistance = Infinity;
      for (const horizon of horizons) {
        const playerX = game.px + dirX * speed * horizon;
        const playerY = game.py + dirY * speed * horizon;
        minDistance = Math.min(minDistance, Math.hypot(
          shot.x + vx * horizon - playerX,
          shot.y + vy * horizon - playerY,
        ));
      }
      const hitRadius = (Number(shot.r) || 6) + 15;
      if (minDistance < hitRadius + 58 + overtime * 22) {
        score -= (hitRadius + 58 + overtime * 22 - minDistance) * 29 * (1 + overtime + (1 - hpRatio));
      }
      if (minDistance < hitRadius) {
        predictedDamage += Math.max(1, Number(shot.dmg) || 10);
        score -= 5_000 * (1 + overtime + (1 - hpRatio));
      }
    }

    if (auraTargets) {
      score += Math.min(12, auraTargets) * 58 * (emergency ? 0.25 : 1);
    }
    if (closest < 0) score -= emergency ? 8_000 : 2_600;
    return { score, predictedDamage, closest, auraTargets, killPressure, angle };
  }

  function planDirection(game, memory = {}) {
    const started = typeof performance !== "undefined" ? performance.now() : Date.now();
    const priorAngle = Number.isFinite(memory.angle) ? memory.angle : 0;
    const orbitSign = memory.orbitSign === -1 ? -1 : 1;
    const hyper = isHyperMode(game);
    const curse = (Number(game.curse) || 0) + (Number(game.curseDyn) || 0);
    const highCurseHyper = hyper && curse >= 3;
    const enemies = nearestActive(
      game.enemies,
      game.px,
      game.py,
      (memory.enemyLimit || 44) + (highCurseHyper ? 28 : hyper ? 16 : 0),
    );
    const shots = nearestActive(game.eshots, game.px, game.py, memory.shotLimit || 24);
    const target = chooseWorldTarget(game, memory.targetLock);
    const scene = {
      enemies,
      shots,
      aura: auraRadius(game),
      power: combatPower(game),
      hyper,
      combatRange: combatRange(game),
      attackRange: 0,
      immediateDanger: enemies.some((enemy) => Math.hypot(enemy.x - game.px, enemy.y - game.py) < (enemy.r || 12) + 90),
    };
    const hasRanged = Object.keys(game.weapons || {}).some((id) => ["bolt", "lightning", "spill", "forward", "flood", "deadline", "pump"].includes(id));
    scene.attackRange = Math.max(scene.aura * 1.08, scene.combatRange + 65, hasRanged ? 270 : 0);
    const count = Math.max(memory.directionCount || 24, highCurseHyper ? 48 : hyper ? 40 : 0);
    const angles = [];
    for (let index = 0; index < count; index += 1) angles.push((index / count) * Math.PI * 2);
    angles.push(priorAngle + orbitSign * 0.18);
    if (target) {
      const targetAngle = Math.atan2(target.y - game.py, target.x - game.px);
      angles.push(targetAngle, targetAngle + Math.PI / 2, targetAngle - Math.PI / 2, targetAngle + Math.PI);
    }
    const results = [];
    for (const angle of angles) {
      const result = scoreDirection(game, angle, scene, target, { angle: priorAngle, orbitSign });
      results.push(result);
    }
    results.sort((a, b) => b.score - a.score);
    let best = results[0];
    const hpRatio = (game.hp || 0) / Math.max(1, game.maxHp || 1);
    const overtime = clamp(((game.t || 0) - 900) / 900, 0, 1);
    const earlySafety = earlySafetyFactor(game, scene.power);
    const emergencyThreshold = 0.34 + overtime * 0.16 + earlySafety * 0.14
      + (hyper ? 0.08 : 0) + (highCurseHyper ? 0.07 : 0);
    const maxTradeFraction = clamp(
      0.3 - overtime * 0.1 - earlySafety * 0.18 - (hyper ? 0.08 : 0) - (highCurseHyper ? 0.04 : 0),
      0.06,
      0.3,
    );
    if (isGiftTarget(target)) {
      const safeClearance = highCurseHyper ? 34 : hyper ? 20 : 8;
      const safeGiftRoutes = results
        .filter((result) => result.predictedDamage === 0 && result.closest >= safeClearance)
        .sort((a, b) => b.score - a.score);
      const zeroDamageGiftRoutes = results
        .filter((result) => result.predictedDamage === 0)
        .sort((a, b) => b.closest - a.closest || b.score - a.score);
      if (safeGiftRoutes.length) best = safeGiftRoutes[0];
      else if (zeroDamageGiftRoutes.length) best = zeroDamageGiftRoutes[0];
      else {
        const speed = (game.stats && game.stats.speed) || 150;
        const eta = target.distance / Math.max(1, speed);
        const expiresSoon = Number.isFinite(target.object?.ttl)
          && target.object.ttl > 0
          && target.object.ttl < eta + 1.1;
        if (!expiresSoon || hpRatio < 0.78) {
          best = [...results].sort(
            (a, b) => a.predictedDamage - b.predictedDamage || b.closest - a.closest || b.score - a.score,
          )[0];
        }
      }
    }
    if (earlySafety > 0.05) {
      const clearance = 10 + earlySafety * 30 + (hyper ? 28 : 0) + (highCurseHyper ? 22 : 0);
      const clearRoutes = results
        .filter((result) => result.predictedDamage === 0 && result.closest >= clearance)
        .sort((a, b) => b.score - a.score);
      const zeroDamageRoutes = results
        .filter((result) => result.predictedDamage === 0)
        .sort((a, b) => b.closest - a.closest || b.score - a.score);
      if (clearRoutes.length) best = clearRoutes[0];
      else if (zeroDamageRoutes.length) best = zeroDamageRoutes[0];
      else {
        best = [...results].sort(
          (a, b) => a.predictedDamage - b.predictedDamage || b.closest - a.closest || b.score - a.score,
        )[0];
      }
    }
    if (hpRatio < emergencyThreshold || best.predictedDamage >= Math.max(14, (game.hp || 1) * maxTradeFraction)) {
      // Rambo still ducks when the next hit would end the run.
      best = [...results].sort((a, b) => a.predictedDamage - b.predictedDamage || b.closest - a.closest || b.score - a.score)[0];
    }
    const elapsed = (typeof performance !== "undefined" ? performance.now() : Date.now()) - started;
    return {
      x: Math.cos(best.angle),
      y: Math.sin(best.angle),
      angle: best.angle,
      score: best.score,
      predictedDamage: best.predictedDamage,
      closest: best.closest,
      auraTargets: best.auraTargets,
      killPressure: best.killPressure,
      combatPower: scene.power,
      earlySafety,
      target,
      enemyCount: enemies.length,
      planningMs: elapsed,
    };
  }

  function applyInvulnerability(game) {
    if (!game || game.done) return false;
    game.hp = Math.max(1, Number(game.maxHp) || 100);
    game.inv = Math.max(2, Number(game.inv) || 0);
    game.dying = 0;
    return true;
  }

  function amplifiedDamage(naturalDamage, multiplier = DEFAULT_DAMAGE_MULTIPLIER) {
    const base = Math.max(0.01, Number(naturalDamage) || 1);
    const factor = Math.max(1, Number(multiplier) || DEFAULT_DAMAGE_MULTIPLIER);
    return Math.max(MINIMUM_DAMAGE, base * factor);
  }

  function applyDamage(game, tracker, multiplier = DEFAULT_DAMAGE_MULTIPLIER) {
    if (!game || game.done || !game.stats || !Number.isFinite(Number(game.stats.dmg))) return false;

    const current = Number(game.stats.dmg);
    if (
      tracker.game !== game || !Number.isFinite(tracker.lastApplied)
      || Math.abs(current - tracker.lastApplied) > Math.max(0.0001, Math.abs(tracker.lastApplied) * 1e-8)
    ) {
      tracker.game = game;
      tracker.naturalDamage = current;
    }

    const boosted = amplifiedDamage(tracker.naturalDamage, multiplier);
    game.stats.dmg = boosted;
    tracker.lastApplied = boosted;
    return true;
  }

  function activeEnemyCount(game) {
    return game && Array.isArray(game.enemies)
      ? game.enemies.reduce((count, enemy) => count + (enemy && enemy.on ? 1 : 0), 0)
      : 0;
  }

  function trimActivePool(items, maximum, preserve = () => false) {
    if (!Array.isArray(items)) return 0;
    const active = items.filter((item) => item && item.on);
    const limit = Math.max(0, Number(maximum) || 0);
    if (active.length <= limit) return 0;

    const prioritized = active.sort((a, b) => Number(preserve(b)) - Number(preserve(a)));
    const retained = new Set(prioritized.slice(0, limit));
    let removed = 0;
    for (const item of active) {
      if (retained.has(item)) continue;
      item.on = false;
      removed += 1;
    }
    return removed;
  }

  function applyMaxScoreBoosts(game, tracker, settings = CONFIG_DEFAULTS) {
    if (!game || game.done || !game.stats) return false;

    const gameChanged = tracker.game !== game;
    if (gameChanged) {
      tracker.game = game;
      tracker.nextBossAt = (Number(game.t) || 0) + settings.bossEverySeconds;
    }

    applyInvulnerability(game);
    applyDamage(game, tracker.damage, settings.damageMultiplier);

    game.stats.magnet = Math.max(settings.magnet, Number(game.stats.magnet) || 0);
    game.dropLuck = settings.dropLuck;
    game.luckRank = settings.luckRank;
    game.xpMul = settings.xpMultiplier;
    game.areaMul = settings.areaMultiplier;
    game.cdMul = settings.cooldownMultiplier;
    game.amt = Math.min(settings.maxExtraProjectiles, Math.max(0, Number(game.amt) || 0));
    game.hypeT = Math.max(10, Number(game.hypeT) || 0);
    game.allPullT = Math.max(4, Number(game.allPullT) || 0);

    const permanentCurse = Number(game.curse) || 0;
    game.curseDyn = Math.max(0, settings.curseTarget - permanentCurse);

    trimActivePool(
      game.enemies,
      settings.maxActiveEnemies,
      (enemy) => enemy.kind === "boss" || enemy.type === "boss",
    );
    trimActivePool(game.eshots, settings.maxEnemyProjectiles);
    trimActivePool(
      game.gems,
      settings.maxGroundDrops,
      (drop) => ["gift", "mini", "bear", "star", "heart"].includes(drop.kind),
    );
    tracker.activeEnemies = activeEnemyCount(game);

    const gameTime = Number(game.t) || 0;
    if (!Number.isFinite(tracker.nextBossAt)) {
      tracker.nextBossAt = gameTime + settings.bossEverySeconds;
    }
    if (gameTime >= tracker.nextBossAt) {
      game.bossAt = Math.min(Number(game.bossAt) || Infinity, gameTime);
      tracker.nextBossAt = gameTime + settings.bossEverySeconds;
      tracker.forcedBosses += 1;
    }

    return true;
  }

  const core = {
    ITEM_NAMES,
    RECIPES,
    BUILD_ORDER,
    CONFIG_DEFAULTS,
    normalizeText,
    angleDistance,
    identifyItem,
    nextRankFromText,
    makeBuildSnapshot,
    plannedWeapons,
    activeEvolution,
    readyEvolutionCount,
    scoreUpgradeText,
    chooseUpgrade,
    rememberUpgrade,
    parsePrice,
    choosePermanentUpgrade,
    chooseTarot,
    shouldAutoStart,
    buildComplete,
    chestProgress,
    combatPower,
    isHyperMode,
    earlySafetyFactor,
    combatRange,
    collectWorldTargets,
    chooseWorldTarget,
    isGiftTarget,
    predictEnemyPosition,
    scoreDirection,
    planDirection,
    applyInvulnerability,
    amplifiedDamage,
    applyDamage,
    activeEnemyCount,
    trimActivePool,
    applyMaxScoreBoosts,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = core;
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.AID_AUTOPILOT) return;

  const RUN_STORAGE_KEY = "aid-autopilot:last-run:v2";
  const HUD_COLLAPSED_STORAGE_KEY = "aid-autopilot:hud-collapsed:v1";
  function loadLastRun() {
    try {
      return JSON.parse(localStorage.getItem(RUN_STORAGE_KEY) || "null");
    } catch (_error) {
      return null;
    }
  }

  function loadHudCollapsed() {
    try {
      return localStorage.getItem(HUD_COLLAPSED_STORAGE_KEY) === "1";
    } catch (_error) {
      return false;
    }
  }

  const config = { ...CONFIG_DEFAULTS };
  const state = {
    enabled: true,
    game: null,
    canvas: null,
    joyOwned: false,
    fallbackPointer: false,
    angle: Math.random() * Math.PI * 2,
    orbitSign: 1,
    lastOrbitFlip: 0,
    lastReactScan: 0,
    lastActionAt: 0,
    lastChoiceAt: 0,
    lastHudAt: 0,
    lastPlan: null,
    targetLock: null,
    status: "Запуск…",
    lobbyPhase: "upgrades",
    modalOpenedAt: 0,
    bestTime: 0,
    tarotPicked: false,
    pendingBanish: false,
    endScreenHeld: false,
    historyExpanded: false,
    hudCollapsed: loadHudCollapsed(),
    events: [],
    runTelemetry: null,
    lastRun: loadLastRun(),
    boostTracker: {
      game: null,
      nextBossAt: NaN,
      forcedBosses: 0,
      activeEnemies: 0,
      damage: { game: null, naturalDamage: NaN, lastApplied: NaN },
    },
    build: { weapons: new Set(["bolt"]), passives: new Set(), ranks: { bolt: 1 } },
    counters: { choices: 0, chests: 0, runs: 0, purchases: 0 },
  };

  let panel = null;
  let statusNode = null;
  let detailNode = null;
  let eventsNode = null;
  let historyNode = null;
  let historyButton = null;
  let hudBody = null;
  let collapseButton = null;
  let toggleButton = null;

  function formatTime(seconds) {
    const value = Math.max(0, Math.floor(Number(seconds) || 0));
    return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
  }

  function formatNumber(value) {
    return Math.round(Number(value) || 0).toLocaleString("ru-RU");
  }

  function recordEvent(message, gameTime = state.game?.t) {
    if (!message) return;
    const last = state.events[state.events.length - 1];
    if (last && last.message === message && Date.now() - last.at < 1_500) return;
    state.events.push({ at: Date.now(), time: Number(gameTime) || 0, message });
    if (state.events.length > 14) state.events.shift();
  }

  function beginRunTelemetry(game) {
    state.runTelemetry = {
      startedAt: Date.now(),
      lastT: Number(game.t) || 0,
      lastKills: Number(game.kills) || 0,
      lastScore: Number(game.score) || 0,
      lastHp: Number(game.hp) || 0,
      minHpRatio: 1,
      damageTaken: 0,
      healing: 0,
      maxEnemies: 0,
      maxCurse: Number(game.curse || 0) + Number(game.curseDyn || 0),
      peakKpm15: 0,
      samples: [],
      buffSeconds: { hype: 0, vacuum: 0, overtime: 0 },
      targets: {},
      pickups: {},
      dangerEpisodes: 0,
      dodges: 0,
      dangerActive: false,
      dangerHp: Number(game.hp) || 0,
      lastTargetRef: null,
      lastTargetKind: null,
      lastTargetPickup: false,
      lastSampleAt: -1,
      finalized: false,
    };
    state.endScreenHeld = false;
    state.lastPlan = null;
    state.targetLock = null;
    recordEvent("Старт нового забега", game.t);
  }

  function updateRunTelemetry(game, plan) {
    let telemetry = state.runTelemetry;
    const gameTime = Number(game.t) || 0;
    if (!telemetry || telemetry.finalized || gameTime + 2 < telemetry.lastT) {
      beginRunTelemetry(game);
      telemetry = state.runTelemetry;
    }
    const dt = clamp(gameTime - telemetry.lastT, 0, 0.5);
    const hp = Number(game.hp) || 0;
    const maxHp = Math.max(1, Number(game.maxHp) || 1);
    const hpDelta = hp - telemetry.lastHp;
    if (hpDelta < 0) telemetry.damageTaken += -hpDelta;
    else if (hpDelta > 0) telemetry.healing += hpDelta;
    telemetry.minHpRatio = Math.min(telemetry.minHpRatio, hp / maxHp);
    telemetry.maxCurse = Math.max(
      telemetry.maxCurse,
      Number(game.curse || 0) + Number(game.curseDyn || 0),
    );
    if ((game.hypeT || 0) > 0) telemetry.buffSeconds.hype += dt;
    if ((game.allPullT || 0) > 0) telemetry.buffSeconds.vacuum += dt;
    if (gameTime >= 900) telemetry.buffSeconds.overtime += dt;

    if (telemetry.lastTargetRef && telemetry.lastTargetPickup) {
      const stillActive = telemetry.lastTargetRef.on !== false && !telemetry.lastTargetRef.taken;
      if (!stillActive) {
        const kind = telemetry.lastTargetKind || "loot";
        telemetry.pickups[kind] = (telemetry.pickups[kind] || 0) + 1;
        recordEvent(`Подобрано: ${kind}`, gameTime);
      }
    }

    const targetKind = plan?.target?.kind || "combat-roam";
    telemetry.targets[targetKind] = (telemetry.targets[targetKind] || 0) + dt;
    if (targetKind !== telemetry.lastTargetKind) {
      recordEvent(`Новая цель: ${targetKind}`, gameTime);
    }
    telemetry.lastTargetRef = plan?.target?.object || null;
    telemetry.lastTargetKind = targetKind;
    telemetry.lastTargetPickup = !!plan?.target?.pickup;

    const danger = (plan?.predictedDamage || 0) > 0;
    if (danger && !telemetry.dangerActive) {
      telemetry.dangerActive = true;
      telemetry.dangerHp = hp;
      telemetry.dangerEpisodes += 1;
    } else if (!danger && telemetry.dangerActive) {
      if (hp >= telemetry.dangerHp - 0.5) telemetry.dodges += 1;
      telemetry.dangerActive = false;
    }

    if (gameTime - telemetry.lastSampleAt >= 0.5) {
      telemetry.lastSampleAt = gameTime;
      telemetry.maxEnemies = Math.max(
        telemetry.maxEnemies,
        (game.enemies || []).reduce((count, enemy) => count + (enemy && enemy.on ? 1 : 0), 0),
      );
      telemetry.samples.push({ t: gameTime, kills: Number(game.kills) || 0, score: Number(game.score) || 0 });
      while (telemetry.samples.length > 2 && gameTime - telemetry.samples[0].t > 15) telemetry.samples.shift();
      const oldest = telemetry.samples[0];
      const span = gameTime - oldest.t;
      if (span > 2) {
        telemetry.peakKpm15 = Math.max(telemetry.peakKpm15, ((Number(game.kills) || 0) - oldest.kills) * 60 / span);
      }
    }
    telemetry.lastT = gameTime;
    telemetry.lastKills = Number(game.kills) || 0;
    telemetry.lastScore = Number(game.score) || 0;
    telemetry.lastHp = hp;
  }

  function finalizeRun(game, reason = null) {
    if (!game) return state.lastRun;
    if (!state.runTelemetry) beginRunTelemetry(game);
    const telemetry = state.runTelemetry;
    if (telemetry.finalized) return state.lastRun;
    updateRunTelemetry(game, state.lastPlan);
    telemetry.finalized = true;
    const duration = Math.floor(Number(game.t) || 0);
    const kills = Number(game.kills) || 0;
    const score = Math.floor(Number(game.score) || 0);
    const minutes = Math.max(1 / 60, duration / 60);
    const weapons = Object.entries(game.weapons || {}).map(([id, weapon]) => ({
      id,
      rank: Number(weapon?.lv) || 1,
      evolved: !!weapon?.evo,
      limitBreak: Number(game.lb?.[id]) || 0,
    }));
    const passives = Object.entries(game.taken || {})
      .filter(([, rank]) => Number(rank) > 0)
      .map(([id, rank]) => ({ id, rank: Number(rank) || 0 }));
    const report = {
      endedAt: Date.now(),
      result: reason || (duration >= 1_799 ? "30:00" : "death"),
      duration,
      score,
      kills,
      kpm: kills / minutes,
      scorePerMin: score / minutes,
      level: Number(game.level) || 1,
      evolutions: Number(game.evoCount) || weapons.filter((weapon) => weapon.evolved).length,
      bosses: Number(game.bossKills) || 0,
      collectors: Number(game.collectorKills) || 0,
      maxCurse: telemetry.maxCurse,
      maxScoreMultiplier: Number(game.scoreMul) || 1,
      peakKpm15: telemetry.peakKpm15,
      maxEnemies: telemetry.maxEnemies,
      minHpPercent: telemetry.minHpRatio * 100,
      damageTaken: telemetry.damageTaken,
      healing: telemetry.healing,
      dangerEpisodes: telemetry.dangerEpisodes,
      dodges: telemetry.dodges,
      buffSeconds: { ...telemetry.buffSeconds },
      pickups: { ...telemetry.pickups },
      targets: { ...telemetry.targets },
      weapons,
      passives,
    };
    state.lastRun = report;
    if (config.persistRunStats) {
      try {
        localStorage.setItem(RUN_STORAGE_KEY, JSON.stringify(report));
      } catch (_error) {
        // Statistics remain available in memory when storage is unavailable.
      }
    }
    recordEvent(duration >= 1_799 ? "30:00 — полный забег завершён" : "Забег завершён — экран оставлен открытым", duration);
    return report;
  }

  function isRendered(element) {
    if (!element) return false;
    const rect = element.getBoundingClientRect();
    return rect.width > 2 && rect.height > 2 && getComputedStyle(element).visibility !== "hidden";
  }

  function isVisible(element) {
    return isRendered(element) && !element.disabled;
  }

  function buttonText(button) {
    return normalizeText(button && (button.innerText || button.textContent));
  }

  function visibleButtons(root = document) {
    return Array.from(root.querySelectorAll("button")).filter(isVisible);
  }

  function findButton(pattern, root = document) {
    return visibleButtons(root).find((button) => pattern.test(buttonText(button))) || null;
  }

  function setStatus(text) {
    state.status = text;
    if (statusNode) statusNode.textContent = text;
  }

  function canAct(delay = 450) {
    return Date.now() - state.lastActionAt >= delay;
  }

  function clickElement(element, status, delay = 450) {
    if (!isVisible(element) || !canAct(delay)) return false;
    state.lastActionAt = Date.now();
    if (status) {
      setStatus(status);
      recordEvent(status);
    }
    element.click();
    return true;
  }

  function findGameCanvas() {
    return Array.from(document.querySelectorAll("canvas"))
      .map((canvas) => ({ canvas, rect: canvas.getBoundingClientRect() }))
      .filter(({ rect }) => rect.width >= innerWidth * 0.72 && rect.height >= innerHeight * 0.62)
      .sort((a, b) => b.rect.width * b.rect.height - a.rect.width * a.rect.height)[0]?.canvas || null;
  }

  function findReactGameState(canvas) {
    if (!canvas) return null;
    const fiberKey = Object.keys(canvas).find((key) => key.startsWith("__reactFiber$"));
    let fiber = fiberKey ? canvas[fiberKey] : null;
    let depth = 0;
    while (fiber && depth++ < 90) {
      let hook = fiber.memoizedState;
      let hookCount = 0;
      while (hook && hookCount++ < 140) {
        const value = hook.memoizedState;
        const current = value && typeof value === "object" ? value.current : null;
        if (
          current && current.joy && Array.isArray(current.enemies) &&
          Array.isArray(current.gems) && Number.isFinite(current.px) && Number.isFinite(current.py)
        ) return current;
        hook = hook.next;
      }
      fiber = fiber.return;
    }
    return null;
  }

  function releaseMovement() {
    if (state.game && state.game.joy && state.joyOwned) {
      state.game.joy.on = false;
      state.game.joy.dx = 0;
      state.game.joy.dy = 0;
    }
    if (state.fallbackPointer) {
      window.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, buttons: 0, clientX: innerWidth / 2, clientY: innerHeight / 2 }));
    }
    state.joyOwned = false;
    state.fallbackPointer = false;
  }

  function fallbackSteer(canvas, direction) {
    const rect = canvas.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    if (!state.fallbackPointer) {
      canvas.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, buttons: 1, clientX: centerX, clientY: centerY }));
      state.fallbackPointer = true;
    }
    window.dispatchEvent(new MouseEvent("mousemove", {
      bubbles: true, buttons: 1,
      clientX: centerX + direction.x * 56,
      clientY: centerY + direction.y * 56,
    }));
  }

  function gameUiBlocksMovement() {
    if (document.querySelector(".gm-lowh-lvlcards")) return true;
    return Array.from(document.querySelectorAll('[role="dialog"]')).some(isVisible);
  }

  function movementTick() {
    const canvas = state.canvas && document.contains(state.canvas) ? state.canvas : findGameCanvas();
    state.canvas = canvas;
    if (!canvas) return releaseMovement();

    const now = performance.now();
    if (!state.game || state.game.done || now - state.lastReactScan > 700) {
      state.lastReactScan = now;
      const scannedGame = findReactGameState(canvas);
      if (scannedGame) state.game = scannedGame;
    }
    applyMaxScoreBoosts(state.game, state.boostTracker, config);

    if (!state.enabled || gameUiBlocksMovement()) return releaseMovement();
    if (now - state.lastOrbitFlip > 7_500) {
      state.orbitSign *= -1;
      state.lastOrbitFlip = now;
    }

    if (state.game?.done) {
      finalizeRun(state.game, (state.game.t || 0) >= 1_799 ? "30:00" : "death");
      releaseMovement();
      state.endScreenHeld = true;
      setStatus((state.game.t || 0) >= 1_799
        ? "30:00 достигнуты — результат оставлен на экране"
        : "Забег завершён — результат оставлен на экране");
      return;
    }

    if (state.game) {
      const plan = planDirection(state.game, {
        angle: state.angle,
        orbitSign: state.orbitSign,
        enemyLimit: config.enemyLimit,
        shotLimit: config.shotLimit,
        directionCount: config.directionCount,
        targetLock: state.targetLock,
      });
      state.lastPlan = plan;
      state.targetLock = isGiftTarget(plan.target) ? plan.target : null;
      updateRunTelemetry(state.game, plan);
      state.angle = plan.angle;
      state.game.joy.on = true;
      state.game.joy.id = "aid-accessibility-autopilot";
      state.game.joy.dx = plan.x * 60;
      state.game.joy.dy = plan.y * 60;
      state.joyOwned = true;
      if (plan.predictedDamage > 0 && now - state.lastOrbitFlip > 850) {
        state.orbitSign *= -1;
        state.lastOrbitFlip = now;
      }
      if (plan.earlySafety > 0.18) {
        setStatus(`Безопасный разгон → ${plan.target?.kind || "XP и ближайшая пачка"}`);
      } else {
        setStatus(plan.target ? `RAMBO → ${plan.target.kind}` : "RAMBO: режу ближайшую пачку");
      }
      return;
    }

    // The direct React state is normally found immediately. This fallback does
    // not inspect pixels and emits only lightweight joystick mouse events.
    state.angle += state.orbitSign * 0.045;
    fallbackSteer(canvas, { x: Math.cos(state.angle), y: Math.sin(state.angle) });
    setStatus("Боевой круг (режим совместимости)");
  }

  function levelDialog() {
    const cards = document.querySelector(".gm-lowh-lvlcards");
    if (cards) return cards;
    return Array.from(document.querySelectorAll('[role="dialog"]')).find((dialog) =>
      /Новый уровень|Level up/i.test(normalizeText(dialog.getAttribute("aria-label") || dialog.innerText)),
    ) || null;
  }

  function cardButtons(dialog) {
    let buttons = Array.from(dialog.querySelectorAll(":scope > button")).filter(isVisible);
    if (!buttons.length) buttons = visibleButtons(dialog);
    return buttons.filter((button) => {
      const text = buttonText(button);
      return identifyItem(text) && !/Реролл|Reroll|Изгнан|Изгнать|Banish/i.test(text);
    });
  }

  function handleLevelUp() {
    const dialog = levelDialog();
    if (!dialog) return false;
    releaseMovement();
    if (performance.now() - state.lastChoiceAt < 320) return true;
    const cards = cardButtons(dialog);
    if (!cards.length) return true;
    const snapshot = makeBuildSnapshot(state.game, state.build);
    const allowCursed = config.allowCursedCards;
    const ranked = cards
      .map((button, index) => ({ button, index, text: buttonText(button), score: scoreUpgradeText(buttonText(button), snapshot, { allowCursed }) }))
      .sort((a, b) => b.score - a.score);
    const best = ranked[0];
    const reroll = findButton(/Реролл|Reroll/i, dialog);
    const banish = findButton(/Изгнан|Изгнать|Banish/i, dialog);
    const skip = findButton(/Пропуск|Skip/i, dialog);

    if (state.pendingBanish) {
      const unwanted = ranked.find((entry) => entry.score < 0) || ranked[ranked.length - 1];
      state.pendingBanish = false;
      if (unwanted) {
        state.lastChoiceAt = performance.now();
        return clickElement(unwanted.button, `Изгнание: ${unwanted.text.slice(0, 38)}`, 220) || true;
      }
    }
    if ((!best || best.score < -1_000) && reroll && !reroll.disabled) {
      state.lastChoiceAt = performance.now();
      return clickElement(reroll, "Реролл: ищу карту для эволюции", 260) || true;
    }
    if ((!best || best.score < -5_000) && banish && !banish.disabled) {
      state.lastChoiceAt = performance.now();
      state.pendingBanish = true;
      return clickElement(banish, "Изгоняю карту вне сборки", 260) || true;
    }
    if ((!best || best.score < -1_000) && skip && !skip.disabled) {
      state.lastChoiceAt = performance.now();
      return clickElement(skip, "Пропуск: сохраняю слоты для ударной сборки", 260) || true;
    }
    if (best) {
      state.lastChoiceAt = performance.now();
      rememberUpgrade(best.text, state.build);
      state.counters.choices += 1;
      return clickElement(best.button, `Выбираю: ${best.text.slice(0, 44)}`, 240) || true;
    }
    return true;
  }

  function handleChest() {
    const take = findButton(/^(Забрать|Take)$/i);
    if (take) {
      releaseMovement();
      if (clickElement(take, "Забираю сундук", 260)) state.counters.chests += 1;
      return true;
    }
    const textNodes = Array.from(document.querySelectorAll("div,span")).filter((element) =>
      isVisible(element) && !element.children.length &&
      /Коснись, чтобы открыть|Touch to open|Коснись.+пропустить|Tap to skip/i.test(normalizeText(element.textContent)),
    );
    if (textNodes.length) {
      releaseMovement();
      clickElement(textNodes[0], "Открываю сундук", 260);
      return true;
    }
    return false;
  }

  function handleGameOver() {
    const lobby = findButton(/^(В лобби|To lobby)$/i);
    if (!lobby) return false;
    releaseMovement();
    if (state.game) finalizeRun(state.game, (state.game.t || 0) >= 1_799 ? "30:00" : "death");
    state.endScreenHeld = true;
    setStatus(state.lastRun?.result === "30:00"
      ? "30:00 достигнуты — экран результата не закрываю"
      : "Забег окончен — в лобби не нажимаю");
    return true;
  }

  function pageBestTime() {
    const text = normalizeText(document.body.innerText);
    const match = text.match(/Время\s+(\d+):(\d+)|Time\s+(\d+):(\d+)/i);
    if (!match) return state.bestTime;
    const minutes = Number(match[1] || match[3]) || 0;
    const seconds = Number(match[2] || match[4]) || 0;
    return minutes * 60 + seconds;
  }

  function closeModal(dialog, nextPhase) {
    const close = visibleButtons(dialog).find((button) => /^(close|закрыть)$/i.test(buttonText(button)) || /close/i.test(button.getAttribute("aria-label") || ""));
    if (close && clickElement(close, "Закрываю окно", 300)) {
      state.lobbyPhase = nextPhase;
      state.modalOpenedAt = 0;
    }
  }

  function handlePermanentUpgrades() {
    if (!config.autoPermanentUpgrades) {
      state.lobbyPhase = "tarot";
      return false;
    }
    const dialog = Array.from(document.querySelectorAll('[role="dialog"]')).find((item) =>
      isVisible(item) && /Прокачка|Power-ups/i.test(normalizeText(item.getAttribute("aria-label") || item.innerText)),
    );
    if (dialog) {
      const buttons = Array.from(dialog.querySelectorAll("button"))
        .filter(isRendered)
        .filter((button) => /\d[\d ]*\s*AID/i.test(buttonText(button)));
      const dialogText = normalizeText(dialog.innerText);
      const balanceMatch = dialogText.match(/Баланс\s*(\d[\d ]*)\s*AID|Balance\s*(\d[\d ]*)\s*AID/i);
      const balance = balanceMatch ? Number((balanceMatch[1] || balanceMatch[2]).replace(/\s/g, "")) : 0;
      const amountButton = buttons.find((button) => /Дубликатор|Duplicator/i.test(normalizeText(button.parentElement?.innerText)));
      const amountPrice = amountButton ? parsePrice(buttonText(amountButton)) : Infinity;
      if (amountButton && amountButton.disabled && balance >= amountPrice * 0.6 && balance < amountPrice) {
        setStatus(`Коплю на Дубликатор: ${balance}/${amountPrice} AID`);
        if (Date.now() - state.modalOpenedAt > 500) closeModal(dialog, "tarot");
        return true;
      }
      const enabled = buttons.filter((button) => !button.disabled);
      const rows = enabled.map((button) => normalizeText(button.parentElement?.innerText || buttonText(button)));
      const choice = choosePermanentUpgrade(rows, { bestTime: state.bestTime, goal: "score", scoreFirst: true });
      if (choice && choice.score > 0 && clickElement(enabled[choice.index], `Прокачка: ${choice.id}`, 650)) {
        state.counters.purchases += 1;
        return true;
      }
      if (Date.now() - state.modalOpenedAt > 500) closeModal(dialog, "tarot");
      return true;
    }
    const open = findButton(/^Прокачка$|^Power-ups$/i);
    if (open && clickElement(open, "Проверяю прокачку", 450)) {
      state.modalOpenedAt = Date.now();
      return true;
    }
    state.lobbyPhase = "tarot";
    return false;
  }

  function handleTarot() {
    if (!config.autoTarot) {
      state.lobbyPhase = "start";
      return false;
    }
    const dialog = Array.from(document.querySelectorAll('[role="dialog"]')).find((item) =>
      isVisible(item) && /Неон-Таро|Neon Tarot/i.test(normalizeText(item.getAttribute("aria-label") || item.innerText)),
    );
    if (dialog) {
      const cards = visibleButtons(dialog).filter((button) => TAROT_PATTERNS.some((entry) => entry.pattern.test(buttonText(button))));
      const choice = chooseTarot(cards.map(buttonText), { scoreFirst: true });
      if (!state.tarotPicked && choice) {
        const chosen = cards[choice.index];
        state.tarotPicked = true;
        if (!/✓|Выбран|Selected/i.test(buttonText(chosen)) && clickElement(chosen, `Таро: ${choice.id}`, 420)) return true;
      }
      if (Date.now() - state.modalOpenedAt > 650) closeModal(dialog, "start");
      return true;
    }
    const open = findButton(/^Неон-Таро$|^Neon Tarot$/i);
    if (open && clickElement(open, "Выбираю Таро", 420)) {
      state.modalOpenedAt = Date.now();
      return true;
    }
    state.lobbyPhase = "start";
    return false;
  }

  function handleHyperMode() {
    if (!config.autoHyperMode) return false;
    const hyper = visibleButtons().find((button) => {
      const text = buttonText(button);
      return /^(Гипердрайв|Hyper)(?:\s|$)/i.test(text) && !/очков|points|@/i.test(text);
    });
    if (!hyper || hyper.getAttribute("aria-pressed") === "true" || /выбран|selected/i.test(buttonText(hyper))) return false;
    return clickElement(hyper, "Включаю гипер-режим для очков", 600);
  }

  function handleStartOrAd() {
    const play = visibleButtons().find((button) => /^(Играть|Play)(?:\s|$)/i.test(buttonText(button)));
    if (!play) return false;
    if (!shouldAutoStart(buttonText(play))) {
      releaseMovement();
      setStatus("Нужна реклама — нажмите её вручную; после неё продолжу");
      return true;
    }
    if (config.autoStartFreeRuns && clickElement(play, "Начинаю бесплатный забег", 800)) {
      state.counters.runs += 1;
      state.game = null;
      state.canvas = null;
      state.runTelemetry = null;
      state.lastPlan = null;
      state.targetLock = null;
      state.endScreenHeld = false;
      state.events = [];
      state.build = { weapons: new Set(["bolt"]), passives: new Set(), ranks: { bolt: 1 } };
    }
    return true;
  }

  function handleReviveAd() {
    const revive = visibleButtons().find((button) => /Возродиться|Revive/i.test(buttonText(button)));
    if (!revive) return false;
    releaseMovement();
    if (/реклама|advert|\bad\b/i.test(buttonText(revive))) {
      setStatus("Возрождение по рекламе — нажмите вручную");
      return true;
    }
    clickElement(revive, "Использую бесплатное возрождение", 600);
    return true;
  }

  function uiTick() {
    if (!state.enabled || !document.body) return;
    if (handleLevelUp()) return;
    if (handleChest()) return;
    if (handleReviveAd()) return;
    if (handleGameOver()) return;
    if (findGameCanvas()) return;
    releaseMovement();
    state.bestTime = Math.max(state.bestTime, pageBestTime());
    if (state.lobbyPhase === "upgrades" && handlePermanentUpgrades()) return;
    if (state.lobbyPhase === "tarot" && handleTarot()) return;
    handleHyperMode();
    handleStartOrAd();
  }

  function topEntries(object, limit = 4) {
    return Object.entries(object || {})
      .sort((a, b) => (Number(b[1]) || 0) - (Number(a[1]) || 0))
      .slice(0, limit);
  }

  function renderLastRun(report, expanded = false) {
    if (!report) return "Прошлый забег: данных пока нет";
    const result = report.result === "30:00" ? "30:00 ✓" : "поражение";
    const summary = `Прошлый: ${result} · ${formatTime(report.duration)} · ${formatNumber(report.score)} очк. · ${formatNumber(report.kills)} убийств · ${Number(report.kpm || 0).toFixed(1)} KPM`;
    if (!expanded) return summary;
    const date = report.endedAt ? new Date(report.endedAt).toLocaleString("ru-RU") : "—";
    const weapons = (report.weapons || [])
      .map((weapon) => `${weapon.id}${weapon.evolved ? "★" : ""} L${weapon.rank}${weapon.limitBreak ? ` LB${weapon.limitBreak}` : ""}`)
      .join(", ") || "—";
    const passives = (report.passives || [])
      .map((passive) => `${passive.id} L${passive.rank}`)
      .join(", ") || "—";
    const targets = topEntries(report.targets, 5)
      .map(([kind, seconds]) => `${kind} ${formatTime(seconds)}`)
      .join(" · ") || "—";
    const pickups = topEntries(report.pickups, 5)
      .map(([kind, count]) => `${kind} ×${formatNumber(count)}`)
      .join(" · ") || "—";
    return [
      summary,
      `${date} · ${formatNumber(report.scorePerMin)} очк/мин · пик ${Number(report.peakKpm15 || 0).toFixed(1)} KPM`,
      `уровень ${formatNumber(report.level)} · эволюций ${formatNumber(report.evolutions)} · боссы ${formatNumber(report.bosses)} · Коллекторы ${formatNumber(report.collectors)}`,
      `проклятие ${Number(report.maxCurse || 0).toFixed(2)} · множитель ×${Number(report.maxScoreMultiplier || 1).toFixed(2)} · максимум врагов ${formatNumber(report.maxEnemies)}`,
      `минимум HP ${Number(report.minHpPercent || 0).toFixed(0)}% · урон ${formatNumber(report.damageTaken)} · лечение ${formatNumber(report.healing)}`,
      `опасных эпизодов ${formatNumber(report.dangerEpisodes)} · чистых уклонений ${formatNumber(report.dodges)}`,
      `баффы: Hype ${formatTime(report.buffSeconds?.hype)} · вакуум ${formatTime(report.buffSeconds?.vacuum)} · овертайм ${formatTime(report.buffSeconds?.overtime)}`,
      `подборы: ${pickups}`,
      `фокус: ${targets}`,
      `оружие: ${weapons}`,
      `пассивки: ${passives}`,
    ].join("\n");
  }

  function mountPanel() {
    if (!config.showHud || document.getElementById("aid-autopilot-hud")) return;
    panel = document.createElement("div");
    panel.id = "aid-autopilot-hud";
    Object.assign(panel.style, {
      position: "fixed", right: "10px", top: "10px", zIndex: "2147483647",
      width: "min(390px, calc(100vw - 20px))", maxHeight: "min(72vh, 620px)",
      boxSizing: "border-box", overflow: "auto", padding: "9px 10px",
      borderRadius: "12px", background: "rgba(8,5,17,.91)",
      border: "1px solid rgba(87,224,255,.55)", color: "#f4f1ff",
      boxShadow: "0 8px 28px rgba(0,0,0,.4)", font: "11px/1.35 system-ui,sans-serif",
    });
    panel.innerHTML = `
      <div style="display:flex;gap:8px;align-items:center">
        <strong style="flex:1">AID Autopilot 3.6 · AURA SEA</strong>
        <button data-collapse type="button" title="Свернуть панель" aria-label="Свернуть панель" style="border:1px solid rgba(255,255,255,.18);border-radius:8px;padding:5px 8px;background:rgba(255,255,255,.08);color:#f4f1ff;font-weight:800">▴</button>
        <button data-toggle style="border:0;border-radius:8px;padding:5px 9px;background:#65e0a3;font-weight:800">ВКЛ</button>
      </div>
      <div data-hud-body>
        <div data-status style="margin-top:5px;color:#ffd36b">Запуск…</div>
        <div data-detail style="margin-top:4px;color:#c8c1da;white-space:pre-line"></div>
        <div data-events style="margin-top:5px;padding-top:5px;border-top:1px solid rgba(255,255,255,.09);color:#83e6ff;white-space:pre-line"></div>
        <button data-history-toggle style="margin-top:6px;border:1px solid rgba(166,142,255,.45);border-radius:7px;padding:4px 7px;background:rgba(102,73,170,.28);color:#ded4ff;font:inherit">Прошлый забег ▾</button>
        <div data-history style="margin-top:4px;color:#9e95b8;white-space:pre-line"></div>
        <div style="margin-top:5px;color:#7f769b;font-size:10px">F8 — стоп/старт · результат не закрывается · реклама вручную</div>
      </div>`;
    document.body.appendChild(panel);
    statusNode = panel.querySelector("[data-status]");
    detailNode = panel.querySelector("[data-detail]");
    eventsNode = panel.querySelector("[data-events]");
    historyNode = panel.querySelector("[data-history]");
    historyButton = panel.querySelector("[data-history-toggle]");
    hudBody = panel.querySelector("[data-hud-body]");
    collapseButton = panel.querySelector("[data-collapse]");
    toggleButton = panel.querySelector("[data-toggle]");
    toggleButton.addEventListener("click", toggle);
    collapseButton.addEventListener("click", () => {
      state.hudCollapsed = !state.hudCollapsed;
      applyHudCollapsed();
    });
    historyButton.addEventListener("click", () => {
      state.historyExpanded = !state.historyExpanded;
      historyButton.textContent = state.historyExpanded ? "Прошлый забег ▴" : "Прошлый забег ▾";
      historyNode.textContent = renderLastRun(state.lastRun, state.historyExpanded);
    });
    historyNode.textContent = renderLastRun(state.lastRun, false);
    applyHudCollapsed();
  }

  function applyHudCollapsed() {
    if (!panel || !hudBody || !collapseButton) return;
    hudBody.hidden = state.hudCollapsed;
    collapseButton.textContent = state.hudCollapsed ? "▾" : "▴";
    collapseButton.title = state.hudCollapsed ? "Развернуть панель" : "Свернуть панель";
    collapseButton.setAttribute("aria-label", collapseButton.title);
    collapseButton.setAttribute("aria-expanded", String(!state.hudCollapsed));
    panel.style.width = state.hudCollapsed
      ? "min(330px, calc(100vw - 20px))"
      : "min(390px, calc(100vw - 20px))";
    panel.style.maxHeight = state.hudCollapsed ? "none" : "min(72vh, 620px)";
    panel.style.overflow = state.hudCollapsed ? "hidden" : "auto";
    try {
      localStorage.setItem(HUD_COLLAPSED_STORAGE_KEY, state.hudCollapsed ? "1" : "0");
    } catch (_error) {
      // The panel still collapses for the current page when storage is unavailable.
    }
  }

  function updateHud() {
    if (!detailNode || Date.now() - state.lastHudAt < config.hudIntervalMs) return;
    state.lastHudAt = Date.now();
    const plan = state.lastPlan;
    const game = state.game;
    const telemetry = state.runTelemetry;
    if (game && plan) {
      const time = Number(game.t) || 0;
      const minutes = Math.max(1 / 60, time / 60);
      const hp = `${Math.round(game.hp)}/${Math.round(game.maxHp)}`;
      const phase = plan.earlySafety > 0.18
        ? `БЕЗОПАСНЫЙ РАЗГОН ${formatTime(time)}/1:15`
        : time >= 900
        ? `ОВЕРТАЙМ ${formatTime(time - 900)}/15:00`
        : `РАЗГОН ${formatTime(time)}/15:00`;
      const scoreMultiplier = Number(game.scoreMul) || (1 + 0.1 * ((Number(game.curse) || 0) + (Number(game.curseDyn) || 0)));
      const buildState = buildComplete(game) ? "ПОЛНЫЙ" : "прокачка";
      detailNode.textContent = [
        `${phase} · HP ${hp} · билд ${buildState}`,
        `счёт ${formatNumber(game.score)} · ${formatNumber(game.score / minutes)} очк/мин · убийства ${formatNumber(game.kills)} · ${(game.kills / minutes).toFixed(1)} KPM`,
        `уровень ${formatNumber(game.level)} · эволюции ${formatNumber(game.evoCount)} · проклятие ${((Number(game.curse) || 0) + (Number(game.curseDyn) || 0)).toFixed(2)} · ×${scoreMultiplier.toFixed(2)}`,
        `врагов ${plan.enemyCount} (макс. ${formatNumber(telemetry?.maxEnemies)}) · боссы ${formatNumber(game.bossKills)} · Коллекторы ${formatNumber(game.collectorKills)}`,
        `цель ${plan.target?.kind || "kill-pack"} · огонь ${Math.round(plan.killPressure)} · риск −${Math.round(plan.predictedDamage)} HP · ${plan.planningMs.toFixed(1)} мс`,
        `Hype ${formatTime(game.hypeT)} · вакуум ${formatTime(game.allPullT)} · урон получен ${formatNumber(telemetry?.damageTaken)} · уклонения ${formatNumber(telemetry?.dodges)}`,
        `выборы ${state.counters.choices} · сундуки ${state.counters.chests} · покупки ${state.counters.purchases}`,
      ].join("\n");
    } else if (state.lastRun) {
      detailNode.textContent = `Ожидание следующего забега\n${renderLastRun(state.lastRun, false)}`;
    } else {
      detailNode.textContent = `рекорд ${formatTime(state.bestTime)} · выборы ${state.counters.choices} · покупки ${state.counters.purchases}`;
    }
    if (eventsNode) {
      const recent = state.events.slice(-4);
      eventsNode.textContent = recent.length
        ? `Действия:\n${recent.map((event) => `${formatTime(event.time)}  ${event.message}`).join("\n")}`
        : "Действия: ожидание";
    }
    if (historyNode) historyNode.textContent = renderLastRun(state.lastRun, state.historyExpanded);
    if (historyButton) historyButton.textContent = state.historyExpanded ? "Прошлый забег ▴" : "Прошлый забег ▾";
  }

  function toggle() {
    state.enabled = !state.enabled;
    if (!state.enabled) releaseMovement();
    if (toggleButton) {
      toggleButton.textContent = state.enabled ? "ВКЛ" : "ВЫКЛ";
      toggleButton.style.background = state.enabled ? "#65e0a3" : "#ff7188";
    }
    setStatus(state.enabled ? "Активен" : "Остановлен");
  }

  window.addEventListener("keydown", (event) => {
    if (event.key === "F8") {
      event.preventDefault();
      toggle();
    }
  });

  function install() {
    if (!document.body) return window.addEventListener("DOMContentLoaded", install, { once: true });
    mountPanel();
    setInterval(movementTick, config.movementIntervalMs);
    setInterval(uiTick, config.uiIntervalMs);
    setInterval(updateHud, config.hudIntervalMs);
    setStatus("Активен — ищу игру");
  }

  window.AID_AUTOPILOT = {
    version: "4.0.1",
    config,
    state,
    start() { if (!state.enabled) toggle(); },
    stop() { if (state.enabled) toggle(); },
    status() {
      return {
        enabled: state.enabled,
        status: state.status,
        bestTime: state.bestTime,
        directJoy: state.joyOwned,
        target: state.lastPlan?.target?.kind || "none",
        planningMs: state.lastPlan?.planningMs || 0,
        damageMultiplier: config.damageMultiplier,
        naturalDamage: Number.isFinite(state.boostTracker.damage.naturalDamage)
          ? state.boostTracker.damage.naturalDamage
          : null,
        appliedDamage: state.game?.stats?.dmg ?? null,
        activeEnemies: state.boostTracker.activeEnemies,
        forcedBosses: state.boostTracker.forcedBosses,
        run: state.runTelemetry,
        lastRun: state.lastRun,
        counters: { ...state.counters },
      };
    },
    lastRun() { return state.lastRun; },
    _debug: core,
  };
  install();
})();
