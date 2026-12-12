/* Parrylight — boot, input, loop, UI glue, self-test and trailer capture */
(function (global) {
  'use strict';

  var PL = global.PL;
  var U = PL.Util;
  var CFG = U.CFG;
  var Game = PL.Game;
  var Render = PL.Render;
  var Audio = PL.Audio;

  var TEST = U.params.get('test') === '1';
  var RECORD = U.params.get('record') === '1';
  var WARM = parseFloat(U.params.get('warm') || '0');

  var canvas = document.getElementById('game');
  var surgeBtn = document.getElementById('surgeBtn');
  var muteBtn = document.getElementById('muteBtn');
  var pauseBtn = document.getElementById('pauseBtn');
  var muteIcon = document.getElementById('muteIcon');
  var testOut = document.getElementById('testout');

  var loop = { last: 0, acc: 0, raf: 0 };
  var keys = {};
  var dragging = false;
  var audioUnlocked = false;

  /* ---------- sizing ---------- */
  function resize() {
    var w = RECORD ? RECORD_W : global.innerWidth;
    var h = RECORD ? RECORD_H : global.innerHeight;
    var dpr = RECORD ? 1 : Math.min(global.devicePixelRatio || 1, 2);
    Render.resize(w, h, dpr);
    Game.setView(w, h);
  }

  var RECORD_W = 1920, RECORD_H = 1080;

  /* ---------- input ---------- */
  function aimAt(clientX, clientY) {
    var rect = canvas.getBoundingClientRect();
    var x = clientX - rect.left;
    var y = clientY - rect.top;
    var v = Game.view;
    if (U.dist(x, y, v.cx, v.cy) < v.coreR * 0.6) return;
    Game.shield.target = Math.atan2(y - v.cy, x - v.cx);
  }

  function unlockAudio() {
    if (audioUnlocked) return;
    audioUnlocked = true;
    Audio.init();
    Audio.resume();
  }

  function primaryAction() {
    unlockAudio();
    if (Game.mode === 'over') {
      Game.reset();
      Audio.ui();
    } else if (Game.mode === 'paused') {
      Game.mode = 'playing';
      Audio.ui();
    }
  }

  canvas.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'mouse' || dragging) aimAt(e.clientX, e.clientY);
  }, { passive: true });

  canvas.addEventListener('pointerdown', function (e) {
    dragging = true;
    aimAt(e.clientX, e.clientY);
    primaryAction();
    if (canvas.setPointerCapture) {
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    }
    e.preventDefault();
  });

  canvas.addEventListener('pointerup', function (e) {
    dragging = false;
    if (canvas.releasePointerCapture) {
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    }
  });

  canvas.addEventListener('pointercancel', function () { dragging = false; });
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  global.addEventListener('keydown', function (e) {
    var k = e.key;
    keys[k] = true;
    if (k === ' ' || k === 'Spacebar') {
      unlockAudio();
      if (Game.mode === 'over') { Game.reset(); Audio.ui(); }
      else if (Game.mode === 'paused') { Game.mode = 'playing'; Audio.ui(); }
      else Game.triggerSurge();
      e.preventDefault();
    } else if (k === 'p' || k === 'P') {
      togglePause();
    } else if (k === 'm' || k === 'M') {
      toggleMute();
    } else if (k === 'r' || k === 'R') {
      Game.reset();
    } else if (k === 'Enter') {
      if (Game.mode === 'over') Game.reset();
    }
  });

  global.addEventListener('keyup', function (e) { keys[e.key] = false; });

  function keyboardAim(dt) {
    var dir = 0;
    if (keys['ArrowLeft'] || keys['a'] || keys['A']) dir -= 1;
    if (keys['ArrowRight'] || keys['d'] || keys['D']) dir += 1;
    if (dir !== 0) Game.shield.target += dir * 3.4 * dt;
  }

  /* ---------- UI ---------- */
  function toggleMute() {
    unlockAudio();
    var muted = Audio.toggleMute();
    syncMute(muted);
  }

  function syncMute(muted) {
    muteIcon.innerHTML = muted ? '&#9587;' : '&#9834;';
    muteBtn.classList.toggle('muted', muted);
  }

  function togglePause() {
    if (Game.mode === 'playing') Game.mode = 'paused';
    else if (Game.mode === 'paused') Game.mode = 'playing';
  }

  muteBtn.addEventListener('click', function (e) { e.preventDefault(); toggleMute(); });
  pauseBtn.addEventListener('click', function (e) { e.preventDefault(); unlockAudio(); togglePause(); });
  surgeBtn.addEventListener('click', function (e) {
    e.preventDefault();
    unlockAudio();
    if (Game.mode === 'over') { Game.reset(); return; }
    Game.triggerSurge();
  });

  function syncUi() {
    var ready = Game.surge >= 1 && Game.mode === 'playing';
    surgeBtn.classList.toggle('ready', ready);
    surgeBtn.classList.toggle('hidden', Game.mode === 'over');
    if (Game.view.w < 620) {
      surgeBtn.querySelector('.surgeHint').textContent = 'TAP';
    } else {
      surgeBtn.querySelector('.surgeHint').textContent = 'SPACE';
    }
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && Game.mode === 'playing') Game.mode = 'paused';
  });

  /* ---------- main loop ---------- */
  function frame(ts) {
    loop.raf = global.requestAnimationFrame(frame);
    var now = ts / 1000;
    if (!loop.last) loop.last = now;
    var dt = Math.min(now - loop.last, CFG.MAX_FRAME_DT);
    loop.last = now;
    step(dt);
    Render.draw(Game, Game.time);
    syncUi();
  }

  function step(dt) {
    if (Game.mode === 'playing') keyboardAim(dt);
    loop.acc += dt;
    var steps = 0;
    while (loop.acc >= CFG.FIXED_DT && steps < CFG.MAX_STEPS) {
      Game.update(CFG.FIXED_DT);
      loop.acc -= CFG.FIXED_DT;
      steps++;
    }
    if (steps === CFG.MAX_STEPS) loop.acc = 0;
  }

  /* ---------- boot ---------- */
  function boot() {
    Render.init(canvas);
    Render.touchDevice = (global.matchMedia && global.matchMedia('(pointer: coarse)').matches) || 'ontouchstart' in global;
    Game.best = parseInt(U.Storage.get('pl.best', '0'), 10) || 0;
    resize();
    global.addEventListener('resize', function () { if (!RECORD) resize(); });
    if (global.screen && global.screen.orientation) {
      global.screen.orientation.addEventListener('change', function () { if (!RECORD) setTimeout(resize, 120); });
    }
    Game.reset();
    Game.best = parseInt(U.Storage.get('pl.best', '0'), 10) || 0;
    syncMute(Audio.muted);

    var start = function () {
      if (TEST) { runTests(); return; }
      if (RECORD) { startRecording(); return; }
      if (WARM > 0) warmUp(WARM);
      loop.raf = global.requestAnimationFrame(frame);
    };
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(start).catch(start);
    } else {
      start();
    }
  }

  /* ---------- attract-mode aim used by screenshots and the trailer ---------- */
  function autoAim() {
    var v = Game.view;
    var best = null;
    var bestT = Infinity;
    for (var i = 0; i < Game.shots.length; i++) {
      var s = Game.shots[i];
      if (s.friendly) continue;
      var d = U.dist(s.x, s.y, v.cx, v.cy) - v.coreR;
      var speed = Math.sqrt(s.vx * s.vx + s.vy * s.vy) || 1;
      var t = d / speed;
      if (t < bestT) { bestT = t; best = s; }
    }
    if (best) {
      Game.shield.target = Math.atan2(best.y - v.cy, best.x - v.cx);
    } else if (Game.enemies.length) {
      var e = Game.enemies[0];
      var bestD = Infinity;
      for (var j = 0; j < Game.enemies.length; j++) {
        var en = Game.enemies[j];
        var dd = U.dist(en.x, en.y, v.cx, v.cy);
        if (dd < bestD) { bestD = dd; e = en; }
      }
      Game.shield.target = Math.atan2(e.y - v.cy, e.x - v.cx);
    }
    if (Game.surge >= 1 && Game.shots.length >= 3) Game.triggerSurge();
  }

  function warmUp(seconds) {
    var t = 0;
    while (t < seconds) {
      autoAim();
      Game.update(1 / 60);
      t += 1 / 60;
      if (Game.mode === 'over') { Game.reset(); Game.invuln = 0; }
    }
    Game.hintT = Math.min(Game.hintT, 2.4);
  }

  /* ---------- self-test ---------- */
  function runTests() {
    var results = [];
    function check(name, fn) {
      try {
        var detail = fn();
        results.push({ name: name, pass: true, detail: detail || '' });
      } catch (err) {
        results.push({ name: name, pass: false, detail: String(err && err.message || err) });
      }
    }
    function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
    function stepFor(seconds) {
      var t = 0;
      while (t < seconds) { Game.update(CFG.FIXED_DT); t += CFG.FIXED_DT; }
    }

    check('boot state', function () {
      assert(Game.mode === 'playing', 'mode');
      assert(Game.hearts === CFG.START_HEARTS, 'hearts');
      assert(Game.wave === 1, 'wave');
      assert(Game.view.R > 0 && Game.view.coreR > 0, 'view');
      return 'R=' + Game.view.R.toFixed(1) + ' core=' + Game.view.coreR.toFixed(1);
    });

    check('enemies spawn in wave 1', function () {
      stepFor(2.0);
      assert(Game.enemies.length > 0, 'no enemies');
      return Game.enemies.length + ' enemies';
    });

    check('deflect turns a shot friendly and scores', function () {
      Game.reset();
      Game.enemies.length = 0;
      Game.spawnQueue.length = 0;
      Game.shots.length = 0;
      var v = Game.view;
      var scoreBefore = Game.score;
      Game.shield.angle = 0;
      Game.shield.target = 0;
      Game.shots.push({
        x: v.cx + v.shieldR + 4, y: v.cy,
        vx: -v.R * 0.4, vy: 0, r: v.R * 0.019,
        friendly: false, big: false, life: 3, trail: [], wobble: 0
      });
      stepFor(0.05);
      var s = Game.shots[0];
      assert(s && s.friendly === true, 'shot not deflected');
      assert(Game.score > scoreBefore, 'score did not rise');
      assert(Game.stats.deflects === 1, 'deflect counter');
      return 'score +' + (Game.score - scoreBefore) + ', surge ' + Game.surge.toFixed(2);
    });

    check('unblocked shot damages the core', function () {
      Game.reset();
      Game.enemies.length = 0;
      Game.spawnQueue.length = 0;
      Game.shots.length = 0;
      Game.invuln = 0;
      var v = Game.view;
      Game.shield.angle = 0;
      Game.shield.target = 0;
      var before = Game.hearts;
      Game.shots.push({
        x: v.cx - v.R * 0.9, y: v.cy,
        vx: v.R * 0.5, vy: 0, r: v.R * 0.019,
        friendly: false, big: false, life: 3, trail: [], wobble: 0
      });
      stepFor(2.2);
      assert(Game.hearts === before - 1, 'hearts ' + Game.hearts + ' expected ' + (before - 1));
      return 'hearts ' + before + ' -> ' + Game.hearts;
    });

    check('reflected shot destroys an enemy', function () {
      Game.reset();
      Game.enemies.length = 0;
      Game.spawnQueue.length = 0;
      Game.shots.length = 0;
      var v = Game.view;
      Game.spawnEnemy('drone');
      var e = Game.enemies[0];
      e.drift = 0;
      var scoreBefore = Game.score;
      Game.shots.push({
        x: e.x, y: e.y - 40,
        vx: 0, vy: v.R * 1.2, r: v.R * 0.019,
        friendly: true, big: false, life: 3, trail: [], wobble: 0
      });
      stepFor(0.5);
      assert(Game.enemies.length === 0, 'enemy survived');
      assert(Game.score > scoreBefore, 'score did not rise');
      assert(Game.stats.kills === 1, 'kill counter');
      return 'kills ' + Game.stats.kills;
    });

    check('surge clears hostile fire', function () {
      Game.reset();
      Game.enemies.length = 0;
      Game.spawnQueue.length = 0;
      Game.shots.length = 0;
      var v = Game.view;
      for (var i = 0; i < 4; i++) {
        Game.shots.push({
          x: v.cx + v.R * (0.5 + i * 0.1), y: v.cy,
          vx: -v.R * 0.2, vy: 0, r: v.R * 0.019,
          friendly: false, big: false, life: 3, trail: [], wobble: 0
        });
      }
      Game.surge = 1;
      var ok = Game.triggerSurge();
      assert(ok === true, 'surge refused');
      assert(Game.shots.filter(function (s) { return !s.friendly; }).length === 0, 'hostile shots remain');
      assert(Game.surge === 0, 'surge meter not reset');
      return 'hostile shots cleared';
    });

    check('wave clears and the next wave starts', function () {
      Game.reset();
      Game.enemies.length = 0;
      Game.spawnQueue.length = 0;
      Game.shots.length = 0;
      stepFor(0.2);
      assert(Game.waveState === 'break', 'state ' + Game.waveState);
      stepFor(CFG.WAVE_BREAK + 0.4);
      assert(Game.wave === 2, 'wave ' + Game.wave);
      return 'wave 2 running';
    });

    check('layout recomputes for desktop and phone viewports', function () {
      var sizes = [[1366, 768], [1920, 1080], [800, 450], [907, 510], [1080, 607]];
      var out = [];
      for (var i = 0; i < sizes.length; i++) {
        Game.setView(sizes[i][0], sizes[i][1]);
        var v = Game.view;
        assert(v.R > 0 && isFinite(v.R), 'bad R');
        assert(v.shieldR < v.R, 'shield outside arena');
        assert(v.coreR < v.shieldR, 'core bigger than shield');
        out.push(sizes[i][0] + 'x' + sizes[i][1] + ' R=' + v.R.toFixed(0));
      }
      Game.setView(800, 450);
      return out.join(', ');
    });

    check('core breach ends the run', function () {
      Game.reset();
      Game.enemies.length = 0;
      Game.spawnQueue.length = 0;
      Game.shots.length = 0;
      Game.hearts = 1;
      Game.invuln = 0;
      var v = Game.view;
      Game.shield.angle = 0;
      Game.shield.target = 0;
      Game.shots.push({
        x: v.cx - v.R * 0.9, y: v.cy,
        vx: v.R * 0.5, vy: 0, r: v.R * 0.019,
        friendly: false, big: false, life: 3, trail: [], wobble: 0
      });
      stepFor(2.2);
      assert(Game.mode === 'over', 'mode ' + Game.mode);
      return 'mode over, best ' + Game.best;
    });

    var passed = results.filter(function (r) { return r.pass; }).length;
    var summary = {
      passed: passed,
      total: results.length,
      results: results
    };
    var text = JSON.stringify(summary, null, 1);
    if (testOut) {
      testOut.hidden = false;
      testOut.textContent = text;
    }
    document.title = (passed === results.length ? 'TESTS PASSED ' : 'TESTS FAILED ') + passed + '/' + results.length;
    if (global.console) console.log(text);
  }

  /* ---------- trailer capture ---------- */
  function startRecording() {
    RECORD_W = parseInt(U.params.get('w') || '1920', 10);
    RECORD_H = parseInt(U.params.get('h') || '1080', 10);
    var secs = parseFloat(U.params.get('secs') || '18');
    var fps = parseInt(U.params.get('fps') || '30', 10);
    resize();
    document.getElementById('ui').style.display = 'none';
    Game.reset();
    Game.startWave(4);
    Game.hintT = 1.6;
    Game.invuln = 0;
    Game.best = 0;

    var frameIndex = 0;
    var totalFrames = Math.round(secs * fps);
    var framesPerTick = 60 / fps;
    var acc = 0;

    function botAim() {
      autoAim();
    }

    function capture() {
      Render.draw(Game, Game.time);
      var url = canvas.toDataURL('image/jpeg', 0.92);
      return fetch('/frame?i=' + frameIndex, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: url
      });
    }

    function tick() {
      if (frameIndex >= totalFrames) {
        fetch('/done', { method: 'POST', body: 'ok' });
        return;
      }
      botAim();
      acc += 1 / 60;
      Game.update(1 / 60);
      if (Game.mode === 'over') {
        Game.reset();
        Game.invuln = 0;
      }
      if (acc >= 1 / fps - 1e-6) {
        acc = 0;
        capture().then(function () {
          frameIndex++;
          setTimeout(tick, 0);
        }).catch(function (err) {
          if (global.console) console.error('capture failed', err);
          frameIndex++;
          setTimeout(tick, 0);
        });
      } else {
        setTimeout(tick, 0);
      }
    }

    tick();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
