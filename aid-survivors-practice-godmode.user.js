// ==UserScript==
// @name         AID Survivors Invulnerability
// @namespace    local.codex.aid-survivors
// @version      1.1.0
// @description  Keeps the player invulnerable.
// @match        https://aidcrypto.blog/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function enableInvulnerability() {
  "use strict";

  if (window.AID_INVULNERABILITY) return;
  window.AID_INVULNERABILITY = true;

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
        ) {
          return current;
        }

        hook = hook.next;
      }

      fiber = fiber.return;
    }

    return null;
  }

  function applyInvulnerability(game) {
    if (!game || game.done) return;

    game.hp = Math.max(1, Number(game.maxHp) || 100);
    game.inv = Math.max(2, Number(game.inv) || 0);
    game.dying = 0;
  }

  let game = null;

  setInterval(() => {
    game = findGameState(findGameCanvas()) || game;
    applyInvulnerability(game);
  }, 50);
})();
