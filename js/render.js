/* Parrylight — canvas rendering */
(function (global) {
  'use strict';

  var PL = global.PL = global.PL || {};
  var U = PL.Util;
  var CFG = U.CFG;
  var C = U.COLORS;

  var Render = {
    canvas: null,
    ctx: null,
    dpr: 1,
    dust: [],
    bgGrad: null,
    fontsReady: false,

    init: function (canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      if (document.fonts && document.fonts.load) {
        var self = this;
        document.fonts.load('16px "Russo One"').then(function () {
          self.fontsReady = true;
        }).catch(function () { /* fall back to system font */ });
      }
    },

    resize: function (w, h, dpr) {
      this.dpr = dpr;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      this.canvas.style.width = w + 'px';
      this.canvas.style.height = h + 'px';
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.buildBackground(w, h);
      this.buildDust(w, h);
    },

    buildBackground: function (w, h) {
      var ctx = this.ctx;
      var g = ctx.createRadialGradient(w / 2, h * 0.46, 20, w / 2, h / 2, Math.max(w, h) * 0.75);
      g.addColorStop(0, '#0d1730');
      g.addColorStop(0.45, '#080e1e');
      g.addColorStop(1, '#04060d');
      this.bgGrad = g;

      var vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.max(w, h) * 0.78);
      vg.addColorStop(0, 'rgba(2, 4, 10, 0)');
      vg.addColorStop(1, 'rgba(2, 4, 10, 0.72)');
      this.vignette = vg;
    },

    drawVignette: function (ctx, w, h) {
      if (!this.vignette) return;
      ctx.save();
      ctx.fillStyle = this.vignette;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    },

    buildDust: function (w, h) {
      this.dust = [];
      var count = Math.round(U.clamp((w * h) / 22000, 40, 110));
      for (var i = 0; i < count; i++) {
        this.dust.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: U.rand(0.5, 1.9),
          a: U.rand(0.08, 0.34),
          sp: U.rand(0.4, 2.2),
          phase: U.rand(0, U.TAU)
        });
      }
    },

    font: function (size) {
      return '400 ' + Math.round(size) + 'px "Russo One", "Trebuchet MS", sans-serif';
    },

    draw: function (game, now) {
      var ctx = this.ctx;
      var v = game.view;
      var w = v.w, h = v.h;

      ctx.save();
      if (game.shake > 0.2) {
        var s = game.shake;
        ctx.translate(U.rand(-s, s), U.rand(-s, s));
      }

      ctx.fillStyle = this.bgGrad;
      ctx.fillRect(-40, -40, w + 80, h + 80);

      this.drawDust(ctx, now, w, h);
      this.drawBackfield(ctx, game, now);
      this.drawArena(ctx, game);
      this.drawCore(ctx, game, now);
      this.drawEnemies(ctx, game, now);
      this.drawShots(ctx, game);
      this.drawShield(ctx, game, now);
      this.drawParticles(ctx, game);

      ctx.restore();

      this.drawVignette(ctx, w, h);
      this.drawHud(ctx, game, now);
      this.drawOverlays(ctx, game, now);
    },

    drawDust: function (ctx, now, w, h) {
      ctx.save();
      for (var i = 0; i < this.dust.length; i++) {
        var d = this.dust[i];
        var y = (d.y - now * d.sp * 6) % h;
        if (y < 0) y += h;
        var tw = 0.6 + 0.4 * Math.sin(now * 1.3 + d.phase);
        ctx.globalAlpha = d.a * tw;
        ctx.fillStyle = '#9fd8ff';
        ctx.beginPath();
        ctx.arc(d.x, y, d.r, 0, U.TAU);
        ctx.fill();
      }
      ctx.restore();
    },

    drawBackfield: function (ctx, game, now) {
      var v = game.view;
      ctx.save();
      ctx.strokeStyle = 'rgba(96, 170, 235, 0.085)';
      ctx.lineWidth = 1.2;
      for (var i = 0; i < 7; i++) {
        var ang = now * 0.02 + i * 1.7;
        var dist = v.R * (1.45 + (i % 3) * 0.42);
        var x = v.cx + Math.cos(ang) * dist * 1.35;
        var y = v.cy + Math.sin(ang * 0.8) * dist * 0.9;
        var size = v.R * (0.22 + (i % 4) * 0.09);
        var sides = 3 + (i % 4);
        ctx.beginPath();
        for (var s2 = 0; s2 < sides; s2++) {
          var a2 = now * 0.05 * (i % 2 ? 1 : -1) + (s2 / sides) * U.TAU;
          var px = x + Math.cos(a2) * size;
          var py = y + Math.sin(a2) * size;
          if (s2 === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
      ctx.restore();
    },

    drawArena: function (ctx, game) {
      var v = game.view;
      ctx.save();
      ctx.strokeStyle = C.ring;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(v.cx, v.cy, v.R, 0, U.TAU);
      ctx.stroke();

      ctx.strokeStyle = C.ringSoft;
      ctx.lineWidth = 1;
      for (var i = 1; i <= 3; i++) {
        ctx.beginPath();
        ctx.arc(v.cx, v.cy, v.R * (i / 4), 0, U.TAU);
        ctx.stroke();
      }

      // rotating tick marks on the outer ring
      // faint radial spokes for depth
      ctx.strokeStyle = 'rgba(110, 180, 235, 0.055)';
      ctx.lineWidth = 1;
      for (var sp = 0; sp < 12; sp++) {
        var sa = (sp / 12) * U.TAU + game.time * 0.02;
        ctx.beginPath();
        ctx.moveTo(v.cx + Math.cos(sa) * v.R * 0.24, v.cy + Math.sin(sa) * v.R * 0.24);
        ctx.lineTo(v.cx + Math.cos(sa) * v.R, v.cy + Math.sin(sa) * v.R);
        ctx.stroke();
      }

      var rot = game.time * 0.12;
      ctx.strokeStyle = 'rgba(120, 200, 255, 0.22)';
      ctx.lineWidth = 2;
      for (var t = 0; t < 24; t++) {
        var a = rot + (t / 24) * U.TAU;
        var inner = v.R * (t % 6 === 0 ? 0.955 : 0.978);
        ctx.beginPath();
        ctx.moveTo(v.cx + Math.cos(a) * inner, v.cy + Math.sin(a) * inner);
        ctx.lineTo(v.cx + Math.cos(a) * v.R, v.cy + Math.sin(a) * v.R);
        ctx.stroke();
      }
      ctx.restore();
    },

    drawCore: function (ctx, game, now) {
      var v = game.view;
      var r = v.coreR;
      var pulse = 1 + Math.sin(now * 2.4) * 0.03;
      var blink = game.invuln > 0 ? 0.45 + 0.55 * Math.abs(Math.sin(now * 14)) : 1;
      var health = game.hearts / CFG.MAX_HEARTS;

      ctx.save();
      ctx.translate(v.cx, v.cy);
      ctx.globalAlpha = blink;

      // outer glow
      var glow = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 3.1);
      glow.addColorStop(0, 'rgba(120, 235, 255, 0.34)');
      glow.addColorStop(0.45, 'rgba(70, 150, 255, 0.12)');
      glow.addColorStop(1, 'rgba(40, 90, 200, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 3.1, 0, U.TAU);
      ctx.fill();

      // crystal body
      var sides = 6;
      var rot = now * 0.5;
      ctx.beginPath();
      for (var i = 0; i < sides; i++) {
        var a = rot + (i / sides) * U.TAU;
        var rr = r * pulse * (i % 2 === 0 ? 1 : 0.82);
        var x = Math.cos(a) * rr;
        var y = Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      var body = ctx.createLinearGradient(-r, -r, r, r);
      body.addColorStop(0, '#e9feff');
      body.addColorStop(0.45, health > 0.34 ? C.core : '#ffb0b0');
      body.addColorStop(1, C.coreDeep);
      ctx.fillStyle = body;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // inner facets
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      for (var f = 0; f < sides; f += 2) {
        var fa = rot + (f / sides) * U.TAU;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(fa) * r * 0.92, Math.sin(fa) * r * 0.92);
        ctx.stroke();
      }

      // orbiting shard motes
      for (var m = 0; m < 3; m++) {
        var ma = -now * 0.9 + (m / 3) * U.TAU;
        var mr = r * 2.05;
        ctx.globalAlpha = 0.55 * blink;
        ctx.fillStyle = '#bff6ff';
        ctx.beginPath();
        ctx.arc(Math.cos(ma) * mr, Math.sin(ma) * mr, r * 0.11, 0, U.TAU);
        ctx.fill();
      }
      ctx.restore();
    },

    drawShield: function (ctx, game, now) {
      var v = game.view;
      var segs = CFG.SHIELD_SEGMENTS;
      var arc = game.shield.arc;
      var gap = 0.055;
      var segArc = (arc - gap * (segs - 1)) / segs;
      var thick = v.R * CFG.SHIELD_THICK;

      ctx.save();
      ctx.translate(v.cx, v.cy);
      ctx.rotate(game.shield.angle);
      ctx.lineCap = 'round';

      // soft coverage glow behind the plates
      var glowGrad = ctx.createRadialGradient(0, 0, v.shieldR * 0.55, 0, 0, v.shieldR * 1.25);
      glowGrad.addColorStop(0, 'rgba(99, 226, 255, 0)');
      glowGrad.addColorStop(0.65, 'rgba(99, 226, 255, 0.10)');
      glowGrad.addColorStop(1, 'rgba(99, 226, 255, 0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(0, 0, v.shieldR * 1.25, -arc / 2, arc / 2);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();

      ctx.shadowColor = 'rgba(99, 226, 255, 0.85)';
      ctx.shadowBlur = 16;

      for (var i = 0; i < segs; i++) {
        var start = -arc / 2 + i * (segArc + gap);
        var end = start + segArc;
        var t = i / (segs - 1);
        var grad = ctx.createLinearGradient(0, -v.shieldR, 0, v.shieldR);
        grad.addColorStop(0, '#9b7dff');
        grad.addColorStop(1, '#2fd4ff');

        ctx.strokeStyle = grad;
        ctx.globalAlpha = 0.95;
        ctx.lineWidth = thick;
        ctx.beginPath();
        ctx.arc(0, 0, v.shieldR, start, end);
        ctx.stroke();

        // bright leading edge on the middle segment
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = 'rgba(214, 250, 255, 0.55)';
        ctx.lineWidth = Math.max(1.5, thick * 0.12);
        ctx.beginPath();
        ctx.arc(0, 0, v.shieldR + thick * 0.42, start + 0.01, end - 0.01);
        ctx.stroke();
      }

      // aiming stub pointing outward from the centre of the shield
      ctx.globalAlpha = 0.35 + 0.1 * Math.sin(now * 6);
      ctx.strokeStyle = C.shield;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(v.shieldR + thick, 0);
      ctx.lineTo(v.shieldR + thick + v.R * 0.06, 0);
      ctx.stroke();
      ctx.restore();
    },

    drawEnemies: function (ctx, game, now) {
      var v = game.view;
      for (var i = 0; i < game.enemies.length; i++) {
        var e = game.enemies[i];
        var sides = e.def.sides;
        var size = e.size;
        var color = e.def.color;

        ctx.save();
        ctx.translate(e.x, e.y);

        // telegraph line while charging
        if (e.charging) {
          var t = U.clamp(e.charge / e.def.charge, 0, 1);
          ctx.save();
          ctx.globalAlpha = 0.1 + t * 0.35;
          ctx.strokeStyle = color;
          ctx.lineWidth = 1 + t * 2;
          ctx.setLineDash([6, 7]);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(v.cx - e.x, v.cy - e.y);
          ctx.stroke();
          ctx.restore();
        }

        ctx.rotate(e.rot);
        ctx.shadowColor = color;
        ctx.shadowBlur = e.charging ? 18 + 12 * (e.charge / e.def.charge) : 10;

        var bodyGrad = ctx.createRadialGradient(0, 0, size * 0.2, 0, 0, size * 1.2);
        bodyGrad.addColorStop(0, e.flash > 0 ? '#ffffff' : 'rgba(255,255,255,0.9)');
        bodyGrad.addColorStop(0.45, color);
        bodyGrad.addColorStop(1, 'rgba(20, 8, 30, 0.9)');

        ctx.beginPath();
        for (var s = 0; s < sides; s++) {
          var a = (s / sides) * U.TAU - Math.PI / 2;
          var x = Math.cos(a) * size;
          var y = Math.sin(a) * size;
          if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = bodyGrad;
        ctx.fill();
        ctx.strokeStyle = e.flash > 0 ? '#ffffff' : color;
        ctx.lineWidth = 2;
        ctx.stroke();

        // charge ring
        if (e.charging) {
          var p = U.clamp(e.charge / e.def.charge, 0, 1);
          ctx.beginPath();
          ctx.arc(0, 0, size * 1.55, -Math.PI / 2, -Math.PI / 2 + p * U.TAU);
          ctx.strokeStyle = 'rgba(255,255,255,0.85)';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.restore();

        // hp pips for tough enemies
        if (e.maxHp > 1) {
          for (var p2 = 0; p2 < e.maxHp; p2++) {
            ctx.beginPath();
            ctx.fillStyle = p2 < e.hp ? color : 'rgba(255,255,255,0.16)';
            ctx.arc(e.x - (e.maxHp - 1) * 5 + p2 * 10, e.y + e.size + 12, 2.6, 0, U.TAU);
            ctx.fill();
          }
        }
      }
    },

    drawShots: function (ctx, game) {
      var v = game.view;
      ctx.save();
      ctx.lineCap = 'round';
      for (var i = 0; i < game.shots.length; i++) {
        var s = game.shots[i];
        var color = s.friendly ? C.friendly : C.hostile;
        var core = s.friendly ? '#e9ffff' : C.hostileCore;

        // trail
        if (s.trail.length >= 4) {
          ctx.beginPath();
          ctx.moveTo(s.trail[0], s.trail[1]);
          for (var t = 2; t < s.trail.length; t += 2) {
            ctx.lineTo(s.trail[t], s.trail[t + 1]);
          }
          ctx.strokeStyle = color;
          ctx.globalAlpha = 0.35;
          ctx.lineWidth = s.r * 1.1;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        var g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 2.6);
        g.addColorStop(0, core);
        g.addColorStop(0.35, color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * 2.6, 0, U.TAU);
        ctx.fill();

        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * 0.72, 0, U.TAU);
        ctx.fill();
      }
      ctx.restore();
    },

    drawParticles: function (ctx, game) {
      ctx.save();
      for (var i = 0; i < game.particles.length; i++) {
        var p = game.particles[i];
        var a = U.clamp(p.life / p.max, 0, 1);
        ctx.globalAlpha = a;
        if (p.ring) {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.ringW * a;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.ringR, 0, U.TAU);
          ctx.stroke();
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * a, 0, U.TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    },

    drawHud: function (ctx, game, now) {
      var v = game.view;
      var s = v.scale;
      var pad = 18 * s;

      ctx.save();
      ctx.textBaseline = 'top';

      // score
      ctx.font = this.font(12 * s);
      ctx.fillStyle = C.dim;
      ctx.fillText('SCORE', pad, pad);
      ctx.font = this.font(30 * s);
      ctx.fillStyle = C.text;
      ctx.fillText(String(game.score), pad, pad + 15 * s);

      // chain multiplier
      if (game.chain >= 4) {
        var mult = game.multiplier();
        ctx.font = this.font(16 * s);
        ctx.fillStyle = C.shield;
        ctx.fillText('x' + mult + ' CHAIN', pad, pad + 50 * s);
      }

      // hearts
      var hy = pad + (game.chain >= 4 ? 78 * s : 56 * s);
      for (var i = 0; i < CFG.MAX_HEARTS; i++) {
        var cx = pad + 8 * s + i * 22 * s;
        var filled = i < game.hearts;
        ctx.beginPath();
        ctx.moveTo(cx, hy - 6 * s);
        ctx.lineTo(cx + 7 * s, hy);
        ctx.lineTo(cx, hy + 6 * s);
        ctx.lineTo(cx - 7 * s, hy);
        ctx.closePath();
        if (filled) {
          ctx.fillStyle = game.hearts === 1 ? '#ff6b7a' : C.core;
          ctx.shadowColor = ctx.fillStyle;
          ctx.shadowBlur = 10;
          ctx.fill();
          ctx.shadowBlur = 0;
        } else {
          ctx.strokeStyle = 'rgba(160, 200, 240, 0.3)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      // wave
      ctx.textAlign = 'center';
      ctx.font = this.font(13 * s);
      ctx.fillStyle = C.dim;
      ctx.fillText('WAVE', v.cx, pad);
      ctx.font = this.font(25 * s);
      ctx.fillStyle = C.text;
      ctx.fillText(String(game.wave), v.cx, pad + 14 * s);
      ctx.textAlign = 'left';

      // surge meter (bottom left)
      var mw = 150 * s, mh = 9 * s;
      var mx = pad, my = v.h - pad - mh - 16 * s;
      ctx.font = this.font(10 * s);
      ctx.fillStyle = game.surge >= 1 ? C.surge : C.dim;
      ctx.fillText(game.surge >= 1 ? 'SURGE READY' : 'SURGE', mx, my - 14 * s);

      ctx.fillStyle = 'rgba(120, 180, 230, 0.18)';
      this.roundRect(ctx, mx, my, mw, mh, mh / 2);
      ctx.fill();

      var fillW = Math.max(mh, mw * U.clamp(game.surge, 0, 1));
      var sg = ctx.createLinearGradient(mx, 0, mx + mw, 0);
      sg.addColorStop(0, C.shield);
      sg.addColorStop(1, C.surge);
      ctx.fillStyle = sg;
      if (game.surge >= 1) {
        ctx.shadowColor = C.surge;
        ctx.shadowBlur = 14 + 8 * Math.sin(now * 8);
      }
      this.roundRect(ctx, mx, my, fillW, mh, mh / 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.restore();
    },

    roundRect: function (ctx, x, y, w, h, r) {
      var rr = Math.min(r, h / 2, w / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.lineTo(x + w - rr, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
      ctx.lineTo(x + w, y + h - rr);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      ctx.lineTo(x + rr, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
      ctx.lineTo(x, y + rr);
      ctx.quadraticCurveTo(x, y, x + rr, y);
      ctx.closePath();
    },

    drawOverlays: function (ctx, game, now) {
      var v = game.view;
      var s = v.scale;

      // wave banner
      if (game.banner.t > 0) {
        var t = game.banner.t;
        var alpha = t > 1.3 ? (1.6 - t) / 0.3 : Math.min(1, t / 0.5);
        ctx.save();
        ctx.globalAlpha = U.clamp(alpha, 0, 1);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = this.font(38 * s);
        ctx.fillStyle = C.text;
        ctx.shadowColor = 'rgba(99, 226, 255, 0.8)';
        ctx.shadowBlur = 22;
        ctx.fillText(game.banner.text, v.cx, v.cy - v.R * 0.52);
        if (game.banner.sub) {
          ctx.font = this.font(15 * s);
          ctx.fillStyle = C.shield;
          ctx.shadowBlur = 12;
          ctx.fillText(game.banner.sub, v.cx, v.cy - v.R * 0.52 + 30 * s);
        }
        ctx.restore();
      }

      // onboarding hint
      if (game.hintT > 0 && game.mode === 'playing') {
        var ha = U.clamp(game.hintT / 1.2, 0, 1);
        ctx.save();
        ctx.globalAlpha = ha * 0.9;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = this.font(14 * s);
        ctx.fillStyle = C.text;
        var line1 = this.touchDevice ? 'DRAG TO AIM THE SHIELD' : 'MOVE THE POINTER TO AIM THE SHIELD';
        ctx.fillText(line1, v.cx, v.h - 74 * s);
        ctx.fillStyle = C.dim;
        ctx.font = this.font(11.5 * s);
        ctx.fillText('YOU HAVE NO WEAPON — DEFLECT THEIR SHOTS BACK AT THEM', v.cx, v.h - 52 * s);
        ctx.restore();
      }

      if (game.mode === 'paused') {
        this.dimScreen(ctx, v, 0.62);
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = this.font(34 * s);
        ctx.fillStyle = C.text;
        ctx.fillText('PAUSED', v.cx, v.cy - 10 * s);
        ctx.font = this.font(13 * s);
        ctx.fillStyle = C.dim;
        ctx.fillText(this.touchDevice ? 'TAP TO RESUME' : 'PRESS P TO RESUME', v.cx, v.cy + 26 * s);
        ctx.restore();
      }

      if (game.mode === 'over') {
        this.dimScreen(ctx, v, 0.7);
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.font = this.font(13 * s);
        ctx.fillStyle = C.hostile;
        ctx.fillText('CORE BREACHED', v.cx, v.cy - v.R * 0.34);

        ctx.font = this.font(46 * s);
        ctx.fillStyle = C.text;
        ctx.shadowColor = 'rgba(99, 226, 255, 0.7)';
        ctx.shadowBlur = 18;
        ctx.fillText(String(game.score), v.cx, v.cy - v.R * 0.1);
        ctx.shadowBlur = 0;

        ctx.font = this.font(12 * s);
        ctx.fillStyle = C.dim;
        ctx.fillText('SCORE', v.cx, v.cy - v.R * 0.1 - 34 * s);

        ctx.font = this.font(14 * s);
        ctx.fillStyle = C.shield;
        ctx.fillText('WAVE ' + game.wave + '   ·   BEST ' + game.best, v.cx, v.cy + v.R * 0.06);

        var pulse = 0.65 + 0.35 * Math.sin(now * 4);
        ctx.globalAlpha = pulse;
        ctx.font = this.font(16 * s);
        ctx.fillStyle = C.text;
        ctx.fillText(this.touchDevice ? 'TAP TO PLAY AGAIN' : 'CLICK OR PRESS SPACE TO PLAY AGAIN', v.cx, v.cy + v.R * 0.26);
        ctx.restore();
      }
    },

    dimScreen: function (ctx, v, alpha) {
      ctx.save();
      ctx.fillStyle = 'rgba(3, 6, 14, ' + alpha + ')';
      ctx.fillRect(0, 0, v.w, v.h);
      ctx.restore();
    },

    touchDevice: false
  };

  PL.Render = Render;
})(window);
