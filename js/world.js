/* ===========================================================================
 * world.js  —  The living 3D simulation (Roblox-style blocky world):
 *   - seeded heightmap terrain (hills, cliffs, a pond basin, a highest
 *     peak) on a grid that can GROW when the player asks for a bigger map
 *   - grid-cell fire & water ON the terrain (fire spreads cell-to-cell,
 *     water flows downhill into basins; where they meet -> steam clash)
 *   - entities in continuous 3D with instincts: wander, hunt catching
 *     prey, fleeing, swimming to water; flying earth beings settle on
 *     the highest peak; typing a lake digs a pond right there
 *   - ENVIRONMENT COMMANDS spoken like any word: earthquake (زلزله),
 *     rain (باران), snow (برف), storm (طوفان), wind (باد), fog (مه),
 *     flood (سیل), night/day (شب/روز), bigger map (نقشه بزرگ)
 * Terrain starts deterministic from a seed; earthquakes/ponds/expansion
 * are saved explicitly so shared worlds rebuild exactly.
 * ========================================================================= */
(function (global) {
  'use strict';

  var DEFAULT_CELLS = 48;
  var MAX_CELLS = 128;
  var CELL = 2;                     // world units per cell
  var FIRE_MAX = 200;               // ticks a fire cell lives (~3.3s at 60fps)

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  // Bilinear sample of a height array (gw x gz) at world coords (x,z).
  function sampleArr(arr, gw, gz, x, z) {
    var fx = clamp(x / CELL - 0.5, 0, gw - 1.001);
    var fz = clamp(z / CELL - 0.5, 0, gz - 1.001);
    var x0 = Math.floor(fx), z0 = Math.floor(fz);
    var x1 = Math.min(x0 + 1, gw - 1), z1 = Math.min(z0 + 1, gz - 1);
    var tx = fx - x0, tz = fz - z0;
    var h00 = arr[z0 * gw + x0], h10 = arr[z0 * gw + x1];
    var h01 = arr[z1 * gw + x0], h11 = arr[z1 * gw + x1];
    return (h00 * (1 - tx) + h10 * tx) * (1 - tz) + (h01 * (1 - tx) + h11 * tx) * tz;
  }

  function World(seed, cells) {
    this.GW = cells || DEFAULT_CELLS;
    this.GZ = this.GW;
    this.CELL = CELL;
    this.SIZE = this.GW * CELL;
    this.seed = (seed >>> 0) || ((Math.random() * 0xffffffff) >>> 0);
    var n = this.GW * this.GZ;
    this.heights = new Float32Array(n);
    this.fire = new Uint8Array(n);
    this.water = new Uint8Array(n);
    this.entities = [];
    this.particles = [];
    this.idCounter = 1;
    this.spawnHistory = [];
    this.time = 0;
    this.peak = { x: this.SIZE / 2, z: this.SIZE / 2, h: 0 };
    this.basin = { x: this.SIZE / 2, z: this.SIZE / 2 };
    this.lowCells = [];
    // weather / environment state
    this.rainT = 0; this.snowT = 0; this.stormT = 0; this.fogT = 0;
    this.windT = 0; this.windAngle = 0.8; this.windStrength = 0;
    this.shakeT = 0; this.shakeAmp = 0;
    this.isNight = false;
    this.lightning = 0; this.stormCd = 2; this.rainAcc = 0;
    this.rainbowT = 0; this.auroraT = 0; this.eclipseT = 0;
    this.tornadoT = 0; this.tornadoPower = 1; this.tornadoX = 0; this.tornadoZ = 0;
    this.hailT = 0; this.hailX = 0; this.hailZ = 0; this.fxQueue = [];
    this.soundQueue = [];
    this.generateTerrain();
  }

  World.prototype.idx = function (gx, gz) { return gz * this.GW + gx; };
  World.prototype.cellOf = function (x, z) {
    return {
      gx: clamp(Math.floor(x / CELL), 0, this.GW - 1),
      gz: clamp(Math.floor(z / CELL), 0, this.GZ - 1)
    };
  };
  World.prototype.cellCenter = function (gx, gz) {
    return { x: (gx + 0.5) * CELL, z: (gz + 0.5) * CELL };
  };
  World.prototype.heightAt = function (x, z) {
    return sampleArr(this.heights, this.GW, this.GZ, x, z);
  };
  World.prototype.surfaceAt = function (x) { return this.heightAt(x, this.SIZE / 2); };

  World.prototype.generateTerrain = function () {
    var rng = mulberry32(this.seed);
    var GW = this.GW, GZ = this.GZ, SIZE = this.SIZE;
    this.fire.fill(0); this.water.fill(0);
    this.entities.length = 0; this.particles.length = 0; this.spawnHistory.length = 0;

    var ctrl = [], NC = 6, i;
    for (i = 0; i < NC * NC; i++) ctrl[i] = rng();
    function noiseAt(u, v) {
      var f0 = u * (NC - 1), f1 = v * (NC - 1);
      var a = Math.floor(f0), b = Math.floor(f1);
      var a1 = Math.min(a + 1, NC - 1), b1 = Math.min(b + 1, NC - 1);
      var tu = f0 - a, tv = f1 - b;
      tu = tu * tu * (3 - 2 * tu); tv = tv * tv * (3 - 2 * tv);
      var v00 = ctrl[b * NC + a], v10 = ctrl[b * NC + a1], v01 = ctrl[b1 * NC + a], v11 = ctrl[b1 * NC + a1];
      return (v00 * (1 - tu) + v10 * tu) * (1 - tv) + (v01 * (1 - tu) + v11 * tu) * tv;
    }

    var bumps = [];
    for (i = 0; i < 3; i++) {
      bumps.push({ x: 10 + rng() * (SIZE - 20), z: 10 + rng() * (SIZE - 20), r: 7 + rng() * 5, amp: 3.2 + rng() * 2.6 });
    }
    var basin = { x: 10 + rng() * (SIZE - 20), z: 10 + rng() * (SIZE - 20), r: 9 };

    for (var gz = 0; gz < GZ; gz++) {
      for (var gx = 0; gx < GW; gx++) {
        var c = this.cellCenter(gx, gz);
        var h = 2.4 + noiseAt(gx / (GW - 1), gz / (GZ - 1)) * 3.4;
        for (i = 0; i < bumps.length; i++) {
          var bp = bumps[i];
          var d = Math.hypot(c.x - bp.x, c.z - bp.z);
          if (d < bp.r) { var f = 1 - d / bp.r; h += bp.amp * f * f * (3 - 2 * f); }
        }
        var db = Math.hypot(c.x - basin.x, c.z - basin.z);
        if (db < basin.r) { var fb = 1 - db / basin.r; h -= 2.0 * fb * fb; }
        this.heights[this.idx(gx, gz)] = clamp(h, 0.9, 11.5);
      }
    }
    this.basin = { x: (Math.floor(basin.x / CELL) + 0.5) * CELL, z: (Math.floor(basin.z / CELL) + 0.5) * CELL };
    this.recomputePeaks();
  };

  World.prototype.recomputePeaks = function () {
    var GW = this.GW, i;
    var peakH = -1, peakI = 0;
    var sorted = [];
    for (i = 0; i < this.heights.length; i++) {
      sorted.push(i);
      if (this.heights[i] > peakH) { peakH = this.heights[i]; peakI = i; }
    }
    var pc = this.cellCenter(peakI % GW, Math.floor(peakI / GW));
    this.peak = { x: pc.x, z: pc.z, h: peakH };
    var self = this;
    sorted.sort(function (a, b) { return self.heights[a] - self.heights[b]; });
    this.lowCells = sorted.slice(0, 14).map(function (id) {
      var cc = self.cellCenter(id % GW, Math.floor(id / GW));
      return { x: cc.x, z: cc.z };
    });
  };

  // ---- environment commands ---------------------------------------------------
  World.prototype.clearWeather = function () {
    this.rainT = 0; this.snowT = 0; this.stormT = 0; this.fogT = 0; this.windT = 0;
  };
  World.prototype.startRain = function (dur) {
    this.rainT = Math.max(this.rainT, dur);
    this.flashAt(this.SIZE / 2, 14, this.SIZE / 2, 4);
  };
  World.prototype.startSnow = function (dur) {
    this.snowT = Math.max(this.snowT, dur);
    this.flashAt(this.SIZE / 2, 14, this.SIZE / 2, 4);
  };
  World.prototype.startFog = function (dur) {
    this.fogT = Math.max(this.fogT, dur);
  };
  World.prototype.startWind = function (dur, strength) {
    this.windT = Math.max(this.windT, dur);
    this.windAngle = Math.random() * Math.PI * 2;
    this.windStrength = strength || 2.6;
  };
  World.prototype.startStorm = function (dur) {
    this.stormT = Math.max(this.stormT, dur);
    this.rainT = Math.max(this.rainT, dur);
    this.startWind(dur, 5.2);
    this.stormCd = Math.min(this.stormCd, 0.8);
  };
  World.prototype.weatherLabel = function () {
    var parts = [];
    if (this.stormT > 0) parts.push('stormy');
    else if (this.rainT > 0) parts.push('raining');
    if (this.snowT > 0) parts.push('snowing');
    if (this.windT > 0 && this.stormT <= 0) parts.push('windy');
    if (this.fogT > 0) parts.push('foggy');
    if (this.tornadoT > 0) parts.push('tornado');
    if (this.hailT > 0) parts.push('hailing');
    if (this.rainbowT > 0) parts.push('rainbow');
    if (this.auroraT > 0) parts.push('aurora');
    if (this.eclipseT > 0) parts.push('eclipse');
    if (this.isNight) parts.push('night');
    return parts.length ? ' · ' + parts.join(' · ') : '';
  };

  World.prototype.earthquake = function (power) {
    power = power || 1;
    this.cue('rumble');
    this.shakeT = 1.8;
    this.shakeAmp = 2.3 * power;
    var epis = [], i;
    for (i = 0; i < 3; i++) {
      epis.push({ x: 8 + Math.random() * (this.SIZE - 16), z: 8 + Math.random() * (this.SIZE - 16),
                  r: 12 + Math.random() * 16, amp: (Math.random() - 0.5) * 2.6 * power });
    }
    for (var gz = 0; gz < this.GZ; gz++) {
      for (var gx = 0; gx < this.GW; gx++) {
        var c = this.cellCenter(gx, gz);
        var dh = 0;
        for (i = 0; i < epis.length; i++) {
          var ep = epis[i];
          var d = Math.hypot(c.x - ep.x, c.z - ep.z);
          if (d < ep.r) { var f = 1 - d / ep.r; dh += ep.amp * f * f; }
        }
        var id = this.idx(gx, gz);
        this.heights[id] = clamp(this.heights[id] + dh, 0.6, 13);
      }
    }
    this.recomputePeaks();
    for (i = 0; i < 44; i++) {
      var px = 3 + Math.random() * (this.SIZE - 6), pz = 3 + Math.random() * (this.SIZE - 6);
      this.particles.push({ x: px, y: this.heightAt(px, pz) + 1 + Math.random() * 2, z: pz,
                            vx: (Math.random() - 0.5) * 2, vy: 1 + Math.random() * 1.6, vz: (Math.random() - 0.5) * 2,
                            life: 42, max: 42, type: 'dust', r: 1 + Math.random() });
    }
    for (i = 0; i < this.entities.length; i++) {
      var e = this.entities[i];
      if (e.locomotion === 'grounded' || e.locomotion === 'flying') e.heading += (Math.random() - 0.5) * 1.6;
    }
    this.flashAt(epis[0].x, this.heightAt(epis[0].x, epis[0].z) + 2, epis[0].z, 5);
  };

  // Dig a pond bowl at (x,z) and fill it with water.
  World.prototype.makePond = function (x, z, rCells, fill) {
    var R = rCells * CELL;
    var minH = Infinity, gx, gz, id;
    var gx0 = clamp(Math.floor((x - R) / CELL), 0, this.GW - 1), gx1 = clamp(Math.floor((x + R) / CELL), 0, this.GW - 1);
    var gz0 = clamp(Math.floor((z - R) / CELL), 0, this.GZ - 1), gz1 = clamp(Math.floor((z + R) / CELL), 0, this.GZ - 1);
    for (gz = gz0; gz <= gz1; gz++) for (gx = gx0; gx <= gx1; gx++) {
      var c = this.cellCenter(gx, gz);
      if (Math.hypot(c.x - x, c.z - z) < R) minH = Math.min(minH, this.heights[this.idx(gx, gz)]);
    }
    if (!isFinite(minH)) minH = 3;
    var targetH = Math.max(0.8, minH - 1.5);
    for (gz = gz0; gz <= gz1; gz++) for (gx = gx0; gx <= gx1; gx++) {
      var c2 = this.cellCenter(gx, gz);
      var d = Math.hypot(c2.x - x, c2.z - z);
      if (d >= R) continue;
      var f = 1 - d / R;
      var w = f * f * (3 - 2 * f);
      id = this.idx(gx, gz);
      this.heights[id] = this.heights[id] * (1 - w) + targetH * w;
      if (d < R * 0.72) this.water[id] = Math.max(this.water[id], fill);
      else this.water[id] = Math.max(this.water[id], Math.max(1, fill - 1));
    }
    this.recomputePeaks();
    this.cue('splash');
    this.flashAt(x, this.heightAt(x, z) + 2, z, 4);
    for (var i = 0; i < 10; i++) {
      this.particles.push({ x: x + (Math.random() - 0.5) * R, y: this.heightAt(x, z) + 1.5, z: z + (Math.random() - 0.5) * R,
                            vx: 0, vy: 2 + Math.random() * 2, vz: 0, life: 26, max: 26, type: 'steam', r: 0.9 });
    }
  };

  World.prototype.flood = function () {
    this.makePond(this.basin.x, this.basin.z, 6, 4);
    for (var i = 0; i < this.lowCells.length; i++) {
      var c = this.cellOf(this.lowCells[i].x, this.lowCells[i].z);
      var id = this.idx(c.gx, c.gz);
      this.water[id] = Math.min(4, this.water[id] + 2);
    }
    this.startRain(10);
  };

  // Grow the world grid, resampling terrain & scaling everything up.
  World.prototype.expandMap = function () {
    if (this.GW >= MAX_CELLS) return false;
    var oldGW = this.GW, oldGZ = this.GZ, oldSize = this.SIZE;
    var oldH = this.heights, oldFire = this.fire, oldWater = this.water;
    var newGW = Math.min(MAX_CELLS, oldGW + 16);
    var newSize = newGW * CELL;
    var ratio = newSize / oldSize;
    var nH = new Float32Array(newGW * newGW);
    var nF = new Uint8Array(newGW * newGW);
    var nW = new Uint8Array(newGW * newGW);
    for (var gz = 0; gz < newGW; gz++) {
      for (var gx = 0; gx < newGW; gx++) {
        var wx = (gx + 0.5) * CELL, wz = (gz + 0.5) * CELL;
        var oh = sampleArr(oldH, oldGW, oldGZ, wx / ratio, wz / ratio);
        var detail = Math.sin(wx * 0.33 + (this.seed % 7)) * Math.cos(wz * 0.29) * 0.3 + Math.sin((wx + wz) * 0.11) * 0.35;
        var ni = gz * newGW + gx;
        nH[ni] = clamp(oh + detail, 0.7, 12.5);
        var ogx = clamp(Math.floor((wx / ratio) / CELL), 0, oldGW - 1);
        var ogz = clamp(Math.floor((wz / ratio) / CELL), 0, oldGZ - 1);
        var oi = ogz * oldGW + ogx;
        nF[ni] = oldFire[oi]; nW[ni] = oldWater[oi];
      }
    }
    this.GW = newGW; this.GZ = newGW; this.SIZE = newSize;
    this.heights = nH; this.fire = nF; this.water = nW;
    this.basin = { x: this.basin.x * ratio, z: this.basin.z * ratio };
    for (var i = 0; i < this.entities.length; i++) {
      var e = this.entities[i];
      e.x *= ratio; e.z *= ratio; e.targetX *= ratio; e.targetZ *= ratio;
    }
    this.particles.length = 0;
    this.spawnHistory.length = 0;
    this.cue('grow');
    this.recomputePeaks();
    return true;
  };


  // ---- events: everything summonable (explosions, meteors, parties,
  // tornadoes, tsunamis, sky wonders...) built from particles, terrain,
  // weather and timed sky states. describeEvent() picks the kind;
  // applyEvent() makes it happen. ------------------------------------------
  // Sound cues: the world narrates events; main.js plays them (sound.js).
  World.prototype.cue = function (name) { if (this.soundQueue.length < 32) this.soundQueue.push(name); };
  World.prototype.drainSounds = function () { var q = this.soundQueue; this.soundQueue = []; return q; };

  World.prototype.burst = function (x, y, z, n, type, speed, life, colors, r, upBias) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = speed * (0.25 + Math.random() * 0.95);
      this.particles.push({
        x: x, y: y, z: z,
        vx: Math.cos(a) * sp,
        vy: (Math.random() - 0.5) * speed * 2 + (upBias || 0),
        vz: Math.sin(a) * sp,
        life: life * (0.5 + Math.random() * 0.9), max: life, type: type,
        r: (r || 0.3) * (0.6 + Math.random() * 0.9),
        color: colors && colors.length ? colors[(Math.random() * colors.length) | 0] : undefined
      });
    }
  };

  World.prototype.scheduleFx = function (delay, fn, args) {
    this.fxQueue.push({ at: this.time + delay, fn: fn, args: args || [] });
  };

  World.prototype.randomPoint = function (margin) {
    margin = margin || 8;
    return {
      x: margin + Math.random() * Math.max(1, this.SIZE - margin * 2),
      z: margin + Math.random() * Math.max(1, this.SIZE - margin * 2)
    };
  };

  World.prototype.igniteAt = function (x, z, rCells, prob) {
    var c = this.cellOf(x, z), changed = 0;
    var r = Math.ceil(rCells);
    for (var gz = c.gz - r; gz <= c.gz + r; gz++) {
      for (var gx = c.gx - r; gx <= c.gx + r; gx++) {
        if (gx < 0 || gx >= this.GW || gz < 0 || gz >= this.GZ) continue;
        var dx = gx - c.gx, dz = gz - c.gz;
        if (dx * dx + dz * dz > rCells * rCells) continue;
        if (Math.random() > (prob === undefined ? 1 : prob)) continue;
        var id = this.idx(gx, gz);
        if (!this.water[id] && !this.fire[id]) { this.fire[id] = FIRE_MAX; changed++; }
      }
    }
    return changed;
  };

  World.prototype.explodeAt = function (x, z, power) {
    power = Math.max(0.4, power || 1);
    var y = this.heightAt(x, z);
    var R = 4 + power * 3.2;
    this.cue('boom');
    this.flashAt(x, y + 2, z, 3 + power * 2.5);
    this.burst(x, y + 1.5, z, Math.round(26 * power), 'spark', 7 * power, 42, ['#ff9a3d', '#ffc93d', '#ff6a1a', '#ffffff'], 0.3, 3.5);
    this.burst(x, y + 1, z, Math.round(16 * power), 'dust', 4.5 * power, 62, ['#8a7a5f', '#6e6252', '#9c8a6d'], 1.25, 1.5);
    this.burst(x, y + 2.2, z, Math.round(10 * power), 'steam', 2.4 * power, 58, ['#cfd6dd', '#aeb8c2'], 1.7, 2.5);
    this.igniteAt(x, z, 1.6 + power * 1.7, 0.75);
    for (var i = this.entities.length - 1; i >= 0; i--) {
      var e = this.entities[i];
      if (e.locomotion === 'static') continue;
      var d = Math.hypot(e.x - x, e.z - z);
      if (d < R * 0.42 && e.size < 1.7) e.dead = true;
      else if (d < R) {
        var dd = Math.max(1, d);
        e.x = clamp(e.x + (e.x - x) / dd * 2.4, 1, this.SIZE - 1);
        e.z = clamp(e.z + (e.z - z) / dd * 2.4, 1, this.SIZE - 1);
        e.heading += (Math.random() - 0.5) * 2.6;
      }
    }
    this.shakeT = Math.max(this.shakeT, 0.5 + power * 0.3);
    this.shakeAmp = Math.max(this.shakeAmp, 0.4 + power * 0.4);
  };

  World.prototype.fireworkBurst = function (x, z, h, colors, power) {
    var y = this.heightAt(x, z) + h;
    if (Math.random() < 0.5) this.cue('sparkle');
    this.flashAt(x, y, z, 1.8 + power);
    this.burst(x, y, z, Math.round(30 * power), 'spark', 5.5 * power, 68, colors, 0.3, 0);
    if (power > 0.55) this.scheduleFx(0.5, 'fireworkBurst', [x, z, Math.max(6, h - 3.5), colors, power * 0.55]);
  };

  World.prototype.fireworks = function (power) {
    var c = this.randomPoint(10);
    var bursts = Math.round(3 + power * 3);
    var cols = [
      ['#ff5a5a', '#ffb03a', '#ffd83d'], ['#7fd4ff', '#3ec6e0', '#bfe9ff'],
      ['#ff8fc0', '#c77dff', '#ffd83d'], ['#7dff9a', '#3fa362', '#e8ffd8']
    ];
    for (var i = 0; i < bursts; i++) {
      var bx = clamp(c.x + (Math.random() - 0.5) * 28, 4, this.SIZE - 4);
      var bz = clamp(c.z + (Math.random() - 0.5) * 28, 4, this.SIZE - 4);
      this.scheduleFx(i * 0.55, 'fireworkBurst', [bx, bz, 12 + Math.random() * 7, cols[i % 4], power]);
    }
  };

  World.prototype.meteorStreak = function (x1, y1, z1, x2, y2, z2, power, step) {
    var f = step / 4;
    var px = x1 + (x2 - x1) * f, py = y1 + (y2 - y1) * f, pz = z1 + (z2 - z1) * f;
    this.burst(px, py, pz, 3, 'spark', 1.1, 24, ['#ffb03a', '#ffffff', '#ff8c1a'], 0.35, 0);
    this.burst(px, py, pz, 1, 'steam', 0.5, 32, ['#dfe6ee'], 1.2, 0);
    if (step < 4) {
      this.scheduleFx(0.09, 'meteorStreak', [x1, y1, z1, x2, y2, z2, power, step + 1]);
    } else {
      this.explodeAt(x2, z2, Math.max(0.6, power * 0.9));
      var c = this.cellOf(x2, z2), r = 1 + Math.round(power);
      for (var gz = c.gz - r; gz <= c.gz + r; gz++) {
        for (var gx = c.gx - r; gx <= c.gx + r; gx++) {
          if (gx < 0 || gx >= this.GW || gz < 0 || gz >= this.GZ) continue;
          var dx = gx - c.gx, dz = gz - c.gz;
          if (dx * dx + dz * dz <= r * r) {
            var id = this.idx(gx, gz);
            this.heights[id] = Math.max(-1, this.heights[id] - 0.9);
          }
        }
      }
      this.recomputePeaks();
    }
  };

  World.prototype.meteor = function (power) {
    var t = this.randomPoint(10);
    var sx = clamp(t.x + 28, 4, this.SIZE - 4);
    var sz = clamp(t.z - 22, 4, this.SIZE - 4);
    var sy = this.heightAt(sx, sz) + 27;
    this.scheduleFx(0.05, 'meteorStreak', [sx, sy, sz, t.x, this.heightAt(t.x, t.z) + 1, t.z, power, 0]);
  };

  World.prototype.eruptBurst = function (x, z, power) {
    var y = this.heightAt(x, z);
    this.burst(x, y + 1, z, Math.round(20 * power), 'spark', 3.2, 72, ['#ff6a1a', '#ffb03a', '#ff3d00'], 0.35, 9);
    this.burst(x, y + 3, z, Math.round(8 * power), 'steam', 2, 82, ['#b9c0c9', '#9aa3ad'], 2, 4);
    this.burst(x, y + 1, z, Math.round(10 * power), 'dust', 3, 72, ['#8a7a5f', '#6e6252'], 1.6, 5);
    this.flashAt(x, y + 2, z, 2.5);
    if (Math.random() < 0.75) {
      this.igniteAt(x + (Math.random() - 0.5) * 7, z + (Math.random() - 0.5) * 7, 1.6, 0.8);
    }
  };

  World.prototype.eruption = function (power) {
    this.cue('rumble');
    var px = this.peak.x, pz = this.peak.z;
    for (var i = 0; i < 5; i++) this.scheduleFx(i * 0.4, 'eruptBurst', [px, pz, power]);
    var c = this.cellOf(px, pz);
    var id = this.idx(clamp(c.gx, 0, this.GW - 1), clamp(c.gz, 0, this.GZ - 1));
    this.heights[id] = Math.min(16, this.heights[id] + 0.6 * power);
    this.recomputePeaks();
    this.shakeT = Math.max(this.shakeT, 1.2);
    this.shakeAmp = Math.max(this.shakeAmp, 0.35 + power * 0.3);
  };

  World.prototype.confettiPop = function (x, z, cols) {
    var y = this.heightAt(x, z) + 4 + Math.random() * 2.5;
    this.burst(x, y, z, 22, 'confetti', 3.4, 115, cols, 0.35, 2.2);
    if (Math.random() < 0.35) this.cue('sparkle');
    this.flashAt(x, y, z, 1.3);
  };

  World.prototype.party = function (power) {
    var c = this.randomPoint(12);
    var cols = ['#ff5a5a', '#ffd83d', '#3ec6e0', '#7dff9a', '#ff8fc0', '#c77dff'];
    var n = Math.round(6 + power * 5);
    for (var i = 0; i < n; i++) {
      this.scheduleFx(i * 0.35, 'confettiPop',
        [c.x + (Math.random() - 0.5) * 18, c.z + (Math.random() - 0.5) * 18, cols]);
    }
    var V = (global.Game && global.Game.Vocab) || global.Vocab;
    if (V) {
      var guests = ['duck', 'bird', 'butterfly', 'bee', 'rabbit', 'frog'];
      var ng = Math.min(2 + Math.round(power * 2), 6);
      for (var g = 0; g < ng; g++) {
        var rec = V.get(guests[(Math.random() * guests.length) | 0], true);
        if (!rec || rec.material) continue;
        var gx = clamp(c.x + (Math.random() - 0.5) * 14, 2, this.SIZE - 2);
        var gz = clamp(c.z + (Math.random() - 0.5) * 14, 2, this.SIZE - 2);
        var ge = this.addEntity(rec, gx, gz, null);
        this.flashAt(ge.x, this.heightAt(ge.x, ge.z) + 2, ge.z, 2);
      }
    }
    this.flashAt(c.x, this.heightAt(c.x, c.z) + 3, c.z, 3);
  };

  World.prototype.tornado = function (power) {
    var c = this.randomPoint(14);
    this.tornadoX = c.x; this.tornadoZ = c.z;
    this.cue('whoosh');
    this.tornadoT = 7 * power;
    this.tornadoPower = power;
  };

  World.prototype.tsunami = function (power) {
    this.cue('whoosh');
    this.cue('splash');
    this.makePond(this.basin.x, this.basin.z, Math.round(6 + power * 4), 4);
    this.flood();
    var bx = this.basin.x, bz = this.basin.z;
    this.burst(bx, this.heightAt(bx, bz) + 2, bz, Math.round(26 * power), 'steam', 6, 55, ['#dfeef7', '#bfe4ff'], 1.6, 3);
    this.shakeT = Math.max(this.shakeT, 1);
    this.shakeAmp = Math.max(this.shakeAmp, 0.5 + power * 0.3);
  };

  World.prototype.lightningStrike = function (power) {
    var c = this.randomPoint(8);
    this.cue('crack');
    this.lightning = 1;
    var y = this.heightAt(c.x, c.z);
    this.flashAt(c.x, y + 4, c.z, 3 + power);
    this.burst(c.x, y + 1, c.z, Math.round(14 * power), 'spark', 5, 30, ['#ffffff', '#cfe4ff', '#ffd83d'], 0.3, 2);
    this.igniteAt(c.x, c.z, 1.2, 0.7);
    var best = null, bd = Infinity;
    for (var i = 0; i < this.entities.length; i++) {
      var e = this.entities[i];
      var d = Math.hypot(e.x - c.x, e.z - c.z);
      if (d < bd) { bd = d; best = e; }
    }
    if (best && bd < 5 && best.locomotion !== 'static') {
      best.dead = true;
      this.burst(best.x, best.y + 1, best.z, 16, 'spark', 4, 30, ['#ffffff', '#ffd83d'], 0.3, 2);
    } else if (best && bd < 12) {
      best.heading += (Math.random() - 0.5) * 3;
    }
    this.shakeT = Math.max(this.shakeT, 0.4);
    this.shakeAmp = Math.max(this.shakeAmp, 0.3);
  };

  World.prototype.wildfireSpot = function (x, z, power) {
    var px = clamp(x + (Math.random() - 0.5) * 16, 2, this.SIZE - 2);
    var pz = clamp(z + (Math.random() - 0.5) * 16, 2, this.SIZE - 2);
    this.igniteAt(px, pz, 1.5, 0.8);
    this.burst(px, this.heightAt(px, pz) + 1.5, pz, 10, 'spark', 3, 40, ['#ff9a3d', '#ffb03a'], 0.3, 3);
  };

  World.prototype.wildfire = function (power) {
    var c = this.randomPoint(10);
    this.igniteAt(c.x, c.z, 2 + power * 2.5, 0.85);
    this.startWind(6 * power, 1 + power);
    for (var i = 0; i < 4; i++) this.scheduleFx(i * 0.5, 'wildfireSpot', [c.x, c.z, power]);
  };

  World.prototype.drought = function (power) {
    for (var i = 0; i < this.water.length; i++) {
      if (this.water[i] > 0 && Math.random() < 0.35 + power * 0.25) this.water[i] = 0;
    }
    this.clearWeather();
    var c = this.randomPoint(10);
    this.burst(c.x, this.heightAt(c.x, c.z) + 1, c.z, 14, 'dust', 3, 60, ['#c9a876', '#a8763e'], 1.4, 1);
  };

  World.prototype.hail = function (power) {
    var c = this.randomPoint(12);
    this.hailX = c.x; this.hailZ = c.z;
    this.hailT = 6 * power;
  };

  World.prototype.rainbow = function (power) { this.rainbowT = 16 * power + 6; };
  World.prototype.aurora = function (power) { this.auroraT = 20 * power + 8; this.isNight = true; };
  World.prototype.eclipse = function (power) { this.eclipseT = 14 * power + 6; this.isNight = true; };

  World.prototype.applyEvent = function (kind, intensity) {
    var p = Math.max(0.4, intensity || 1);
    var msg = 'Something happens...';
    switch (kind) {
      case 'quake': this.earthquake(p); msg = p > 1.2 ? 'A mighty earthquake shakes the world!' : 'Earthquake! The ground trembles!'; break;
      case 'explosion': { var ep = this.randomPoint(9); this.explodeAt(ep.x, ep.z, p); msg = 'BOOM!'; break; }
      case 'eruption': this.eruption(p); msg = 'The volcano erupts!'; break;
      case 'fireworks': this.fireworks(p); msg = 'Fireworks light the sky!'; break;
      case 'meteor': this.meteor(p); msg = 'A meteor falls from the sky!'; break;
      case 'eclipse': this.eclipse(p); msg = 'The sun is eclipsed...'; break;
      case 'aurora': this.aurora(p); msg = 'Aurora dances in the sky!'; break;
      case 'party': this.party(p); msg = 'Let the party begin!'; break;
      case 'tornado': this.tornado(p); msg = 'A tornado tears through!'; break;
      case 'tsunami': this.tsunami(p); msg = 'A tsunami floods the land!'; break;
      case 'lightning': this.lightningStrike(p); msg = 'Lightning strikes!'; break;
      case 'wildfire': this.wildfire(p); msg = 'Wildfires rage!'; break;
      case 'drought': this.drought(p); msg = 'Drought dries the land...'; break;
      case 'hail': this.hail(p); msg = 'Hail falls from the sky!'; break;
      case 'rainbow': this.rainbow(p); msg = 'A rainbow arcs across the sky!'; break;
      case 'rain': this.startRain(18 * p); msg = 'Rain pours over the world!'; break;
      case 'snow': this.startSnow(22 * p); msg = 'Snow begins to fall...'; break;
      case 'storm': this.startStorm(25 * p); msg = 'A storm rolls in — thunder!'; break;
      case 'wind': this.startWind(12 * p, 1 + p * 1.8); msg = 'A wind sweeps across the land!'; break;
      case 'fog': this.startFog(20 * p); msg = 'Fog creeps over everything...'; break;
      case 'flood': this.flood(); msg = 'Flood! The low ground disappears underwater!'; break;
    }
    return { env: 'event:' + kind, msg: msg };
  };

  World.prototype.updateEventFx = function (dt) {
    for (var i = this.fxQueue.length - 1; i >= 0; i--) {
      var q = this.fxQueue[i];
      if (this.time >= q.at) {
        this.fxQueue.splice(i, 1);
        var fn = this[q.fn];
        if (fn) fn.apply(this, q.args);
      }
    }
    if (this.rainbowT > 0) this.rainbowT -= dt;
    if (this.auroraT > 0) this.auroraT -= dt;
    if (this.eclipseT > 0) this.eclipseT -= dt;
    if (this.hailT > 0) {
      this.hailT -= dt;
      for (var h = 0; h < 3; h++) {
        var hx = clamp(this.hailX + (Math.random() - 0.5) * 38, 2, this.SIZE - 2);
        var hz = clamp(this.hailZ + (Math.random() - 0.5) * 38, 2, this.SIZE - 2);
        this.particles.push({
          x: hx, y: this.heightAt(hx, hz) + 11 + Math.random() * 4, z: hz,
          vx: (Math.random() - 0.5) * 1.2, vy: -7, vz: (Math.random() - 0.5) * 1.2,
          life: 40, max: 40, type: 'spark', r: 0.22, color: '#eaf6ff'
        });
      }
    }
    if (this.tornadoT > 0) {
      this.tornadoT -= dt;
      var p = this.tornadoPower || 1;
      this.tornadoX += (Math.random() - 0.5) * 13 * dt * p + dt * 1.1;
      this.tornadoZ += (Math.random() - 0.5) * 13 * dt * p;
      this.tornadoX = clamp(this.tornadoX, 5, this.SIZE - 5);
      this.tornadoZ = clamp(this.tornadoZ, 5, this.SIZE - 5);
      var gy = this.heightAt(this.tornadoX, this.tornadoZ);
      for (var s = 0; s < 3; s++) {
        var aa = Math.random() * Math.PI * 2;
        var rr = 1.5 + Math.random() * 2.4 * p;
        this.particles.push({
          x: this.tornadoX + Math.cos(aa) * rr, y: gy + Math.random() * 7 * p,
          z: this.tornadoZ + Math.sin(aa) * rr,
          vx: -Math.sin(aa) * 6.5, vy: 2 + Math.random() * 2, vz: Math.cos(aa) * 6.5,
          life: 34, max: 34, type: 'dust', r: 1.1
        });
      }
      for (var j = 0; j < this.entities.length; j++) {
        var e = this.entities[j];
        if (e.locomotion === 'static') continue;
        var dx = this.tornadoX - e.x, dz = this.tornadoZ - e.z;
        var d2 = dx * dx + dz * dz;
        if (d2 < 64) {
          var d = Math.sqrt(d2) || 1;
          e.x = clamp(e.x + (dx / d) * dt * 4.5 + (-dz / d) * dt * 3, 1, this.SIZE - 1);
          e.z = clamp(e.z + (dz / d) * dt * 4.5 + (dx / d) * dt * 3, 1, this.SIZE - 1);
          e.heading += dt * 5;
          if (d < 2.2 && e.size < 1.25 && Math.random() < dt * 0.4) e.dead = true;
        }
      }
    }
  };


  World.prototype.tryEnvCommand = function (text) {
    var norm = text.toLowerCase().replace(/‌/g, ' ').replace(/\s+/g, ' ').trim();
    var tokens = norm.split(' ').filter(Boolean);
    function hasTok() {
      for (var i = 0; i < arguments.length; i++) if (tokens.indexOf(arguments[i]) >= 0) return true;
      return false;
    }
    function hasPhrase(ph) { return norm.indexOf(ph) >= 0; }
    var intens = ['شدید', 'قوی', 'سنگین', 'heavy', 'strong', 'severe', 'big', 'بزرگ'];
    var strong = false;
    for (var ti = 0; ti < tokens.length; ti++) if (intens.indexOf(tokens[ti]) >= 0) strong = true;
    function weatherOnly() {
      if (tokens.length === 1) return true;
      if (tokens.length === 2) return intens.indexOf(tokens[0]) >= 0 || intens.indexOf(tokens[1]) >= 0;
      return false;
    }

    if (hasTok('زلزله', 'earthquake', 'tremor') || hasPhrase('زمین لرزه') || hasPhrase('زمینلرزه')) {
      this.earthquake(strong ? 1.7 : 1);
      return { env: 'earthquake', msg: strong ? 'A mighty earthquake shakes the world!' : 'Earthquake! The ground trembles!' };
    }
    var mapTok = hasTok('map', 'مپ', 'نقشه', 'world', 'دنیا', 'زمین');
    var bigTok = hasTok('بزرگ', 'بزرگتر', 'گنده', 'big', 'bigger', 'large', 'huge', 'grow', 'expand', 'enlarge', 'گسترش');
    if ((mapTok && bigTok) || hasPhrase('بزرگ کن') || hasPhrase('enlarge') || hasPhrase('expand') ||
        (tokens.length === 1 && (tokens[0] === 'بزرگ' || tokens[0] === 'بزرگتر' || tokens[0] === 'big' || tokens[0] === 'bigger'))) {
      var grew = this.expandMap();
      return { env: 'expand', msg: grew ? 'The world grew bigger!' : 'This world is already huge!' };
    }
    if ((hasTok('شب', 'night')) && tokens.length <= 2) {
      this.isNight = true;
      return { env: 'night', msg: 'Night falls over the world...' };
    }
    if ((hasTok('روز', 'day', 'آفتابی', 'sunny')) && tokens.length <= 2) {
      this.isNight = false;
      this.clearWeather();
      this.lightning = 0;
      return { env: 'day', msg: 'The sun shines again!' };
    }
    if ((hasTok('طوفان', 'storm', 'رعد') || hasPhrase('رعد و برق')) && weatherOnly()) {
      this.startStorm(strong ? 45 : 25);
      return { env: 'storm', msg: 'A storm rolls in — thunder!' };
    }
    if ((hasTok('سیل', 'flood')) && tokens.length <= 2) {
      this.flood();
      return { env: 'flood', msg: 'Flood! The low ground disappears underwater!' };
    }
    if ((hasTok('برف', 'snow')) && weatherOnly()) {
      this.startSnow(strong ? 40 : 22);
      return { env: 'snow', msg: 'Snow begins to fall...' };
    }
    if ((hasTok('باران', 'بارون', 'rain', 'تگرگ', 'hail')) && weatherOnly()) {
      this.startRain(strong ? 35 : 18);
      return { env: 'rain', msg: 'Rain pours over the world!' };
    }
    if ((hasTok('باد', 'wind', 'breeze')) && weatherOnly()) {
      this.startWind(strong ? 20 : 12);
      return { env: 'wind', msg: 'A wind sweeps across the land!' };
    }
    if ((hasTok('مه', 'fog')) && weatherOnly()) {
      this.startFog(20);
      return { env: 'fog', msg: 'Fog creeps over everything...' };
    }
    return null;
  };

  // ---- spawning -------------------------------------------------------------
  World.prototype.spawnWord = function (text) {
    if (!text) return null;
    var env = this.tryEnvCommand(text);
    if (env) return env;

    // Famous multi-word names («بن تن», «مرد عنکبوتی») resolve as people,
    // never as a fusion of their separate words.
    var phrase = global.Vocab.resolvePhrase(text);
    if (phrase) {
      var prec = { entities: [], changes: [], heightsBackup: null };
      var pphr = this.spawnPoint(phrase);
      var ephr = this.addEntity(phrase, pphr.x, pphr.z, prec);
      this.cue('chime');
      this.spawnHistory.push(prec);
      this.flashAt(ephr.x, ephr.y + 1.5, ephr.z, 2.5);
      return ephr;
    }

    var words = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) return null;

    // General path: compose from meaning — creature, object or event —
    // instead of fuzzy/fusion guessing. The longest meaning wins; exact
    // one-word presets keep their classic behaviour (volcano, car...).
    var allKnown = words.every(function (wd) { return !!global.Vocab.get(wd, true); });
    var exactPreset = words.length === 1 && allKnown && !global.Vocab.hasWhole(text);
    if (!exactPreset) {
      var evDesc = global.Vocab.describeEvent(text);
      var crDesc = (!allKnown || global.Vocab.hasWhole(text)) ? global.Vocab.describe(text) : null;
      var obDesc = global.Vocab.describeObject(text);
      var evHit = evDesc ? evDesc.hitLen : -1;
      var crHit = crDesc ? crDesc.hitLen : -1;
      var obHit = obDesc ? obDesc.hitLen : -1;
      if (evDesc && evHit >= obHit && evHit >= crHit) {
        var erec = { entities: [], changes: [], heightsBackup: this.heights.slice() };
        var beforeIds = this.entities.map(function (e) { return e.id; });
        var evRes = this.applyEvent(evDesc.kind, evDesc.intensity);
        for (var ei = 0; ei < this.entities.length; ei++) {
          if (beforeIds.indexOf(this.entities[ei].id) < 0) erec.entities.push(this.entities[ei].id);
        }
        this.spawnHistory.push(erec);
        return evRes;
      }
      if (obDesc && (obHit > crHit || (obHit === crHit && crHit < 1000))) {
        var orec = { entities: [], changes: [], heightsBackup: null };
        var op = this.spawnPoint(obDesc);
        var oe = this.addEntity(obDesc, op.x, op.z, orec);
        this.cue('pop');
        this.spawnHistory.push(orec);
        this.flashAt(oe.x, oe.y + 1.5, oe.z, 2.5);
        return oe;
      }
      if (crDesc) {
        var drec = { entities: [], changes: [], heightsBackup: null };
        var dp = this.spawnPoint(crDesc);
        var de = this.addEntity(crDesc, dp.x, dp.z, drec);
        this.cue('pop');
        this.spawnHistory.push(drec);
        this.flashAt(de.x, de.y + 1.5, de.z, 2.5);
        return de;
      }
    }

    var t = global.Vocab.get(words[0]);
    if (!t) return null;
    var record = { entities: [], changes: [], heightsBackup: null };

    if (words.length >= 2) {
      var fused = global.Vocab.merge(global.Vocab.get(words[0]), global.Vocab.get(words[1]));
      var p0 = this.spawnPoint(fused);
      var e0 = this.addEntity(fused, p0.x, p0.z, record);
      this.cue('pop');
      this.spawnHistory.push(record);
      this.flashAt(e0.x, e0.y + 1.5, e0.z, 2.5);
      return e0;
    }

    if (t.material) {
      var isWater = t.elements[0] === 'water';
      var pondR = { lake: 4, pond: 3, sea: 5, ocean: 6, river: 3 }[t.name];
      if (isWater && pondR) {
        // Typing a lake/sea digs a real pond right there and fills it.
        record.heightsBackup = this.heights.slice();
        var px = 8 + Math.random() * (this.SIZE - 16);
        var pz = 8 + Math.random() * (this.SIZE - 16);
        this.makePond(px, pz, pondR, t.name === 'sea' || t.name === 'ocean' ? 4 : 3);
        this.spawnHistory.push(record);
        return null;
      }
      var mx = 6 + Math.random() * (this.SIZE - 12), mz = 6 + Math.random() * (this.SIZE - 12);
      if (isWater) { mx = clamp(this.basin.x + (Math.random() - 0.5) * 6, 2, this.SIZE - 2); mz = clamp(this.basin.z + (Math.random() - 0.5) * 6, 2, this.SIZE - 2); }
      var cc = this.cellOf(mx, mz);
      for (var dz = -1; dz <= 1; dz++) {
        for (var dx = -1; dx <= 1; dx++) {
          var gx = cc.gx + dx, gz = cc.gz + dz;
          if (gx < 0 || gx >= this.GW || gz < 0 || gz >= this.GZ) continue;
          if (dx * dx + dz * dz > 2) continue;
          var id = this.idx(gx, gz);
          record.changes.push({ i: id, f: this.fire[id], w: this.water[id] });
          if (isWater) this.water[id] = Math.min(4, this.water[id] + 3);
          else if (!this.water[id]) this.fire[id] = FIRE_MAX;
        }
      }
      this.cue(isWater ? 'splash' : 'crack');
      this.spawnHistory.push(record);
      this.flashAt(mx, this.heightAt(mx, mz) + 1.5, mz, 3);
      return null;
    }

    var p1 = this.spawnPoint(t);
    var ent = this.addEntity(t, p1.x, p1.z, record);
    this.cue('pop');
    this.spawnHistory.push(record);
    this.flashAt(ent.x, ent.y + 1.5, ent.z, 2.5);
    return ent;
  };

  World.prototype.spawnPoint = function (t) {
    if (t.locomotion === 'flowing' && this.lowCells.length) {
      var c = this.lowCells[Math.floor(Math.random() * this.lowCells.length)];
      return {
        x: clamp(c.x + (Math.random() - 0.5) * 3, 1, this.SIZE - 1),
        z: clamp(c.z + (Math.random() - 0.5) * 3, 1, this.SIZE - 1)
      };
    }
    return { x: 5 + Math.random() * (this.SIZE - 10), z: 5 + Math.random() * (this.SIZE - 10) };
  };

  World.prototype.addEntity = function (t, x, z, record) {
    x = clamp(x, 0.5, this.SIZE - 0.5); z = clamp(z, 0.5, this.SIZE - 0.5);
    var y = this.heightAt(x, z);
    if (t.locomotion === 'flying') y += 7;
    if (t.locomotion === 'rising') y += 10;
    var fireLife = Infinity;
    if (t.elements.indexOf('fire') >= 0 && t.name !== 'volcano' && t.name !== 'heatblast') fireLife = t.size > 1.1 ? 2400 : 900;
    var e = {
      id: this.idCounter++,
      name: t.name,
      elements: t.elements.slice(),
      locomotion: t.locomotion,
      flammable: t.flammable,
      behavior: t.behavior,
      size: t.size,
      glyph: t.glyph,
      fa: t.fa || null,
      spec: t.spec || null,
      color: t.color,
      x: x, y: y, z: z,
      heading: Math.random() * Math.PI * 2,
      speed: 0,
      targetX: x, targetZ: z, idleT: 0,
      age: 0, animT: Math.random() * 10, gait: 0, moving: false, swim: false,
      settled: false,
      huntCd: 0,
      dead: false,
      life: fireLife
    };
    this.entities.push(e);
    if (record) record.entities.push(e.id);
    return e;
  };

  World.prototype.flashAt = function (x, y, z, r) {
    this.particles.push({ x: x, y: y, z: z, vx: 0, vy: 0.4, vz: 0, life: 26, max: 26, type: 'flash', r: r || 2 });
  };

  World.prototype.removeNear = function (x, z) {
    var best = null, bd = 1e9;
    for (var i = 0; i < this.entities.length; i++) {
      var e = this.entities[i];
      var d = Math.hypot(e.x - x, e.z - z) + Math.abs(e.y - this.heightAt(x, z)) * 0.15;
      if (d < bd) { bd = d; best = e; }
    }
    if (best && bd < 5 + best.size * 2) {
      best.dead = true;
      this.flashAt(best.x, best.y + 1.5, best.z, best.size * 2);
      return true;
    }
    return false;
  };
  World.prototype.removeAt = function (x, z) { return this.removeNear(x, z); };

  World.prototype.undo = function () {
    var rec = this.spawnHistory.pop();
    if (!rec) return false;
    this.cue('pop');
    var ids = rec.entities;
    this.entities = this.entities.filter(function (e) { return ids.indexOf(e.id) < 0; });
    for (var i = 0; i < rec.changes.length; i++) {
      var ch = rec.changes[i];
      if (ch.i < this.fire.length) { this.fire[ch.i] = ch.f; this.water[ch.i] = ch.w; }
    }
    if (rec.heightsBackup && rec.heightsBackup.length === this.heights.length) {
      this.heights.set(rec.heightsBackup);
      this.recomputePeaks();
    }
    return true;
  };

  World.prototype.clearAll = function () {
    this.fire.fill(0); this.water.fill(0);
    this.entities.length = 0; this.particles.length = 0; this.spawnHistory.length = 0;
  };

  World.prototype.countFireWater = function () {
    var f = 0, w = 0;
    for (var i = 0; i < this.fire.length; i++) { if (this.fire[i] > 0) f++; if (this.water[i] > 0) w++; }
    return { fire: f, water: w };
  };

  // ---- per-frame update ------------------------------------------------------
  World.prototype.tick = function (dt) {
    if (dt > 0.08) dt = 0.08;
    this.time += dt;
    this.tickWeather(dt);
    this.updateWater();
    this.updateFire();
    this.updateEntities(dt);
    this.updateParticles(dt);
    this.updateEventFx(dt);
    if (this.entities.some(function (e) { return e.dead; })) {
      this.entities = this.entities.filter(function (e) { return !e.dead; });
    }
  };

  World.prototype.tickWeather = function (dt) {
    if (this.rainT > 0) {
      this.rainT -= dt;
      this.rainAcc += dt * (this.stormT > 0 ? 9 : 3.5);
      while (this.rainAcc >= 1) {
        this.rainAcc -= 1;
        var id = (Math.random() * this.water.length) | 0;
        if (this.water[id] < 4) this.water[id]++;
      }
    }
    if (this.snowT > 0) this.snowT -= dt;
    if (this.stormT > 0) {
      this.stormT -= dt;
      this.stormCd -= dt;
      if (this.stormCd <= 0) {
        this.lightning = 1;
        this.stormCd = 2 + Math.random() * 4.5;
        var lx = 6 + Math.random() * (this.SIZE - 12), lz = 6 + Math.random() * (this.SIZE - 12);
        this.flashAt(lx, this.heightAt(lx, lz) + 15, lz, 5);
      }
    }
    if (this.fogT > 0) this.fogT -= dt;
    if (this.windT > 0) {
      this.windT -= dt;
      if (Math.random() < dt * 7) {
        var wx2 = 4 + Math.random() * (this.SIZE - 8), wz2 = 4 + Math.random() * (this.SIZE - 8);
        this.particles.push({ x: wx2, y: this.heightAt(wx2, wz2) + 0.8 + Math.random() * 3, z: wz2,
                              vx: Math.sin(this.windAngle) * 11, vy: 0.4, vz: Math.cos(this.windAngle) * 11,
                              life: 36, max: 36, type: 'wind', r: 1 });
      }
    }
    if (this.shakeT > 0) this.shakeT -= dt;
    if (this.lightning > 0) this.lightning = Math.max(0, this.lightning - dt * 1.6);
  };

  World.prototype.updateWater = function () {
    var GW = this.GW, GZ = this.GZ;
    var gx, gz, id;
    for (var pass = 0; pass < 2; pass++) {
      for (gz = 0; gz < GZ; gz++) {
        for (gx = 0; gx < GW; gx++) {
          id = this.idx(gx, gz);
          var amt = this.water[id];
          if (amt === 0) continue;
          var ownLevel = this.heights[id] + amt * 0.35;
          var best = -1, bestLevel = ownLevel - 0.06;
          var nb = [[1,0],[-1,0],[0,1],[0,-1]];
          for (var n = 0; n < 4; n++) {
            var nx = gx + nb[n][0], nz = gz + nb[n][1];
            if (nx < 0 || nx >= GW || nz < 0 || nz >= GZ) continue;
            var ni = this.idx(nx, nz);
            if (this.water[ni] >= 4) continue;
            var lv = this.heights[ni] + this.water[ni] * 0.35;
            if (lv < bestLevel) { bestLevel = lv; best = ni; }
          }
          if (best >= 0) { this.water[id] = amt - 1; this.water[best]++; }
        }
      }
    }
  };

  World.prototype.updateFire = function () {
    var GW = this.GW, GZ = this.GZ;
    var gx, gz, id;
    var spawned = [];
    var windBias = this.windT > 0;
    var wdx = Math.sin(this.windAngle), wdz = Math.cos(this.windAngle);
    for (gz = 0; gz < GZ; gz++) {
      for (gx = 0; gx < GW; gx++) {
        id = this.idx(gx, gz);
        if (this.fire[id] === 0) continue;
        this.fire[id]--;
        if (this.fire[id] <= 0) { this.fire[id] = 0; continue; }
        var nb = [[1,0],[-1,0],[0,1],[0,-1]];
        var wet = false;
        for (var n = 0; n < 4; n++) {
          var nx = gx + nb[n][0], nz = gz + nb[n][1];
          if (nx < 0 || nx >= GW || nz < 0 || nz >= GZ) continue;
          if (this.water[this.idx(nx, nz)] > 0 || this.water[id] > 0) wet = true;
        }
        if (wet) {
          this.fire[id] = 0;
          if (Math.random() < 0.5) {
            var c = this.cellCenter(gx, gz);
            this.particles.push({ x: c.x + (Math.random() - 0.5), y: this.heights[id] + 1.2, z: c.z + (Math.random() - 0.5),
                                  vx: 0, vy: 1.8 + Math.random(), vz: 0, life: 30, max: 30, type: 'steam', r: 0.8 });
          }
          continue;
        }
        if (this.fire[id] > 25) {
          for (var n2 = 0; n2 < 4; n2++) {
            var prob = 0.05;
            if (windBias) {
              var ddx = nb[n2][0], ddz = nb[n2][1];
              if ((ddx !== 0 && Math.sign(ddx) === Math.sign(wdx)) || (ddz !== 0 && Math.sign(ddz) === Math.sign(wdz))) prob = 0.14;
            }
            if (Math.random() > prob) continue;
            var mx = gx + nb[n2][0], mz = gz + nb[n2][1];
            if (mx < 0 || mx >= GW || mz < 0 || mz >= GZ) continue;
            var mi = this.idx(mx, mz);
            if (this.fire[mi] === 0 && this.water[mi] === 0) {
              spawned.push({ i: mi, life: Math.min(FIRE_MAX, (this.fire[id] * 0.75) | 0) });
            }
          }
        }
      }
    }
    for (var s = 0; s < spawned.length; s++) {
      if (this.fire[spawned[s].i] === 0 && this.water[spawned[s].i] === 0) this.fire[spawned[s].i] = spawned[s].life;
    }
  };

  // --- entity movement helpers ----------------------------------------------
  function angDiff(a, b) {
    var d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  World.prototype.steerTo = function (e, tx, tz, speed, dt) {
    var dx = tx - e.x, dz = tz - e.z;
    var dist = Math.hypot(dx, dz);
    if (dist > 0.4) {
      var desired = Math.atan2(dx, dz);
      var turn = clamp(angDiff(desired, e.heading), -2.4 * dt, 2.4 * dt);
      e.heading += turn;
    }
    var sp = speed;
    if (dist < 1.6) sp *= Math.max(0.15, dist / 1.6);
    e.speed += (sp - e.speed) * Math.min(1, dt * 6);
    e.x += Math.sin(e.heading) * e.speed * dt;
    e.z += Math.cos(e.heading) * e.speed * dt;
    e.moving = e.speed > 0.45;
    e.x = clamp(e.x, 2, this.SIZE - 2);
    e.z = clamp(e.z, 2, this.SIZE - 2);
    if (e.x <= 2.01 || e.x >= this.SIZE - 2.01 || e.z <= 2.01 || e.z >= this.SIZE - 2.01) {
      e.targetX = this.SIZE / 2 + (Math.random() - 0.5) * 20;
      e.targetZ = this.SIZE / 2 + (Math.random() - 0.5) * 20;
    }
    return dist;
  };

  World.prototype.nearestPrey = function (e, maxDist) {
    var best = null, bd = maxDist || 30;
    for (var i = 0; i < this.entities.length; i++) {
      var o = this.entities[i];
      if (o === e || o.dead) continue;
      if (o.behavior === 'predator' || o.locomotion === 'static') continue;
      var d = Math.hypot(o.x - e.x, o.z - e.z);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  };

  World.prototype.nearestThreat = function (e) {
    var best = null, bd = 1e9;
    for (var i = 0; i < this.entities.length; i++) {
      var o = this.entities[i];
      if (o === e || o.dead || o.behavior !== 'predator') continue;
      var d = Math.hypot(o.x - e.x, o.z - e.z);
      if (d < bd) { bd = d; best = { x: o.x, z: o.z }; }
    }
    var cc = this.cellOf(e.x, e.z);
    for (var gz = cc.gz - 3; gz <= cc.gz + 3; gz++) {
      for (var gx = cc.gx - 3; gx <= cc.gx + 3; gx++) {
        if (gx < 0 || gx >= this.GW || gz < 0 || gz >= this.GZ) continue;
        var id = this.idx(gx, gz);
        if (this.fire[id] > 0) {
          var c = this.cellCenter(gx, gz);
          var d2 = Math.hypot(c.x - e.x, c.z - e.z);
          if (d2 < bd) { bd = d2; best = { x: c.x, z: c.z }; }
        }
      }
    }
    return bd < 20 ? best : null;
  };

  World.prototype.nearestWaterCell = function (x, z, maxDist) {
    var best = null, bd = maxDist * maxDist;
    for (var gz = 0; gz < this.GZ; gz++) {
      for (var gx = 0; gx < this.GW; gx++) {
        var id = this.idx(gx, gz);
        if (this.water[id] === 0) continue;
        var c = this.cellCenter(gx, gz);
        var d = (c.x - x) * (c.x - x) + (c.z - z) * (c.z - z);
        if (d < bd) { bd = d; best = { x: c.x, z: c.z, gx: gx, gz: gz, id: id }; }
      }
    }
    return best;
  };

  World.prototype.pickWanderTarget = function (e) {
    e.targetX = 5 + Math.random() * (this.SIZE - 10);
    e.targetZ = 5 + Math.random() * (this.SIZE - 10);
    e.idleT = 0;
  };

  // --- entity update -----------------------------------------------------------
  World.prototype.updateEntities = function (dt) {
    var GW = this.GW, GZ = this.GZ;
    for (var k = 0; k < this.entities.length; k++) {
      var e = this.entities[k];
      if (e.dead) continue;
      e.age += dt;
      e.animT += dt;
      e.bob = e.animT * 2.2;
      var hasFire = e.elements.indexOf('fire') >= 0;
      var hasWater = e.elements.indexOf('water') >= 0;
      e.swim = false;

      var groundY = this.heightAt(e.x, e.z);

      if (e.locomotion === 'static') {
        e.y = groundY; e.moving = false; e.speed = 0;
      } else if (e.locomotion === 'grounded' || e.locomotion === 'flowing') {
        this.moveGroundBeing(e, dt, groundY);
      } else if (e.locomotion === 'flying') {
        this.moveFlyer(e, dt);
        groundY = this.heightAt(e.x, e.z);
      } else if (e.locomotion === 'rising') {
        var dist0 = this.steerTo(e, e.targetX, e.targetZ, 2.2, dt);
        if (dist0 < 1.5) this.pickWanderTarget(e);
        var ty = 13 + Math.sin(e.animT * 1.4) * 1.2;
        e.y += (ty - e.y) * Math.min(1, dt * 2);
        e.gait += e.speed * dt * 1.5;
      }

      // hop for hoppers
      if ((e.name === 'rabbit' || e.name === 'frog' || e.name === 'kangaroo') && e.moving && e.locomotion === 'grounded') {
        e.y = groundY + Math.abs(Math.sin(e.gait * 1.6)) * 0.55;
      }

      // wind drift (small beings get pushed more)
      if (this.windT > 0 && e.locomotion !== 'static') {
        var wf = e.locomotion === 'flying' ? 1.35 : (e.size < 0.7 ? 1.3 : 0.7);
        e.x = clamp(e.x + Math.sin(this.windAngle) * this.windStrength * wf * dt, 2, this.SIZE - 2);
        e.z = clamp(e.z + Math.cos(this.windAngle) * this.windStrength * wf * dt, 2, this.SIZE - 2);
      }

      var eCell = this.cellOf(e.x, e.z);

      // fire being deposits fire (aura trail); volcanoes erupt around their base
      if (hasFire && Math.random() < 0.3) {
        var fi = this.idx(eCell.gx, eCell.gz);
        if (this.water[fi] === 0) this.fire[fi] = FIRE_MAX;
      }

      // water being douses nearby fire
      if (hasWater) {
        for (var dz = -1; dz <= 1; dz++) {
          for (var dx = -1; dx <= 1; dx++) {
            var gx2 = eCell.gx + dx, gz2 = eCell.gz + dz;
            if (gx2 < 0 || gx2 >= GW || gz2 < 0 || gz2 >= GZ) continue;
            var ii = this.idx(gx2, gz2);
            if (this.fire[ii] > 0) {
              this.fire[ii] = 0;
              var c2 = this.cellCenter(gx2, gz2);
              this.particles.push({ x: c2.x, y: this.heights[ii] + 1.4, z: c2.z, vx: 0, vy: 2, vz: 0, life: 24, max: 24, type: 'steam', r: 0.8 });
            }
          }
        }
      }

      // flammable being ignites when fire is in its cell (or a neighbour)
      var ignited = false;
      if (e.flammable && e.locomotion !== 'flying' && !e.swim) {
        outer:
        for (var iz = -1; iz <= 1; iz++) {
          for (var ix = -1; ix <= 1; ix++) {
            var igx = eCell.gx + ix, igz = eCell.gz + iz;
            if (igx < 0 || igx >= GW || igz < 0 || igz >= GZ) continue;
            if (this.fire[this.idx(igx, igz)] > 0) { ignited = true; break outer; }
          }
        }
      }
      if (ignited) {
        this.fire[this.idx(eCell.gx, eCell.gz)] = FIRE_MAX;
        e.dead = true;
        this.flashAt(e.x, e.y + 1.4, e.z, e.size * 2 + 1);
        continue;
      }

      // predation
      if (e.behavior === 'predator') {
        var catchR = 1.1 + e.size * 0.9 + 0.4;
        for (var pi = 0; pi < this.entities.length; pi++) {
          var prey = this.entities[pi];
          if (prey === e || prey.dead) continue;
          if (prey.behavior === 'predator' || prey.locomotion === 'static') continue;
          var hd = Math.hypot(prey.x - e.x, prey.z - e.z);
          var vd = Math.abs((prey.y + 1) - (e.y + 1));
          if (hd < catchR && vd < 3.2) {
            prey.dead = true;
            e.huntCd = 10;
            this.flashAt(prey.x, prey.y + 1.2, prey.z, prey.size * 1.6);
          }
        }
      }

      // fire beings burn down (dt-scaled); volcanoes are permanent
      if (hasFire) {
        e.life -= dt * 60;
        if (e.life <= 0) {
          e.dead = true;
          this.flashAt(e.x, e.y + 1.4, e.z, e.size * 2);
        }
      }
    }
  };

  World.prototype.moveGroundBeing = function (e, dt, groundY) {
    var speedBase = e.locomotion === 'flowing' ? 3.0 : 2.8;
    var dist = 1e9;

    if (e.locomotion === 'flowing') {
      var waterCell = this.nearestWaterCell(e.x, e.z, 40);
      if (waterCell) {
        dist = this.steerTo(e, waterCell.x, waterCell.z, 4.6, dt);
        if (dist < 2.2) {
          var cc = this.cellOf(e.x, e.z);
          var wid = this.idx(cc.gx, cc.gz);
          var amt = this.water[wid];
          var targetY = this.heightAt(e.x, e.z) + amt * 0.35 - 0.55;
          if (amt > 0) { e.y += (targetY - e.y) * Math.min(1, dt * 5); e.swim = true; }
          else e.y = groundY;
          e.gait += e.speed * dt * 2.4;
          return;
        }
        e.y += ((groundY + 0.4) - e.y) * Math.min(1, dt * 6);
        e.gait += e.speed * dt * 2.6;
        return;
      }
      // no water anywhere: walk the land like a duck looking for a pond
    }

    if (e.behavior === 'predator' && e.huntCd <= 0) {
      var prey = this.nearestPrey(e, 32);
      if (prey) dist = this.steerTo(e, prey.x, prey.z, 7.6, dt);
      else dist = this.wander(e, dt, speedBase);
    } else if (e.behavior === 'predator') {
      e.huntCd -= dt;   // full belly: rest a while instead of emptying the world
      dist = this.wander(e, dt, speedBase * 0.6);
    } else if (e.behavior === 'flee') {
      var threat = this.nearestThreat(e);
      if (threat) {
        var awayX = clamp(e.x + (e.x - threat.x) * 1.8, 3, this.SIZE - 3);
        var awayZ = clamp(e.z + (e.z - threat.z) * 1.8, 3, this.SIZE - 3);
        dist = this.steerTo(e, awayX, awayZ, 6.4, dt);
      } else dist = this.wander(e, dt, speedBase);
    } else {
      dist = this.wander(e, dt, speedBase);
    }
    e.y = this.heightAt(e.x, e.z);
    e.gait += e.speed * dt * 2.6;
  };

  World.prototype.wander = function (e, dt, speed) {
    if (e.idleT > 0) {
      e.idleT -= dt;
      e.speed += (0 - e.speed) * Math.min(1, dt * 6);
      e.moving = false;
      e.x += Math.sin(e.heading) * e.speed * dt;
      e.z += Math.cos(e.heading) * e.speed * dt;
      return 1;
    }
    var dist = this.steerTo(e, e.targetX, e.targetZ, speed, dt);
    if (dist < 1.4) {
      this.pickWanderTarget(e);
      e.idleT = Math.random() < 0.5 ? 0.6 + Math.random() * 1.8 : 0;
    }
    return dist;
  };

  World.prototype.moveFlyer = function (e, dt) {
    var groundY = this.heightAt(e.x, e.z);
    var cruiseY;
    if (e.behavior === 'settle') {
      var peak = this.peak;
      var dPeak = Math.hypot(peak.x - e.x, peak.z - e.z);
      if (!e.settled && dPeak < 3.2) e.settled = true;
      if (e.settled) {
        e.speed += (0 - e.speed) * Math.min(1, dt * 4);
        e.x += Math.sin(e.heading) * e.speed * dt;
        e.z += Math.cos(e.heading) * e.speed * dt;
        e.moving = false;
        var sy = this.heightAt(e.x, e.z);
        e.y += (sy - e.y) * Math.min(1, dt * 5);
        return;
      }
      this.steerTo(e, peak.x, peak.z, 8, dt);
      cruiseY = Math.max(groundY + 7, peak.h + 3.2);
      e.gait += e.speed * dt * 1.2;
    } else {
      var dist;
      if (e.behavior === 'predator' && e.huntCd <= 0) {
        var prey = this.nearestPrey(e, 34);
        if (prey) {
          dist = this.steerTo(e, prey.x, prey.z, 10.5, dt);
          cruiseY = (dist < 8) ? prey.y + 1.2 : groundY + 8;
        } else { dist = this.wander(e, dt, 4.2); cruiseY = groundY + 8; }
      } else if (e.behavior === 'predator') {
        e.huntCd -= dt;
        dist = this.wander(e, dt, 2.6);
        cruiseY = groundY + 8;
      } else if (e.behavior === 'flee') {
        var threat = this.nearestThreat(e);
        if (threat) {
          dist = this.steerTo(e, clamp(e.x + (e.x - threat.x) * 1.6, 3, this.SIZE - 3), clamp(e.z + (e.z - threat.z) * 1.6, 3, this.SIZE - 3), 9.5, dt);
        } else dist = this.wander(e, dt, 4.2);
        cruiseY = groundY + 8;
      } else {
        dist = this.wander(e, dt, 4.2);
        cruiseY = groundY + 8;
      }
      e.gait += e.speed * dt * 1.4;
    }
    e.y += ((cruiseY + Math.sin(e.bob) * 0.35) - e.y) * Math.min(1, dt * 2.2);
  };

  // --- particles ---------------------------------------------------------------
  World.prototype.updateParticles = function (dt) {
    var ps = this.particles;
    for (var i = ps.length - 1; i >= 0; i--) {
      var p = ps[i];
      p.life -= dt * 60;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.type === 'steam') p.vy += dt * 2.5;
      if (p.type === 'spark') p.vy -= dt * 9;
      if (p.type === 'dust') p.vy *= (1 - dt * 1.5);
      if (p.type === 'flash') p.vy *= 0.9;
      if (p.type === 'confetti') {
        p.vy -= dt * 2.4;
        if (p.vy < -1.6) p.vy = -1.6;
        p.vx *= (1 - dt * 1.4); p.vz *= (1 - dt * 1.4);
        p.x += Math.sin(p.life * 0.32 + p.x * 0.7 + p.z) * dt * 1.8;
      }
      if (p.life <= 0) ps.splice(i, 1);
    }
    if (ps.length > 500) ps.splice(0, ps.length - 500);
  };

  // ---- serialization (v2, explicit heights so quakes/ponds/expansion persist) --
  World.prototype.serialize = function () {
    var fireCells = [], waterCells = [], i;
    for (i = 0; i < this.fire.length; i++) if (this.fire[i] > 0) fireCells.push(i, this.fire[i]);
    for (i = 0; i < this.water.length; i++) if (this.water[i] > 0) waterCells.push(i, this.water[i]);
    var hgt = new Array(this.heights.length);
    for (i = 0; i < this.heights.length; i++) hgt[i] = Math.round(this.heights[i] * 4);
    var ents = this.entities.map(function (e) {
      return { n: e.name, x: +e.x.toFixed(2), z: +e.z.toFixed(2), h: +e.heading.toFixed(2),
               e: e.elements, l: e.locomotion, f: e.flammable ? 1 : 0, b: e.behavior,
               s: e.size, g: e.glyph, c: e.color, sp: e.spec || undefined };
    });
    return { v: 2, seed: this.seed, gw: this.GW, gz: this.GZ, hgt: hgt,
             basin: { x: Math.round(this.basin.x * 10) / 10, z: Math.round(this.basin.z * 10) / 10 },
             fire: fireCells, water: waterCells, ents: ents };
  };

  World.prototype.load = function (data) {
    if (!data || data.v !== 2) return false;
    var gw = clamp(data.gw || DEFAULT_CELLS, 8, MAX_CELLS);
    var gz = clamp(data.gz || gw, 8, MAX_CELLS);
    this.GW = gw; this.GZ = gz; this.SIZE = gw * CELL;
    this.seed = data.seed >>> 0;
    var n = gw * gz;
    this.heights = new Float32Array(n);
    this.fire = new Uint8Array(n);
    this.water = new Uint8Array(n);
    this.generateTerrain();
    var i;
    if (data.hgt && data.hgt.length === n) {
      for (i = 0; i < n; i++) this.heights[i] = data.hgt[i] / 4;
      // basin/peak from saved heights may differ from seed generation
      this.recomputePeaks();
      if (data.basin) this.basin = data.basin;
    }
    var fc = data.fire || [];
    for (i = 0; i + 1 < fc.length; i += 2) if (fc[i] >= 0 && fc[i] < this.fire.length) this.fire[fc[i]] = Math.min(255, fc[i + 1]);
    var wc = data.water || [];
    for (i = 0; i + 1 < wc.length; i += 2) if (wc[i] >= 0 && wc[i] < this.water.length) this.water[wc[i]] = Math.min(4, wc[i + 1]);
    this.entities.length = 0;
    var self = this;
    (data.ents || []).forEach(function (d) {
      var t = { name: d.n, elements: d.e, locomotion: d.l, flammable: !!d.f,
                behavior: d.b, size: d.s, glyph: d.g, material: false, color: d.c, spec: d.sp || null };
      var e = self.addEntity(t, clamp(d.x, 1, self.SIZE - 1), clamp(d.z, 1, self.SIZE - 1), null);
      e.heading = d.h || 0;
    });
    this.spawnHistory.length = 0;
    this.particles.length = 0;
    return true;
  };

  global.Game = global.Game || {};
  global.Game.World = World;
  global.Game.GW = DEFAULT_CELLS; global.Game.GZ = DEFAULT_CELLS;
  global.Game.CELL = CELL; global.Game.SIZE = DEFAULT_CELLS * CELL;
  global.Game.FIRE_MAX = FIRE_MAX;
})(window);
