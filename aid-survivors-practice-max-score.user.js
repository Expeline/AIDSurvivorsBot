// ==UserScript==
// @name         AID Survivors Practice Max Score Lab
// @namespace    local.codex.aid-survivors.practice
// @version      1.0.0
// @description  Practice-only chaos mode: more enemies, drops, upgrades, damage and score multiplier. Finish submission is hard-blocked.
// @match        https://aidcrypto.blog/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function createAidPracticeMaxScore() {
  "use strict";

  const VERSION = "1.0.0";
  const FINISH_PATH = /\/api\/game\/finish(?:[/?#]|$)/i;
  const SETTINGS = Object.freeze({
    curseTarget: 100,
    damageMultiplier: 1_000,
    minimumDamage: 10_000,
    dropLuck: 8,
    luckRank: 10,
    xpMultiplier: 50,
    magnet: 5_000,
    areaMultiplier: 8,
    cooldownMultiplier: 0.05,
    extraProjectiles: 20,
    bossEverySeconds: 10,
    maxBoostedEnemies: 650,
  });

  function requestUrl(input) {
    if (typeof input === "string") return input;
    if (input && typeof input.url === "string") return input.url;
    return "";
  }

  function isFinishRequest(input) {
    try {
      const parsed = new URL(requestUrl(input), "https://aidcrypto.blog/");
      return parsed.origin === "https://aidcrypto.blog" && FINISH_PATH.test(parsed.pathname);
    } catch (_error) {
      return FINISH_PATH.test(requestUrl(input));
    }
  }

  function practiceReward() {
    return { reward: 0, dailyWin: 0, capped: true, ach: [], best: 0, practice: true };
  }

  function activeEnemyCount(game) {
    return (game && Array.isArray(game.enemies))
      ? game.enemies.reduce((count, enemy) => count + (enemy && enemy.on ? 1 : 0), 0)
      : 0;
  }

  function amplifiedDamage(naturalDamage, settings = SETTINGS) {
    const base = Math.max(0.01, Number(naturalDamage) || 1);
    return Math.max(settings.minimumDamage, base * settings.damageMultiplier);
  }

  function applyMaxScoreBoosts(game, tracker, settings = SETTINGS) {
    if (!game || game.done || !game.stats) return false;
    const currentDamage = Number(game.stats.dmg);
    if (!Number.isFinite(currentDamage)) return false;

    const gameChanged = tracker.game !== game;
    if (gameChanged) {
      tracker.game = game;
      tracker.originalCurseDyn = Number(game.curseDyn) || 0;
      tracker.nextBossAt = (Number(game.t) || 0) + settings.bossEverySeconds;
    }
    if (
      gameChanged || !Number.isFinite(tracker.lastDamageApplied)
      || Math.abs(currentDamage - tracker.lastDamageApplied)
        > Math.max(0.0001, Math.abs(tracker.lastDamageApplied) * 1e-8)
    ) tracker.naturalDamage = currentDamage;

    const maxHp = Math.max(1, Number(game.maxHp) || 100);
    game.hp = maxHp;
    game.inv = Math.max(2, Number(game.inv) || 0);
    game.dying = 0;
    game.stats.dmg = amplifiedDamage(tracker.naturalDamage, settings);
    tracker.lastDamageApplied = game.stats.dmg;

    game.stats.magnet = Math.max(settings.magnet, Number(game.stats.magnet) || 0);
    game.dropLuck = Math.max(settings.dropLuck, Number(game.dropLuck) || 0);
    game.luckRank = Math.max(settings.luckRank, Number(game.luckRank) || 0);
    game.xpMul = Math.max(settings.xpMultiplier, Number(game.xpMul) || 0);
    game.areaMul = Math.max(settings.areaMultiplier, Number(game.areaMul) || 0);
    game.cdMul = Math.min(settings.cooldownMultiplier, Number(game.cdMul) || 1);
    game.amt = Math.max(settings.extraProjectiles, Number(game.amt) || 0);
    game.hypeT = Math.max(10, Number(game.hypeT) || 0);
    game.allPullT = Math.max(4, Number(game.allPullT) || 0);

    const permanentCurse = Number(game.curse) || 0;
    game.curseDyn = Math.max(Number(game.curseDyn) || 0, settings.curseTarget - permanentCurse);

    const enemyCount = activeEnemyCount(game);
    tracker.activeEnemies = enemyCount;
    if (enemyCount < settings.maxBoostedEnemies) {
      game.spawnT = 0;
      game.eliteT = 0;
    }

    // These timers still respect the game's object-pool limits. Setting them
    // ready does not allocate unbounded objects, but keeps every useful map
    // source replenished as soon as a slot is available.
    game.fieldT = 0;
    game.signT = 0;
    game.cacheT = 0;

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
    SETTINGS,
    requestUrl,
    isFinishRequest,
    practiceReward,
    activeEnemyCount,
    amplifiedDamage,
    applyMaxScoreBoosts,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = core;
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.AID_PRACTICE_MAX_SCORE) return;

  const state = {
    enabled: true,
    finishBlocks: 0,
    writes: 0,
    game: null,
    tracker: {
      game: null,
      naturalDamage: NaN,
      lastDamageApplied: NaN,
      originalCurseDyn: 0,
      nextBossAt: NaN,
      forcedBosses: 0,
      activeEnemies: 0,
    },
    panel: null,
    status: null,
  };

  const nativeFetch = window.fetch.bind(window);
  window.fetch = function maxScorePracticeFetch(input, init) {
    if (!isFinishRequest(input)) return nativeFetch(input, init);
    state.finishBlocks += 1;
    updatePanel("FINISH BLOCKED — результат не отправлен");
    return Promise.resolve(new Response(JSON.stringify(practiceReward()), {
      status: 200,
      statusText: "Practice mode",
      headers: { "content-type": "application/json" },
    }));
  };

  if (typeof navigator.sendBeacon === "function") {
    const nativeBeacon = navigator.sendBeacon.bind(navigator);
    try {
      navigator.sendBeacon = function maxScorePracticeBeacon(url, data) {
        if (!isFinishRequest(url)) return nativeBeacon(url, data);
        state.finishBlocks += 1;
        updatePanel("FINISH BEACON BLOCKED");
        return true;
      };
    } catch (_error) {
      // Current AID client uses fetch. Do not stop the mandatory fetch block.
    }
  }

  function findGameCanvas() {
    return Array.from(document.querySelectorAll("canvas"))
      .filter((canvas) => canvas.width >= 300 && canvas.height >= 300)
      .sort((a, b) => b.width * b.height - a.width * a.height)[0] || null;
  }

  function findGameState(canvas) {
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
          current && current.joy && Array.isArray(current.enemies)
          && Array.isArray(current.gems) && Number.isFinite(current.px)
          && Number.isFinite(current.py)
        ) return current;
        hook = hook.next;
      }
      fiber = fiber.return;
    }
    return null;
  }

  function updatePanel(message) {
    if (!state.status) return;
    const game = state.game;
    const damage = game && game.stats ? Math.round(Number(game.stats.dmg) || 0).toLocaleString("ru-RU") : "—";
    const multiplier = game ? Number(game.scoreMul) || 1 : 1;
    const curse = game ? (Number(game.curse) || 0) + (Number(game.curseDyn) || 0) : 0;
    state.status.innerHTML = [
      `<div style="color:#ffcb57;font-weight:900">MAX SCORE LAB · NO REWARDS</div>`,
      `<div>BOOSTS: <b style="color:${state.enabled ? "#65e0a3" : "#ff7188"}">${state.enabled ? "ON" : "OFF"}</b></div>`,
      `<div>Урон: ${damage} · Область ×${SETTINGS.areaMultiplier}</div>`,
      `<div>Curse: ${curse.toFixed(1)} · Score ×${multiplier.toFixed(1)}</div>`,
      `<div>Врагов: ${state.tracker.activeEnemies} · Боссов+: ${state.tracker.forcedBosses}</div>`,
      `<div>Drop luck ×${SETTINGS.dropLuck} · XP ×${SETTINGS.xpMultiplier}</div>`,
      `<div>FINISH API: <b style="color:#65e0a3">BLOCKED</b></div>`,
      message ? `<div style="margin-top:4px;color:#ff9fb1">${message}</div>` : "",
    ].join("");
  }

  function mountPanel() {
    if (!document.body || state.panel) return;
    const panel = document.createElement("div");
    panel.style.cssText = [
      "position:fixed", "right:10px", "bottom:10px", "z-index:2147483647",
      "width:235px", "padding:10px", "border-radius:12px",
      "background:rgba(12,8,24,.95)", "border:1px solid rgba(255,203,87,.7)",
      "box-shadow:0 8px 28px rgba(0,0,0,.5)", "color:#f4eeff",
      "font:12px/1.45 system-ui,sans-serif", "user-select:none",
    ].join(";");
    const title = document.createElement("div");
    title.textContent = `AID Practice Max Score ${VERSION}`;
    title.style.cssText = "font-weight:800;margin-bottom:6px";
    const status = document.createElement("div");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Переключить бусты · F11";
    button.style.cssText = "margin-top:8px;width:100%;padding:7px;border:0;border-radius:8px;background:#ffcb57;color:#190d25;font-weight:800;cursor:pointer";
    button.addEventListener("click", toggleBoosts);
    panel.append(title, status, button);
    document.body.appendChild(panel);
    state.panel = panel;
    state.status = status;
    updatePanel();
  }

  function toggleBoosts() {
    state.enabled = !state.enabled;
    updatePanel();
  }

  function tick() {
    mountPanel();
    const found = findGameState(findGameCanvas());
    if (found) state.game = found;
    if (state.enabled && applyMaxScoreBoosts(state.game, state.tracker, SETTINGS)) state.writes += 1;
    updatePanel();
  }

  window.addEventListener("keydown", (event) => {
    if (event.key !== "F11") return;
    event.preventDefault();
    toggleBoosts();
  });

  window.AID_PRACTICE_MAX_SCORE = {
    version: VERSION,
    settings: SETTINGS,
    state,
    enable() { state.enabled = true; updatePanel(); },
    disable() { state.enabled = false; updatePanel(); },
    status() {
      return {
        enabled: state.enabled,
        finishBlocked: true,
        finishBlocks: state.finishBlocks,
        gameFound: Boolean(state.game),
        activeEnemies: state.tracker.activeEnemies,
        forcedBosses: state.tracker.forcedBosses,
        score: state.game ? state.game.score : null,
        kills: state.game ? state.game.kills : null,
      };
    },
    _debug: core,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountPanel, { once: true });
  } else {
    mountPanel();
  }
  setInterval(tick, 50);
})();
