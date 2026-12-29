/* ===========================================================================
 * world.js  —  The living 3D simulation (Roblox-style blocky world):
 *   - seeded heightmap terrain (hills, cliffs, a pond basin, a highest peak)
 *   - grid-cell fire & water ON the terrain (fire spreads cell-to-cell,
 *     water flows downhill into basins; where they meet -> steam clash)
 *   - entities in continuous 3D (x,z + height) with instincts: wander,
 *     hunt catching prey, fleeing, swimming to water, and flying beings
 *     that carry earth settling on the highest peak
 * Terrain is deterministic from a seed so a world can be shared & rebuilt.
 * ========================================================================= */
(function (global) {
  'use strict';

  var GW = 36, GZ = 36;             // terrain cells
  var CELL = 2;                     // world units per cell
  var SIZE = GW * CELL;             // 72 x 72 world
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

  function World(seed) {
    this.GW = GW; this.GZ = GZ; this.CELL = CELL; this.SIZE = SIZE;
    this.seed = (seed >>> 0) || ((Math.random() * 0xffffffff) >>> 0);
    this.heights = new Float32Array(GW * GZ);
    this.fire = new Uint8Array(GW * GZ);       // remaining life
    this.water = new Uint8Array(GW * GZ);      // amount 0..4
    this.entities = [];
    this.particles = [];
    this.idCounter = 1;
    this.spawnHistory = [];
    this.time = 0;
    this.peak = { x: SIZE / 2, z: SIZE / 2, h: 0 };
    this.lowCells = [];
    this.generateTerrain();
  }

  World.prototype.idx = function (gx, gz) { return gz * GW + gx; };
  World.prototype.cellOf = function (x, z) {
    return {
      gx: clamp(Math.floor(x / CELL), 0, GW - 1),
      gz: clamp(Math.floor(z / CELL), 0, GZ - 1)
    };
  };
  World.prototype.cellCenter = function (gx, gz) {
    return { x: (gx + 0.5) * CELL, z: (gz + 0.5) * CELL };
  };

  World.prototype.generateTerrain = function () {
    var rng = mulberry32(this.seed);
    this.fire.fill(0); this.water.fill(0);
    this.entities.length = 0; this.particles.length = 0; this.spawnHistory.length = 0;

    // coarse value-noise control grid, bilinearly sampled
    var ctrl = [], NC = 6, i, j;
    for (i = 0; i < NC * NC; i++) ctrl[i] = rng();
    function noiseAt(u, v) {             // u,v in 0..1
      var f0 = u * (NC - 1), f1 = v * (NC - 1);
      var a = Math.floor(f0), b = Math.floor(f1);
      var a1 = Math.min(a + 1, NC - 1), b1 = Math.min(b + 1, NC - 1);
      var tu = f0 - a, tv = f1 - b;
      tu = tu * tu * (3 - 2 * tu); tv = tv * tv * (3 - 2 * tv);
      var v00 = ctrl[b * NC + a], v10 = ctrl[b * NC + a1], v01 = ctrl[b1 * NC + a], v11 = ctrl[b1 * NC + a1];
      return (v00 * (1 - tu) + v10 * tu) * (1 - tv) + (v01 * (1 - tu) + v11 * tu) * tv;
    }

    // cliff bumps + one pond basin
    var bumps = [];
    for (i = 0; i < 3; i++) {
      bumps.push({ x: 10 + rng() * (SIZE - 20), z: 10 + rng() * (SIZE - 20), r: 7 + rng() * 5, amp: 3.2 + rng() * 2.6 });
    }
    var basin = { x: 10 + rng() * (SIZE - 20), z: 10 + rng() * (SIZE - 20), r: 9 };

    var peakH = -1, peakI = 0;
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
        h = clamp(h, 0.9, 11.5);
        var id = this.idx(gx, gz);
        this.heights[id] = h;
        if (h > peakH) { peakH = h; peakI = id; }
      }
    }
    var pc = this.cellCenter(peakI % GW, Math.floor(peakI / GW));
    this.peak = { x: pc.x, z: pc.z, h: peakH };
    this.basin = { x: (Math.floor(basin.x / CELL) + 0.5) * CELL, z: (Math.floor(basin.z / CELL) + 0.5) * CELL };

    // the 14 lowest cells (spawn spots for swimmers)
    var sorted = [];
    for (i = 0; i < GW * GZ; i++) sorted.push(i);
    var self = this;
    sorted.sort(function (a, b) { return self.heights[a] - self.heights[b]; });
    this.lowCells = sorted.slice(0, 14).map(function (id) {
      var cc = self.cellCenter(id % GW, Math.floor(id / GW));
      return { x: cc.x, z: cc.z };
    });
  };

  World.prototype.heightAt = function (x, z) {
    var fx = clamp(x / CELL - 0.5, 0, GW - 1.001);
    var fz = clamp(z / CELL - 0.5, 0, GZ - 1.001);
    var x0 = Math.floor(fx), z0 = Math.floor(fz);
    var x1 = Math.min(x0 + 1, GW - 1), z1 = Math.min(z0 + 1, GZ - 1);
    var tx = fx - x0, tz = fz - z0;
    var h00 = this.heights[this.idx(x0, z0)], h10 = this.heights[this.idx(x1, z0)];
    var h01 = this.heights[this.idx(x0, z1)], h11 = this.heights[this.idx(x1, z1)];
    return (h00 * (1 - tx) + h10 * tx) * (1 - tz) + (h01 * (1 - tx) + h11 * tx) * tz;
  };
  // legacy-ish helper
  World.prototype.surfaceAt = function (x) { return this.heightAt(x, SIZE / 2); };

  // ---- spawning -------------------------------------------------------------
  World.prototype.spawnWord = function (text) {
    if (!text) return null;
    var words = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) return null;
    var t = global.Vocab.get(words[0]);
    if (!t) return null;
    var record = { entities: [], changes: [] };

    if (words.length >= 2) {
      var fused = global.Vocab.merge(global.Vocab.get(words[0]), global.Vocab.get(words[1]));
      var p0 = this.spawnPoint(fused);
      var e0 = this.addEntity(fused, p0.x, p0.z, record);
      this.spawnHistory.push(record);
      this.flashAt(e0.x, e0.y + 1.5, e0.z, 2.5);
      return e0;
    }

    if (t.material) {
      var isWater = t.elements[0] === 'water';
      var px = 6 + Math.random() * (SIZE - 12), pz = 6 + Math.random() * (SIZE - 12);
      if (isWater) { px = this.basin.x + (Math.random() - 0.5) * 6; pz = this.basin.z + (Math.random() - 0.5) * 6; }
      var cc = this.cellOf(px, pz);
      for (var dz = -1; dz <= 1; dz++) {
        for (var dx = -1; dx <= 1; dx++) {
          var gx = cc.gx + dx, gz = cc.gz + dz;
          if (gx < 0 || gx >= GW || gz < 0 || gz >= GZ) continue;
          if (dx * dx + dz * dz > 2) continue;
          var id = this.idx(gx, gz);
          record.changes.push({ i: id, f: this.fire[id], w: this.water[id] });
          if (isWater) this.water[id] = Math.min(4, this.water[id] + 3);
          else if (!this.water[id]) this.fire[id] = FIRE_MAX;
        }
      }
      this.spawnHistory.push(record);
      this.flashAt(px, this.heightAt(px, pz) + 1.5, pz, 3);
      return null;
    }

    var p1 = this.spawnPoint(t);
    var ent = this.addEntity(t, p1.x, p1.z, record);
    this.spawnHistory.push(record);
    this.flashAt(ent.x, ent.y + 1.5, ent.z, 2.5);
    return ent;
  };

  World.prototype.spawnPoint = function (t) {
    if (t.locomotion === 'flowing' && this.lowCells.length) {
      var c = this.lowCells[Math.floor(Math.random() * this.lowCells.length)];
      return { x: c.x + (Math.random() - 0.5) * 3, z: c.z + (Math.random() - 0.5) * 3 };
    }
    return { x: 5 + Math.random() * (SIZE - 10), z: 5 + Math.random() * (SIZE - 10) };
  };

  World.prototype.addEntity = function (t, x, z, record) {
    var y = this.heightAt(x, z);
    if (t.locomotion === 'flying') y += 7;
    if (t.locomotion === 'rising') y += 10;
    var e = {
      id: this.idCounter++,
      name: t.name,
      elements: t.elements.slice(),
      locomotion: t.locomotion,
      flammable: t.flammable,
      behavior: t.behavior,
      size: t.size,
      glyph: t.glyph,
      color: t.color,
      x: x, y: y, z: z,
      heading: Math.random() * Math.PI * 2,
      speed: 0,
      targetX: x, targetZ: z, idleT: 0,
      age: 0, animT: Math.random() * 10, gait: 0, moving: false, swim: false,
      settled: false,
      huntCd: 0,
      dead: false,
      life: t.elements.indexOf('fire') >= 0 ? (t.size > 1.1 ? 2400 : 900) : Infinity
    };
    this.entities.push(e);
    if (record) record.entities.push(e.id);
    return e;
  };

  World.prototype.flashAt = function (x, y, z, r) {
    this.particles.push({ x: x, y: y, z: z, vx: 0, vy: 0.4, vz: 0, life: 26, max: 26, type: 'flash', r: r || 2 });
  };

  // Click (raycast-ish via screen projection happens in main) -> remove nearest being at a ground point.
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
    var ids = rec.entities;
    this.entities = this.entities.filter(function (e) { return ids.indexOf(e.id) < 0; });
    for (var i = 0; i < rec.changes.length; i++) {
      var ch = rec.changes[i];
      this.fire[ch.i] = ch.f; this.water[ch.i] = ch.w;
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
    this.updateWater();
    this.updateFire();
    this.updateEntities(dt);
    this.updateParticles(dt);
    if (this.entities.some(function (e) { return e.dead; })) {
      this.entities = this.entities.filter(function (e) { return !e.dead; });
    }
  };

  World.prototype.updateWater = function () {
    var i, gx, gz, id;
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
    var gx, gz, id;
    var spawned = [];
    for (gz = 0; gz < GZ; gz++) {
      for (gx = 0; gx < GW; gx++) {
        id = this.idx(gx, gz);
        if (this.fire[id] === 0) continue;
        this.fire[id]--;
        if (this.fire[id] <= 0) { this.fire[id] = 0; continue; }
        // clash with water -> steam, fire dies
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
        // spread to neighbours
        if (this.fire[id] > 25) {
          for (var n2 = 0; n2 < 4; n2++) {
            if (Math.random() > 0.05) continue;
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
    e.x = clamp(e.x, 2, SIZE - 2);
    e.z = clamp(e.z, 2, SIZE - 2);
    if (e.x <= 2.01 || e.x >= SIZE - 2.01 || e.z <= 2.01 || e.z >= SIZE - 2.01) {
      e.targetX = SIZE / 2 + (Math.random() - 0.5) * 20;
      e.targetZ = SIZE / 2 + (Math.random() - 0.5) * 20;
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
    // fire cells nearby
    var cc = this.cellOf(e.x, e.z);
    for (var gz = cc.gz - 3; gz <= cc.gz + 3; gz++) {
      for (var gx = cc.gx - 3; gx <= cc.gx + 3; gx++) {
        if (gx < 0 || gx >= GW || gz < 0 || gz >= GZ) continue;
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
    for (var gz = 0; gz < GZ; gz++) {
      for (var gx = 0; gx < GW; gx++) {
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
    e.targetX = 5 + Math.random() * (SIZE - 10);
    e.targetZ = 5 + Math.random() * (SIZE - 10);
    e.idleT = 0;
  };

  // --- entity update -----------------------------------------------------------
  World.prototype.updateEntities = function (dt) {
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

      var eCell = this.cellOf(e.x, e.z);

      // fire being deposits fire (aura trail)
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

      // predation: a predator that reaches its prey catches it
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
            e.huntCd = 10;   // satiated
            this.flashAt(prey.x, prey.y + 1.2, prey.z, prey.size * 1.6);
          }
        }
      }

      // fire beings burn down (dt-scaled)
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
      var waterCell = this.nearestWaterCell(e.x, e.z, 36);
      if (waterCell) {
        dist = this.steerTo(e, waterCell.x, waterCell.z, 4.6, dt);
        if (dist < 2.2) {
          // reached the pond: swim (follow water depth of our cell)
          var cc = this.cellOf(e.x, e.z);
          var wid = this.idx(cc.gx, cc.gz);
          var amt = this.water[wid];
          var targetY = this.heightAt(e.x, e.z) + amt * 0.35 - 0.55;
          if (amt > 0) { e.y += (targetY - e.y) * Math.min(1, dt * 5); e.swim = true; }
          else e.y = groundY;
          // lazy laps around the pond
          if (dist < 1.2) e.targetWander = true;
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
        var awayX = clamp(e.x + (e.x - threat.x) * 1.8, 3, SIZE - 3);
        var awayZ = clamp(e.z + (e.z - threat.z) * 1.8, 3, SIZE - 3);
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
        e.heading += (Math.atan2(peak.x - e.x, peak.z - e.z) - e.heading) * 0; // keep facing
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
          dist = this.steerTo(e, clamp(e.x + (e.x - threat.x) * 1.6, 3, SIZE - 3), clamp(e.z + (e.z - threat.z) * 1.6, 3, SIZE - 3), 9.5, dt);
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
      if (p.type === 'flash') p.vy *= 0.9;
      if (p.life <= 0) ps.splice(i, 1);
    }
    if (ps.length > 500) ps.splice(0, ps.length - 500);
  };

  // ---- serialization (v2) -------------------------------------------------------
  World.prototype.serialize = function () {
    var fireCells = [], waterCells = [], i;
    for (i = 0; i < this.fire.length; i++) if (this.fire[i] > 0) fireCells.push(i, this.fire[i]);
    for (i = 0; i < this.water.length; i++) if (this.water[i] > 0) waterCells.push(i, this.water[i]);
    var ents = this.entities.map(function (e) {
      return { n: e.name, x: +e.x.toFixed(2), z: +e.z.toFixed(2), h: +e.heading.toFixed(2),
               e: e.elements, l: e.locomotion, f: e.flammable ? 1 : 0, b: e.behavior,
               s: e.size, g: e.glyph, c: e.color };
    });
    return { v: 2, seed: this.seed, fire: fireCells, water: waterCells, ents: ents };
  };

  World.prototype.load = function (data) {
    if (!data || data.v !== 2) return false;
    this.seed = data.seed >>> 0;
    this.generateTerrain();
    var i;
    var fc = data.fire || [];
    for (i = 0; i + 1 < fc.length; i += 2) if (fc[i] >= 0 && fc[i] < this.fire.length) this.fire[fc[i]] = Math.min(255, fc[i + 1]);
    var wc = data.water || [];
    for (i = 0; i + 1 < wc.length; i += 2) if (wc[i] >= 0 && wc[i] < this.water.length) this.water[wc[i]] = Math.min(4, wc[i + 1]);
    this.entities.length = 0;
    var self = this;
    (data.ents || []).forEach(function (d) {
      var t = { name: d.n, elements: d.e, locomotion: d.l, flammable: !!d.f,
                behavior: d.b, size: d.s, glyph: d.g, material: false, color: d.c };
      var e = self.addEntity(t, clamp(d.x, 1, SIZE - 1), clamp(d.z, 1, SIZE - 1), null);
      e.heading = d.h || 0;
    });
    this.spawnHistory.length = 0;
    this.particles.length = 0;
    return true;
  };

  global.Game = global.Game || {};
  global.Game.World = World;
  global.Game.GW = GW; global.Game.GZ = GZ; global.Game.CELL = CELL; global.Game.SIZE = SIZE;
  global.Game.FIRE_MAX = FIRE_MAX;
})(window);
