/* Parrylight — shared constants and helpers */
(function (global) {
  'use strict';

  var TAU = Math.PI * 2;

  var CFG = {
    FIXED_DT: 1 / 120,          // physics step, keeps behaviour identical at any refresh rate
    MAX_FRAME_DT: 0.1,          // clamp long frames (tab switches)
    MAX_STEPS: 12,

    ARENA_RATIO: 0.42,          // arena radius as a fraction of the smaller viewport side
    ARENA_MIN: 132,
    ARENA_MAX: 520,

    CORE_RATIO: 0.175,          // core radius as a fraction of arena radius
    SHIELD_RATIO: 0.56,         // shield orbit radius as a fraction of arena radius
    SHIELD_ARC: 0.98,           // radians of coverage (~56 degrees)
    SHIELD_THICK: 0.072,        // thickness as a fraction of arena radius
    SHIELD_SPEED: 8.2,          // max shield rotation, radians per second
    SHIELD_SEGMENTS: 5,

    START_HEARTS: 3,
    MAX_HEARTS: 4,
    INVULN: 1.25,

    SURGE_PER_DEFLECT: 0.09,
    SURGE_PER_KILL: 0.06,
    SURGE_SCORE: 15,

    ENEMY_MIN_RATIO: 1.02,      // enemy orbit band, as a fraction of arena radius
    ENEMY_MAX_RATIO: 1.16,

    SHOT_LIFE: 6,
    FRIENDLY_SPEED_MULT: 1.55,
    CHAIN_WINDOW: 4.0,          // seconds before the score chain decays
    WAVE_BREAK: 2.1
  };

  var COLORS = {
    bg0: '#04060d',
    bg1: '#0a1226',
    ring: 'rgba(96, 148, 200, 0.16)',
    ringSoft: 'rgba(96, 148, 200, 0.07)',
    core: '#8ff4ff',
    coreDeep: '#2b7bd6',
    shield: '#63e2ff',
    shieldAlt: '#a68bff',
    hostile: '#ff5d7a',
    hostileCore: '#ffd2a1',
    friendly: '#8ef7ff',
    text: '#dff6ff',
    dim: 'rgba(190, 224, 255, 0.55)',
    surge: '#b9fbff'
  };

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function randInt(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); }
  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

  function angDiff(a, b) {
    var d = (a - b) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return d;
  }

  function approachAngle(cur, target, maxStep) {
    var d = angDiff(target, cur);
    return cur + clamp(d, -maxStep, maxStep);
  }

  function dist(ax, ay, bx, by) {
    var dx = ax - bx, dy = ay - by;
    return Math.sqrt(dx * dx + dy * dy);
  }

  var Storage = {
    get: function (key, fallback) {
      try {
        var v = global.localStorage.getItem(key);
        return v === null ? fallback : v;
      } catch (e) { return fallback; }
    },
    set: function (key, value) {
      try { global.localStorage.setItem(key, String(value)); } catch (e) { /* private mode */ }
    }
  };

  var Util = {
    TAU: TAU,
    CFG: CFG,
    COLORS: COLORS,
    clamp: clamp,
    lerp: lerp,
    rand: rand,
    randInt: randInt,
    pick: pick,
    angDiff: angDiff,
    approachAngle: approachAngle,
    dist: dist,
    Storage: Storage,
    params: new URLSearchParams(global.location.search)
  };

  global.PL = global.PL || {};
  global.PL.Util = Util;
})(window);
