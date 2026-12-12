/* Parrylight — game state and simulation. Rendering lives in render.js */
(function (global) {
  'use strict';

  var PL = global.PL = global.PL || {};
  var U = PL.Util;
  var CFG = U.CFG;
  var C = U.COLORS;

  var ENEMY_TYPES = {
    drone: {
      hp: 1, sides: 3, size: 0.070, color: '#ff5c8a', interval: 2.0, shots: 1, spread: 0,
      shotSpeed: 0.42, charge: 0.55, score: 100, drift: 0.22
    },
    swift: {
      hp: 1, sides: 4, size: 0.058, color: '#3dffa8', interval: 1.6, shots: 1, spread: 0,
      shotSpeed: 0.68, charge: 0.34, score: 130, drift: 0.38
    },
    spread: {
      hp: 1, sides: 4, size: 0.072, color: '#ffb020', interval: 2.6, shots: 3, spread: 0.2,
      shotSpeed: 0.4, charge: 0.62, score: 150, drift: 0.16
    },
    spinner: {
      hp: 2, sides: 6, size: 0.074, color: '#b46bff', interval: 2.3, shots: 2, spread: Math.PI,
      shotSpeed: 0.46, charge: 0.5, score: 180, drift: 0.28
    },
    brute: {
      hp: 3, sides: 5, size: 0.098, color: '#ff4b4b', interval: 3.0, shots: 1, spread: 0,
      shotSpeed: 0.33, charge: 0.95, score: 240, drift: 0.1, big: true
    }
  };

  var Game = {
    mode: 'playing',
    view: { w: 0, h: 0, cx: 0, cy: 0, R: 300, coreR: 46, shieldR: 180, scale: 1 },
    score: 0,
    best: 0,
    wave: 1,
    hearts: CFG.START_HEARTS,
    chain: 0,
    chainTimer: 0,
    surge: 0,
    time: 0,
    shake: 0,
    invuln: 0,
    slowmo: 0,
    banner: { text: '', sub: '', t: 0 },
    hintT: 0,
    waveState: 'fighting',
    waveTimer: 0,
    enemies: [],
    shots: [],
    particles: [],
    spawnQueue: [],
    shield: { angle: -Math.PI / 2, target: -Math.PI / 2, arc: CFG.SHIELD_ARC },
    stats: { deflects: 0, kills: 0, hits: 0, surges: 0, wave: 1 },
    rngSeed: 1,

    reset: function () {
      this.mode = 'playing';
      this.score = 0;
      this.wave = 1;
      this.hearts = CFG.START_HEARTS;
      this.chain = 0;
      this.chainTimer = 0;
      this.surge = 0;
      this.time = 0;
      this.shake = 0;
      this.invuln = 1.0;
      this.slowmo = 0;
      this.waveState = 'fighting';
      this.waveTimer = 0;
      this.enemies = [];
      this.shots = [];
      this.particles = [];
      this.spawnQueue = [];
      this.shield.angle = -Math.PI / 2;
      this.shield.target = -Math.PI / 2;
      this.banner = { text: '', sub: '', t: 0 };
      this.hintT = 5.5;
      this.stats = { deflects: 0, kills: 0, hits: 0, surges: 0, wave: 1 };
      this.startWave(1);
    },

    setView: function (w, h) {
      var R = U.clamp(Math.min(w, h) * CFG.ARENA_RATIO, CFG.ARENA_MIN, CFG.ARENA_MAX);
      this.view = {
        w: w,
        h: h,
        cx: w / 2,
        cy: h / 2,
        R: R,
        coreR: R * CFG.CORE_RATIO,
        shieldR: R * CFG.SHIELD_RATIO,
        scale: U.clamp(Math.min(w / 960, h / 600), 0.62, 1.5)
      };
    },

    multiplier: function () {
      return U.clamp(1 + Math.floor(this.chain / 4), 1, 5);
    },

    startWave: function (n) {
      this.wave = n;
      this.stats.wave = n;
      this.waveState = 'fighting';
      this.waveTimer = 0;
      var count = n === 1 ? 2 : Math.min(4 + Math.floor(n * 1.1), 10);
      var pool = ['drone'];
      if (n >= 2) pool.push('swift');
      if (n >= 3) pool.push('spread');
      if (n >= 4) pool.push('spinner');
      if (n >= 6) pool.push('brute');
      this.spawnQueue = [];
      for (var i = 0; i < count; i++) {
        this.spawnQueue.push({
          type: U.pick(pool),
          t: 0.3 + i * U.rand(0.16, 0.34)
        });
      }
      this.banner = {
        text: 'WAVE ' + n,
        sub: n % 5 === 0 ? 'ELITE WAVE' : '',
        t: 1.8
      };
      if (PL.Audio) PL.Audio.waveUp();
    },

    spawnEnemy: function (type) {
      var def = ENEMY_TYPES[type] || ENEMY_TYPES.drone;
      var v = this.view;
      var angle = U.rand(0, U.TAU);
      // keep new spawns away from the shield so they never appear already covered
      for (var i = 0; i < 12; i++) {
        if (Math.abs(U.angDiff(angle, this.shield.angle)) > this.shield.arc * 0.7) break;
        angle = U.rand(0, U.TAU);
      }
      var speedScale = 1 + (this.wave - 1) * 0.035;
      var intervalScale = Math.max(0.62, Math.pow(0.955, this.wave - 1));
      this.enemies.push({
        type: type,
        def: def,
        angle: angle,
        orbitR: v.R * U.rand(CFG.ENEMY_MIN_RATIO, CFG.ENEMY_MAX_RATIO),
        orbitBase: v.R,
        drift: (Math.random() < 0.5 ? -1 : 1) * def.drift * U.rand(0.7, 1.3),
        hp: def.hp,
        maxHp: def.hp,
        cool: (this.wave === 1 ? U.rand(1.4, 2.4) : U.rand(0.6, 1.4)) * intervalScale,
        interval: def.interval * intervalScale,
        charge: 0,
        charging: false,
        stun: 0,
        flash: 0,
        rot: U.rand(0, U.TAU),
        rotSpeed: U.rand(-1.2, 1.2),
        size: v.R * def.size,
        shotSpeed: def.shotSpeed * speedScale,
        push: 0,
        x: v.cx + Math.cos(angle) * v.R,
        y: v.cy + Math.sin(angle) * v.R
      });
    },

    fire: function (e) {
      var v = this.view;
      var base = Math.atan2(v.cy - e.y, v.cx - e.x);
      var def = e.def;
      var n = def.shots;
      for (var i = 0; i < n; i++) {
        var off = 0;
        if (n > 1) off = (i - (n - 1) / 2) * (def.spread || 0.2);
        var a = base + off;
        var sp = e.shotSpeed * v.R;
        this.shots.push({
          x: e.x + Math.cos(a) * e.size * 0.6,
          y: e.y + Math.sin(a) * e.size * 0.6,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          r: v.R * (def.big ? 0.036 : 0.024),
          friendly: false,
          big: !!def.big,
          life: CFG.SHOT_LIFE,
          trail: [],
          wobble: U.rand(0, U.TAU)
        });
      }
      this.burst(e.x, e.y, 5, def.color, v.R * 0.55, 1.4);
    },

    burst: function (x, y, count, color, speed, size) {
      if (this.particles.length > 520) return;
      for (var i = 0; i < count; i++) {
        var a = U.rand(0, U.TAU);
        var s = speed * U.rand(0.25, 1);
        this.particles.push({
          x: x, y: y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          life: U.rand(0.3, 0.85),
          max: 0.85,
          color: color,
          size: (size || 1) * U.rand(0.7, 1.8),
          drag: 2.4
        });
      }
    },

    ring: function (x, y, color, radius, width) {
      this.particles.push({
        x: x, y: y, vx: 0, vy: 0,
        life: 0.45, max: 0.45, color: color,
        size: 1, drag: 0, ring: true,
        ringR: radius || 10, ringW: width || 3
      });
    },

    update: function (dt) {
      if (this.mode !== 'playing') return;
      var scale = this.slowmo > 0 ? 0.42 : 1;
      var sdt = dt * scale;
      this.time += sdt;
      if (this.slowmo > 0) this.slowmo = Math.max(0, this.slowmo - dt);
      if (this.invuln > 0) this.invuln = Math.max(0, this.invuln - dt);
      if (this.hintT > 0) this.hintT = Math.max(0, this.hintT - dt);
      if (this.banner.t > 0) this.banner.t = Math.max(0, this.banner.t - dt);
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 42);
      if (this.chainTimer > 0) {
        this.chainTimer = Math.max(0, this.chainTimer - dt);
        if (this.chainTimer === 0) this.chain = 0;
      }

      this.updateShield(sdt);
      this.updateSpawns(sdt);
      this.updateEnemies(sdt);
      this.updateShots(sdt);
      this.updateParticles(sdt);
      this.checkWave(sdt);

      if (PL.Audio) PL.Audio.tick(dt, this.wave);
    },

    updateShield: function (dt) {
      this.shield.angle = U.approachAngle(this.shield.angle, this.shield.target, CFG.SHIELD_SPEED * dt);
    },

    updateSpawns: function (dt) {
      for (var i = this.spawnQueue.length - 1; i >= 0; i--) {
        var s = this.spawnQueue[i];
        s.t -= dt;
        if (s.t <= 0) {
          this.spawnEnemy(s.type);
          this.spawnQueue.splice(i, 1);
        }
      }
    },

    updateEnemies: function (dt) {
      var v = this.view;
      for (var i = 0; i < this.enemies.length; i++) {
        var e = this.enemies[i];
        if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 3);
        e.rot += e.rotSpeed * dt;
        if (e.stun > 0) {
          e.stun = Math.max(0, e.stun - dt);
          e.x = v.cx + Math.cos(e.angle) * (e.orbitR + Math.sin(e.stun * 18) * v.R * 0.02);
          e.y = v.cy + Math.sin(e.angle) * (e.orbitR + Math.sin(e.stun * 18) * v.R * 0.02);
          continue;
        }
        e.angle += e.drift * dt;
        var bob = Math.sin(this.time * 0.9 + e.rot) * v.R * 0.012;
        e.x = v.cx + Math.cos(e.angle) * (e.orbitR + bob);
        e.y = v.cy + Math.sin(e.angle) * (e.orbitR + bob);

        if (e.charging) {
          e.charge += dt;
          if (e.charge >= e.def.charge) {
            e.charging = false;
            e.charge = 0;
            e.cool = e.interval;
            this.fire(e);
          }
        } else {
          e.cool -= dt;
          if (e.cool <= 0) e.charging = true;
        }
      }
    },

    updateShots: function (dt) {
      var v = this.view;
      var outR = v.R * 1.5;
      for (var i = this.shots.length - 1; i >= 0; i--) {
        var s = this.shots[i];
        s.life -= dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.trail.push(s.x, s.y);
        if (s.trail.length > 12) s.trail.splice(0, 2);

        if (!s.friendly) this.checkShieldHit(s);
        if (s.friendly) {
          this.homeShot(s, dt);
          this.checkEnemyHit(s);
        }

        var d = U.dist(s.x, s.y, v.cx, v.cy);
        if (!s.friendly && d < v.coreR * 0.85) {
          this.damageCore(s);
          this.shots.splice(i, 1);
          continue;
        }
        if (s.life <= 0 || d > outR) {
          this.shots.splice(i, 1);
        }
      }
    },

    homeShot: function (s, dt) {
      if (s.life < 0.25) return;
      var target = this.nearestEnemy(s.x, s.y);
      if (!target) return;
      var speed = Math.sqrt(s.vx * s.vx + s.vy * s.vy) || 1;
      var cur = Math.atan2(s.vy, s.vx);
      var want = Math.atan2(target.y - s.y, target.x - s.x);
      var turn = 4.2 * dt;
      var next = cur + U.clamp(U.angDiff(want, cur), -turn, turn);
      s.vx = Math.cos(next) * speed;
      s.vy = Math.sin(next) * speed;
    },

    checkShieldHit: function (s) {
      var v = this.view;
      var d = U.dist(s.x, s.y, v.cx, v.cy);
      var band = v.R * CFG.SHIELD_THICK * 0.5 + s.r;
      if (Math.abs(d - v.shieldR) > band) return;
      var a = Math.atan2(s.y - v.cy, s.x - v.cx);
      if (Math.abs(U.angDiff(a, this.shield.angle)) > this.shield.arc * 0.5) return;
      this.deflect(s, a);
    },

    deflect: function (s, hitAngle) {
      var v = this.view;
      var speed = Math.sqrt(s.vx * s.vx + s.vy * s.vy) * CFG.FRIENDLY_SPEED_MULT;
      var target = this.nearestEnemy(s.x, s.y);
      var a;
      if (target) {
        a = Math.atan2(target.y - s.y, target.x - s.x);
      } else {
        a = hitAngle;
      }
      s.friendly = true;
      s.vx = Math.cos(a) * speed;
      s.vy = Math.sin(a) * speed;
      s.life = 3.2;
      s.trail.length = 0;

      this.chain++;
      this.chainTimer = CFG.CHAIN_WINDOW;
      this.stats.deflects++;
      this.score += 10 * this.multiplier();
      this.surge = Math.min(1, this.surge + CFG.SURGE_PER_DEFLECT);
      this.shake = Math.min(this.shake + 2.2, 9);

      var px = v.cx + Math.cos(hitAngle) * v.shieldR;
      var py = v.cy + Math.sin(hitAngle) * v.shieldR;
      this.burst(px, py, 9, C.shield, v.R * 1.1, 1.6);
      this.ring(px, py, C.shield, v.R * 0.1, 2.5);
      if (PL.Audio) PL.Audio.deflect(this.chain);
    },

    nearestEnemy: function (x, y) {
      var best = null;
      var bestD = Infinity;
      for (var i = 0; i < this.enemies.length; i++) {
        var e = this.enemies[i];
        var d = U.dist(x, y, e.x, e.y);
        if (d < bestD) { bestD = d; best = e; }
      }
      return best;
    },

    checkEnemyHit: function (s) {
      for (var i = 0; i < this.enemies.length; i++) {
        var e = this.enemies[i];
        if (U.dist(s.x, s.y, e.x, e.y) < e.size + s.r) {
          this.hitEnemy(e, s);
          return true;
        }
      }
      return false;
    },

    hitEnemy: function (e, s) {
      e.hp -= 1;
      e.flash = 1;
      this.burst(s.x, s.y, 6, e.def.color, this.view.R * 0.8, 1.5);
      if (e.hp <= 0) {
        this.killEnemy(e);
      } else if (PL.Audio) {
        PL.Audio.tone({ type: 'square', f0: 520, f1: 320, dur: 0.12, vol: 0.12 });
      }
    },

    killEnemy: function (e) {
      var idx = this.enemies.indexOf(e);
      if (idx >= 0) this.enemies.splice(idx, 1);
      this.stats.kills++;
      this.score += Math.round(e.def.score * (1 + (this.multiplier() - 1) * 0.5));
      this.surge = Math.min(1, this.surge + CFG.SURGE_PER_KILL);
      this.shake = Math.min(this.shake + 4, 12);
      this.burst(e.x, e.y, 22, e.def.color, this.view.R * 1.9, 2.4);
      this.ring(e.x, e.y, e.def.color, this.view.R * 0.09, 3);
      if (PL.Audio) PL.Audio.kill();
    },

    damageCore: function (s) {
      if (this.invuln > 0) return;
      this.hearts--;
      this.stats.hits++;
      this.invuln = CFG.INVULN;
      this.chain = 0;
      this.chainTimer = 0;
      this.shake = 16;
      var v = this.view;
      this.burst(v.cx, v.cy, 26, C.hostile, v.R * 1.6, 2.6);
      this.ring(v.cx, v.cy, C.hostile, v.coreR * 1.4, 4);
      if (PL.Audio) PL.Audio.coreHit();
      if (this.hearts <= 0) this.endGame();
    },

    endGame: function () {
      this.mode = 'over';
      if (this.score > this.best) {
        this.best = this.score;
        U.Storage.set('pl.best', this.best);
      }
      if (PL.Audio) PL.Audio.gameOver();
    },

    triggerSurge: function () {
      if (this.surge < 1 || this.mode !== 'playing') return false;
      this.surge = 0;
      this.stats.surges++;
      var v = this.view;
      var cleared = 0;
      for (var i = this.shots.length - 1; i >= 0; i--) {
        var s = this.shots[i];
        if (!s.friendly) {
          cleared++;
          this.burst(s.x, s.y, 5, C.surge, v.R * 0.9, 1.4);
          this.shots.splice(i, 1);
        }
      }
      for (var j = 0; j < this.enemies.length; j++) {
        this.enemies[j].stun = 0.9;
        this.enemies[j].charging = false;
        this.enemies[j].charge = 0;
      }
      this.score += cleared * CFG.SURGE_SCORE;
      this.shake = 14;
      this.slowmo = 0.55;
      this.ring(v.cx, v.cy, C.surge, v.R * 0.2, 6);
      this.ring(v.cx, v.cy, C.shield, v.R * 0.6, 3);
      if (PL.Audio) PL.Audio.surge();
      return true;
    },

    updateParticles: function (dt) {
      for (var i = this.particles.length - 1; i >= 0; i--) {
        var p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) { this.particles.splice(i, 1); continue; }
        if (p.ring) {
          p.ringR += dt * (p.ringR * 3 + 120);
          continue;
        }
        var drag = 1 - p.drag * dt;
        p.vx *= drag;
        p.vy *= drag;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    },

    checkWave: function (dt) {
      if (this.waveState === 'fighting') {
        if (this.enemies.length === 0 && this.spawnQueue.length === 0) {
          this.waveState = 'break';
          this.waveTimer = CFG.WAVE_BREAK;
          this.score += 150;
          var healed = false;
          if (this.wave % 5 === 0 && this.hearts < CFG.MAX_HEARTS) {
            this.hearts++;
            healed = true;
          }
          this.banner = {
            text: 'WAVE CLEAR',
            sub: healed ? '+1 CORE' : '+' + 150,
            t: 1.6
          };
          if (PL.Audio) PL.Audio.waveUp();
        }
      } else if (this.waveState === 'break') {
        this.waveTimer -= dt;
        if (this.waveTimer <= 0) {
          this.startWave(this.wave + 1);
        }
      }
    }
  };

  Game.ENEMY_TYPES = ENEMY_TYPES;
  PL.Game = Game;
})(window);
