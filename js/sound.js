/* ===========================================================================
 * sound.js  —  synthesized sound effects & weather ambience (WebAudio,
 * no audio files, fully offline). The world queues named cues ('boom',
 * 'crack', 'rumble'...); main.js drains them each frame into Sound.play().
 * Ambience (rain/wind noise loops) follows the live weather timers.
 * In headless environments (tests) every call is a safe no-op.
 * ========================================================================= */
(function (global) {
  'use strict';

  var AC = global.AudioContext || global.webkitAudioContext || null;

  var Sound = {
    ctx: null,
    master: null,
    noiseBuf: null,
    ambRain: null,
    ambWind: null,
    muted: false,
    _ambT: 0,

    ensure: function () {
      if (this.ctx || !AC) return;
      try {
        this.ctx = new AC();
      } catch (e) { this.ctx = null; return; }
      var c = this.ctx;
      this.master = c.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(c.destination);
      // 1s of white noise, reused by every noise-based sound + ambience
      var len = c.sampleRate;
      this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
      var d = this.noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      // looping ambience sources (gain 0 until weather calls for them)
      this.ambRain = this._loop(900, 'lowpass', 0.5);
      this.ambWind = this._loop(420, 'bandpass', 0.8);
    },

    _loop: function (freq, type, q) {
      var c = this.ctx;
      var src = c.createBufferSource();
      src.buffer = this.noiseBuf; src.loop = true;
      var f = c.createBiquadFilter();
      f.type = type; f.frequency.value = freq; if (q) f.Q.value = q;
      var g = c.createGain(); g.gain.value = 0;
      src.connect(f); f.connect(g); g.connect(this.master);
      src.start();
      return g;
    },

    resume: function () {
      this.ensure();
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    },

    setMuted: function (m) {
      this.muted = !!m;
      if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
      return this.muted;
    },

    _tone: function (f0, f1, dur, type, vol, delay) {
      if (!this.ctx) return;
      var t0 = this.ctx.currentTime + (delay || 0);
      var o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(Math.max(20, f0), t0);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      o.connect(g); g.connect(this.master);
      o.start(t0); o.stop(t0 + dur + 0.05);
    },

    _noise: function (dur, freq, vol, type, delay, q) {
      if (!this.ctx) return;
      var t0 = this.ctx.currentTime + (delay || 0);
      var src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf; src.loop = true;
      var f = this.ctx.createBiquadFilter();
      f.type = type || 'lowpass'; f.frequency.value = freq;
      if (q) f.Q.value = q;
      var g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(this.master);
      src.start(t0, Math.random() * 0.5);
      src.stop(t0 + dur + 0.05);
    },

    play: function (name) {
      if (this.muted || !AC) return;
      this.ensure();
      if (!this.ctx) return;
      if (this.ctx.state === 'suspended') this.ctx.resume();
      switch (name) {
        case 'pop':
          this._tone(540, 170, 0.13, 'sine', 0.32);
          this._noise(0.06, 3000, 0.07, 'highpass');
          break;
        case 'chime':
          this._tone(880, 880, 0.5, 'sine', 0.2);
          this._tone(1318, 1318, 0.7, 'sine', 0.15, 0.09);
          this._tone(1760, 1760, 0.85, 'sine', 0.07, 0.18);
          break;
        case 'boom':
          this._tone(95, 28, 0.8, 'sine', 0.9);
          this._noise(0.7, 320, 0.75);
          this._noise(0.25, 1800, 0.22, 'highpass');
          break;
        case 'crack':
          this._noise(0.16, 2500, 0.65, 'highpass');
          this._tone(1500, 180, 0.09, 'square', 0.16);
          this._noise(0.5, 700, 0.28, 'lowpass', 0.03);
          break;
        case 'rumble':
          this._tone(48, 30, 1.4, 'sine', 0.8);
          this._noise(1.3, 110, 0.65);
          break;
        case 'whoosh':
          this._noise(0.7, 500, 0.28, 'bandpass', 0, 1.2);
          this._noise(0.7, 1100, 0.2, 'bandpass', 0.15, 1.2);
          break;
        case 'sparkle':
          this._tone(1900, 2700, 0.14, 'sine', 0.13);
          this._tone(2400, 3200, 0.12, 'sine', 0.09, 0.07);
          this._noise(0.08, 4000, 0.05, 'highpass');
          break;
        case 'splash':
          this._noise(0.4, 900, 0.28, 'bandpass', 0, 0.8);
          this._noise(0.25, 2400, 0.1, 'highpass', 0.05);
          break;
        case 'grow':
          this._tone(110, 430, 0.55, 'triangle', 0.28);
          this._noise(0.5, 300, 0.14);
          break;
      }
    },

    update: function (w) {
      if (!this.ctx || !this.ambRain || !w) return;
      var now = this.ctx.currentTime;
      if (now - this._ambT < 0.25) return;
      this._ambT = now;
      var rain = (w.stormT > 0 ? 0.16 : w.rainT > 0 ? 0.1 : 0) + (w.snowT > 0 ? 0.025 : 0);
      var wind = w.windT > 0 ? Math.min(0.2, 0.04 + 0.018 * (w.windStrength || 2)) : 0;
      if (w.tornadoT > 0) wind = Math.max(wind, 0.18);
      this.ambRain.gain.setTargetAtTime(rain, now, 0.6);
      this.ambWind.gain.setTargetAtTime(wind, now, 0.6);
    }
  };

  (global.Game = global.Game || {}).Sound = Sound;
})(window);
