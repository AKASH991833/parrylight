/* Parrylight — procedural audio (no sound files, all synthesised at runtime) */
(function (global) {
  'use strict';

  var PL = global.PL = global.PL || {};
  var U = PL.Util;

  var Audio = {
    ctx: null,
    master: null,
    musicGain: null,
    sfxGain: null,
    muted: U.Storage.get('pl.muted', '0') === '1',
    started: false,
    _musicTimer: 0,
    _step: 0,
    _pad: null,

    init: function () {
      if (this.started) return;
      var Ctx = global.AudioContext || global.webkitAudioContext;
      if (!Ctx) return;
      try {
        this.ctx = new Ctx();
      } catch (e) {
        return;
      }
      this.started = true;
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      this.master.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.85;
      this.sfxGain.connect(this.master);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.16;
      this.musicGain.connect(this.master);

      this.startPad();
    },

    resume: function () {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    },

    setMuted: function (muted) {
      this.muted = muted;
      U.Storage.set('pl.muted', muted ? '1' : '0');
      if (this.master && this.ctx) {
        this.master.gain.cancelScheduledValues(this.ctx.currentTime);
        this.master.gain.linearRampToValueAtTime(muted ? 0 : 0.9, this.ctx.currentTime + 0.12);
      }
    },

    toggleMute: function () {
      this.setMuted(!this.muted);
      return this.muted;
    },

    tone: function (opts) {
      if (!this.ctx || this.muted) return;
      var ctx = this.ctx;
      var t = ctx.currentTime;
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = opts.type || 'sine';
      osc.frequency.setValueAtTime(opts.f0, t);
      if (opts.f1 !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.f1), t + opts.dur);
      }
      var peak = opts.vol === undefined ? 0.3 : opts.vol;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(peak, t + (opts.attack || 0.008));
      gain.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
      osc.connect(gain);
      gain.connect(opts.bus || this.sfxGain);
      osc.start(t);
      osc.stop(t + opts.dur + 0.02);
    },

    noise: function (opts) {
      if (!this.ctx || this.muted) return;
      var ctx = this.ctx;
      var dur = opts.dur || 0.25;
      var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = buffer.getChannelData(0);
      for (var i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      }
      var src = ctx.createBufferSource();
      src.buffer = buffer;
      var filter = ctx.createBiquadFilter();
      filter.type = opts.filter || 'bandpass';
      filter.frequency.value = opts.freq || 900;
      filter.Q.value = opts.q || 1.1;
      var gain = ctx.createGain();
      gain.gain.value = opts.vol === undefined ? 0.25 : opts.vol;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      src.start();
    },

    /* --- game sounds --- */
    deflect: function (chain) {
      var base = 780 + Math.min(chain, 14) * 42;
      this.tone({ type: 'triangle', f0: base, f1: base * 1.9, dur: 0.16, vol: 0.22 });
      this.tone({ type: 'sine', f0: base * 2, f1: base * 2.6, dur: 0.1, vol: 0.1 });
    },
    kill: function () {
      this.tone({ type: 'square', f0: 300, f1: 70, dur: 0.22, vol: 0.16 });
      this.noise({ dur: 0.28, freq: 1400, vol: 0.16 });
    },
    coreHit: function () {
      this.tone({ type: 'sawtooth', f0: 160, f1: 48, dur: 0.5, vol: 0.3 });
      this.noise({ dur: 0.4, freq: 260, filter: 'lowpass', vol: 0.3 });
    },
    surge: function () {
      this.tone({ type: 'sawtooth', f0: 180, f1: 1400, dur: 0.5, vol: 0.2 });
      this.tone({ type: 'sine', f0: 90, f1: 40, dur: 0.7, vol: 0.25 });
      this.noise({ dur: 0.55, freq: 2400, vol: 0.18 });
    },
    waveUp: function () {
      this.tone({ type: 'triangle', f0: 420, f1: 640, dur: 0.3, vol: 0.16 });
      this.tone({ type: 'sine', f0: 630, f1: 950, dur: 0.42, vol: 0.12 });
    },
    gameOver: function () {
      this.tone({ type: 'sine', f0: 320, f1: 90, dur: 1.1, vol: 0.25 });
      this.tone({ type: 'triangle', f0: 160, f1: 60, dur: 1.3, vol: 0.16 });
    },
    ui: function () {
      this.tone({ type: 'sine', f0: 620, f1: 780, dur: 0.09, vol: 0.12 });
    },

    /* --- ambient bed: slow detuned pad + sparse bell arpeggio --- */
    startPad: function () {
      if (!this.ctx) return;
      var ctx = this.ctx;
      var pad = ctx.createGain();
      pad.gain.value = 0.5;
      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 640;
      filter.Q.value = 0.6;
      pad.connect(filter);
      filter.connect(this.musicGain);

      var freqs = [55, 82.4, 110];
      for (var i = 0; i < freqs.length; i++) {
        var osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = freqs[i];
        osc.detune.value = (i - 1) * 7;
        var g = ctx.createGain();
        g.gain.value = 0.18 / (i + 1);
        osc.connect(g);
        g.connect(pad);
        osc.start();
      }

      var lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.055;
      var lfoGain = ctx.createGain();
      lfoGain.gain.value = 220;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();
      this._pad = pad;
    },

    tick: function (dt, intensity) {
      if (!this.ctx || this.muted) return;
      this._musicTimer -= dt;
      if (this._musicTimer > 0) return;
      var bpm = 76 + Math.min(intensity || 0, 12) * 1.6;
      this._musicTimer = 60 / bpm / 2;

      var scale = [0, 3, 5, 7, 10, 12, 15, 12, 10, 7, 5, 3];
      var note = scale[this._step % scale.length];
      this._step++;
      if (this._step % 4 === 0) {
        var freq = 220 * Math.pow(2, note / 12);
        this.tone({ type: 'sine', f0: freq, dur: 1.4, vol: 0.09, bus: this.musicGain, attack: 0.05 });
      }
    }
  };

  PL.Audio = Audio;
})(window);
