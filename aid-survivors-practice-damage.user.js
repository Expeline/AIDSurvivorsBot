// ==UserScript==
// @name         AID Survivors Practice Damage
// @namespace    local.codex.aid-survivors.practice
// @version      1.0.0
// @description  Practice-only extreme damage. Hard-blocks /api/game/finish so altered runs cannot enter rewards or leaderboards.
// @match        https://aidcrypto.blog/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function createAidPracticeDamage() {
  "use strict";

  const VERSION = "1.0.0";
  const DEFAULT_MULTIPLIER = 1_000;
  const MINIMUM_DAMAGE = 10_000;
  const FINISH_PATH = /\/api\/game\/finish(?:[/?#]|$)/i;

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
    return {
      reward: 0,
      dailyWin: 0,
      capped: true,
      ach: [],
      best: 0,
      practice: true,
    };
  }

  function amplifiedDamage(naturalDamage, multiplier = DEFAULT_MULTIPLIER) {
    const base = Math.max(0.01, Number(naturalDamage) || 1);
    const factor = Math.max(1, Number(multiplier) || DEFAULT_MULTIPLIER);
    return Math.max(MINIMUM_DAMAGE, base * factor);
  }

  function applyDamage(game, tracker, multiplier = DEFAULT_MULTIPLIER) {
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

  const core = {
    requestUrl,
    isFinishRequest,
    practiceReward,
    amplifiedDamage,
    applyDamage,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = core;
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.AID_PRACTICE_DAMAGE) return;

  const state = {
    enabled: true,
    multiplier: DEFAULT_MULTIPLIER,
    finishBlocks: 0,
    damageWrites: 0,
    game: null,
    tracker: { game: null, naturalDamage: NaN, lastApplied: NaN },
    panel: null,
    status: null,
  };

  // Mandatory practice isolation: damage can be toggled, finish submission
  // cannot. This is intentionally installed before the application bundle.
  const nativeFetch = window.fetch.bind(window);
  window.fetch = function practiceDamageFetch(input, init) {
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
      navigator.sendBeacon = function practiceDamageBeacon(url, data) {
        if (!isFinishRequest(url)) return nativeBeacon(url, data);
        state.finishBlocks += 1;
        updatePanel("FINISH BEACON BLOCKED");
        return true;
      };
    } catch (_error) {
      // The current client uses fetch; keep the mandatory fetch block active.
    }
  }

  function findGameCanvas() {
    const canvases = Array.from(document.querySelectorAll("canvas"));
    return canvases
      .filter((canvas) => canvas.width >= 300 && canvas.height >= 300)
      .sort((a, b) => b.width * b.height - a.width * a.height)[0] || null;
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
    const natural = Number.isFinite(state.tracker.naturalDamage)
      ? state.tracker.naturalDamage.toFixed(2)
      : "—";
    const applied = game && game.stats && Number.isFinite(Number(game.stats.dmg))
      ? Math.round(Number(game.stats.dmg)).toLocaleString("ru-RU")
      : "—";
    state.status.innerHTML = [
      `<div style="color:#ffcb57;font-weight:900">PRACTICE · NO REWARDS</div>`,
      `<div>DAMAGE: <b style="color:${state.enabled ? "#65e0a3" : "#ff7188"}">${state.enabled ? `×${state.multiplier}` : "OFF"}</b></div>`,
      `<div>Естественный: ${natural}</div>`,
      `<div>Применённый: ${applied}</div>`,
      `<div>FINISH API: <b style="color:#65e0a3">BLOCKED</b></div>`,
      message ? `<div style="margin-top:4px;color:#ff9fb1">${message}</div>` : "",
    ].join("");
  }

  function mountPanel() {
    if (!document.body || state.panel) return;
    const panel = document.createElement("div");
    panel.style.cssText = [
      "position:fixed", "left:230px", "bottom:10px", "z-index:2147483647",
      "width:205px", "padding:10px", "border-radius:12px",
      "background:rgba(12,8,24,.94)", "border:1px solid rgba(255,203,87,.65)",
      "box-shadow:0 8px 28px rgba(0,0,0,.45)", "color:#f4eeff",
      "font:12px/1.45 system-ui,sans-serif", "user-select:none",
    ].join(";");
    const title = document.createElement("div");
    title.textContent = `AID Practice Damage ${VERSION}`;
    title.style.cssText = "font-weight:800;margin-bottom:6px";
    const status = document.createElement("div");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Переключить урон · F10";
    button.style.cssText = "margin-top:8px;width:100%;padding:7px;border:0;border-radius:8px;background:#ffcb57;color:#190d25;font-weight:800;cursor:pointer";
    button.addEventListener("click", () => {
      state.enabled = !state.enabled;
      if (!state.enabled && state.game && state.game.stats && Number.isFinite(state.tracker.naturalDamage)) {
        state.game.stats.dmg = state.tracker.naturalDamage;
        state.tracker.lastApplied = NaN;
      }
      updatePanel();
    });
    panel.append(title, status, button);
    document.body.appendChild(panel);
    state.panel = panel;
    state.status = status;
    updatePanel();
  }

  function tick() {
    mountPanel();
    const game = findReactGameState(findGameCanvas());
    if (game) state.game = game;
    if (state.enabled && applyDamage(state.game, state.tracker, state.multiplier)) {
      state.damageWrites += 1;
    }
    updatePanel();
  }

  function toggleDamage() {
    state.enabled = !state.enabled;
    if (!state.enabled && state.game && state.game.stats && Number.isFinite(state.tracker.naturalDamage)) {
      state.game.stats.dmg = state.tracker.naturalDamage;
      state.tracker.lastApplied = NaN;
    }
    updatePanel();
  }

  window.addEventListener("keydown", (event) => {
    if (event.key !== "F10") return;
    event.preventDefault();
    toggleDamage();
  });

  window.AID_PRACTICE_DAMAGE = {
    version: VERSION,
    state,
    enable() { state.enabled = true; updatePanel(); },
    disable() { if (state.enabled) toggleDamage(); },
    setMultiplier(value) {
      state.multiplier = Math.max(1, Math.round(Number(value) || DEFAULT_MULTIPLIER));
      updatePanel();
    },
    status() {
      return {
        enabled: state.enabled,
        multiplier: state.multiplier,
        finishBlocked: true,
        finishBlocks: state.finishBlocks,
        gameFound: Boolean(state.game),
        naturalDamage: Number.isFinite(state.tracker.naturalDamage) ? state.tracker.naturalDamage : null,
        appliedDamage: state.game && state.game.stats ? state.game.stats.dmg : null,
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
