/* ===========================================================================
 * world.js  —  The living simulation. A side-view sandbox:
 *   - a procedural solid terrain (rolling hills + cliffs)
 *   - grid material for fire & water (spread / flow / flood / clash)
 *   - free entities (creatures & objects) with traits & instincts
 *   - fusion of two words into one being
 * Terrain is deterministic from a seed so a world can be shared & rebuilt.
 * ========================================================================= */
(function (global) {
  'use strict';

  var GW = 160, GH = 96;            // grid dimensions (cells)
  var MAT_EMPTY = 0, MAT_FIRE = 1, MAT_WATER = 2;
  var FIRE_LIFE = 200;               // ticks a fire cell lives

  // ---- seeded RNG ---------------------------------------------------------
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function World(seed) {
    this.GW = GW; this.GH = GH;
    this.seed = (seed >>> 0) || ((Math.random() * 0xffffffff) >>> 0);
    this.solid = new Uint8Array(GW * GH);
    this.mat = new Uint8Array(GW * GH);
    this.fireLife = new Uint8Array(GW * GH);
    this.surface = new Int16Array(GW);     // top solid row per column
    this.entities = [];
    this.particles = [];
    this.idCounter = 1;
    this.spawnHistory = [];
    this.time = 0;
    this.generateTerrain();
  }

  World.prototype.idx = function (x, y) { return y * GW + x; };

  World.prototype.generateTerrain = function () {
    var rng = mulberry32(this.seed);
    this.solid.fill(0); this.mat.fill(0); this.fireLife.fill(0);
    this.entities.length = 0; this.particles.length = 0; this.spawnHistory.length = 0;

    var base = Math.floor(GH * 0.60);
    var nCtrl = 18;
    var ctrl = [];
    for (var i = 0; i < nCtrl; i++) ctrl.push(rng());

    // a couple of cliffs / plateaus
    var cliffs = [];
    var nCliffs = 2 + (rng() < 0.5 ? 1 : 0);
    for (var c = 0; c < nCliffs; c++) {
      cliffs.push({ x: Math.floor(rng() * (GW - 30)) + 10, w: 8 + Math.floor(rng() * 14), h: 14 + Math.floor(rng() * 22) });
    }

    function noiseAt(col) {
      var f = col / GW * (nCtrl - 1);
      var i0 = Math.floor(f), i1 = Math.min(i0 + 1, nCtrl - 1);
      var t = f - i0;
      t = t * t * (3 - 2 * t);
      return ctrl[i0] * (1 - t) + ctrl[i1] * t;       // 0..1
    }

    for (var x = 0; x < GW; x++) {
      var n = noiseAt(x);
      var surf = Math.floor(base - (n - 0.5) * GH * 0.34);
      for (var ci = 0; ci < cliffs.length; ci++) {
        var cl = cliffs[ci];
        if (x >= cl.x && x < cl.x + cl.w) {
          var dist = Math.min(x - cl.x, cl.x + cl.w - 1 - x);
          var raise = Math.floor(cl.h * Math.min(1, dist / 2));
          surf -= raise;
        }
      }
      surf = Math.max(4, Math.min(GH - 2, surf));
      this.surface[x] = surf;
      for (var y = surf; y < GH; y++) this.solid[this.idx(x, y)] = 1;
    }
  };

  // ---- spawning -----------------------------------------------------------
  World.prototype.spawnWord = function (text) {
    if (!text) return null;
    var words = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) return null;

    var t = global.Vocab.get(words[0]);
    if (!t) return null;

    var record = { entities: [], cells: [] };

    if (words.length >= 2) {
      // FUSION of two words -> one being carrying traits from both.
      var t1 = global.Vocab.get(words[0]);
      var t2 = global.Vocab.get(words[1]);
      var fused = global.Vocab.merge(t1, t2);
      var e = this.addEntity(fused, this.randomX(), 10, record);
      this.spawnHistory.push(record);
      this.flashAt(e.x, e.y);
      return e;
    }

    if (t.material) {
      // Raw element: becomes grid material that spreads / flows.
      var x = this.randomX();
      var y = 8;
      var r = t.elements[0] === 'water' ? 3 : 2;
      for (var dy = -r; dy <= r; dy++) {
        for (var dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy > r * r) continue;
          var cx = x + dx, cy = y + dy;
          if (cx < 0 || cx >= GW || cy < 0 || cy >= GH) continue;
          var id = this.idx(cx, cy);
          if (this.solid[id]) continue;
          if (t.elements[0] === 'fire') { this.mat[id] = MAT_FIRE; this.fireLife[id] = FIRE_LIFE; }
          else { this.mat[id] = MAT_WATER; }
          record.cells.push(id);
        }
      }
      this.spawnHistory.push(record);
      this.flashAt(x, y);
      return null;
    }

    // Normal word -> an entity being.
    var ent = this.addEntity(t, this.randomX(), 8, record);
    this.spawnHistory.push(record);
    this.flashAt(ent.x, ent.y);
    return ent;
  };

  World.prototype.randomX = function () { return 6 + Math.floor(Math.random() * (GW - 12)); };

  World.prototype.addEntity = function (t, x, y, record) {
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
      material: t.material,
      x: x, y: y,
      vx: 0, vy: 0,
      age: 0,
      spawnTime: this.time,
      dead: false,
      facing: Math.random() < 0.5 ? -1 : 1,
      bob: Math.random() * Math.PI * 2,
      life: t.elements.indexOf('fire') >= 0 ? 900 : Infinity   // fire beings burn ~15s (dt-scaled)
    };
    this.entities.push(e);
    if (record) record.entities.push(e.id);
    return e;
  };

  World.prototype.flashAt = function (x, y) {
    this.particles.push({ x: x, y: y, vx: 0, vy: 0, life: 22, max: 22, type: 'flash', r: 6 });
  };

  // Click-to-remove the entity under a world-space point.
  World.prototype.removeAt = function (wx, wy) {
    for (var i = this.entities.length - 1; i >= 0; i--) {
      var e = this.entities[i];
      var d = Math.hypot(e.x - wx, e.y - wy);
      if (d < Math.max(2, e.size * 2)) {
        e.dead = true;
        this.particles.push({ x: e.x, y: e.y, vx: 0, vy: -0.2, life: 16, max: 16, type: 'flash', r: e.size * 2 });
        return true;
      }
    }
    return false;
  };

  World.prototype.undo = function () {
    var rec = this.spawnHistory.pop();
    if (!rec) return false;
    var ids = rec.entities;
    this.entities = this.entities.filter(function (e) { return ids.indexOf(e.id) < 0; });
    for (var i = 0; i < rec.cells.length; i++) {
      var id = rec.cells[i];
      this.mat[id] = MAT_EMPTY; this.fireLife[id] = 0;
    }
    return true;
  };

  World.prototype.clearAll = function () {
    this.mat.fill(0); this.fireLife.fill(0);
    this.entities.length = 0; this.particles.length = 0; this.spawnHistory.length = 0;
  };

  // ---- queries ------------------------------------------------------------
  World.prototype.surfaceAt = function (x) {
    var col = Math.max(0, Math.min(GW - 1, Math.floor(x)));
    return this.surface[col];
  };
  World.prototype.isSolid = function (x, y) {
    var xi = Math.floor(x), yi = Math.floor(y);
    if (xi < 0 || xi >= GW || yi < 0 || yi >= GH) return false;
    return this.solid[this.idx(xi, yi)] === 1;
  };
  World.prototype.matAt = function (x, y) {
    var xi = Math.floor(x), yi = Math.floor(y);
    if (xi < 0 || xi >= GW || yi < 0 || yi >= GH) return MAT_EMPTY;
    return this.mat[this.idx(xi, yi)];
  };

  // ---- per-frame update ---------------------------------------------------
  World.prototype.tick = function (dt) {
    this.time += dt;
    this.updateMaterials();
    this.updateEntities(dt);
    this.updateParticles(dt);
    if (this.entities.some(function (e) { return e.dead; })) {
      this.entities = this.entities.filter(function (e) { return !e.dead; });
    }
  };

  // --- material cellular automata -----------------------------------------
  World.prototype.updateMaterials = function () {
    var m = this.mat, fl = this.fireLife, solid = this.solid;
    var i, x, y;

    // FIRE: falls like embers to the ground, creeps sideways along the
    // surface and upward into air, dies on water contact (steam clash).
    // Scanned bottom-up so a falling cell moves once per tick.
    for (y = GH - 1; y >= 0; y--) {
      for (x = 0; x < GW; x++) {
        i = this.idx(x, y);
        if (m[i] !== MAT_FIRE) continue;
        if (fl[i] <= 0) { m[i] = MAT_EMPTY; continue; }
        fl[i]--;

        // clash with adjacent water -> steam, fire dies, water stays
        var clashed = false;
        var nb = [[1,0],[-1,0],[0,1],[0,-1]];
        for (var n = 0; n < 4; n++) {
          var nx = x + nb[n][0], ny = y + nb[n][1];
          if (nx < 0 || nx >= GW || ny < 0 || ny >= GH) continue;
          var ni = this.idx(nx, ny);
          if (m[ni] === MAT_WATER) {
            clashed = true;
            if (Math.random() < 0.4) {
              this.particles.push({ x: nx, y: ny, vx: (Math.random()-0.5)*0.3, vy: -0.4 - Math.random()*0.3, life: 28, max: 28, type: 'steam', r: 2 });
            }
          }
        }
        if (clashed) { m[i] = MAT_EMPTY; fl[i] = 0; continue; }

        // fall: straight down, else diagonally (burning embers dropping)
        var fell = false;
        if (y < GH - 1) {
          var below = this.idx(x, y + 1);
          if (solid[below] === 0 && m[below] === MAT_EMPTY) {
            m[below] = MAT_FIRE; fl[below] = fl[i]; m[i] = MAT_EMPTY; fl[i] = 0; fell = true;
          } else if (Math.random() < 0.6) {
            var dxn = x + (Math.random() < 0.5 ? -1 : 1);
            if (dxn >= 0 && dxn < GW) {
              var dn = this.idx(dxn, y + 1);
              if (solid[dn] === 0 && m[dn] === MAT_EMPTY) {
                m[dn] = MAT_FIRE; fl[dn] = fl[i]; m[i] = MAT_EMPTY; fl[i] = 0; fell = true;
              }
            }
          }
        }
        if (fell) continue;

        // resting on ground (or against solid): spread sideways along the
        // surface, and creep upward into air more slowly.
        if (fl[i] > 10) {
          var sides = [[1,0],[-1,0]];
          for (var sn = 0; sn < 2; sn++) {
            if (Math.random() > 0.07) continue;
            var sx2 = x + sides[sn][0];
            if (sx2 < 0 || sx2 >= GW) continue;
            var si = this.idx(sx2, y);
            if (m[si] === MAT_EMPTY && solid[si] === 0) {
              m[si] = MAT_FIRE; fl[si] = Math.min(FIRE_LIFE, fl[i] - 8);
            }
          }
          if (Math.random() < 0.04 && y > 0) {
            var up = this.idx(x, y - 1);
            if (m[up] === MAT_EMPTY && solid[up] === 0) { m[up] = MAT_FIRE; fl[up] = Math.min(FIRE_LIFE, fl[i] - 8); }
          }
        }
      }
    }

    // WATER: falling-sand flow that pools in basins and floods low ground.
    for (var pass = 0; pass < 2; pass++) {
      var dir = pass === 0 ? 1 : -1;
      for (y = GH - 2; y >= 0; y--) {
        var xStart = dir === 1 ? 0 : GW - 1;
        var xEnd = dir === 1 ? GW : -1;
        for (x = xStart; x !== xEnd; x += dir) {
          i = this.idx(x, y);
          if (m[i] !== MAT_WATER) continue;
          var below2 = this.idx(x, y + 1);
          if (solid[below2] === 0 && m[below2] === MAT_EMPTY) { m[below2] = MAT_WATER; m[i] = MAT_EMPTY; continue; }
          var dl = (x > 0) ? this.idx(x - 1, y + 1) : -1;
          var dr = (x < GW - 1) ? this.idx(x + 1, y + 1) : -1;
          if (dl >= 0 && solid[dl] === 0 && m[dl] === MAT_EMPTY) { m[dl] = MAT_WATER; m[i] = MAT_EMPTY; continue; }
          if (dr >= 0 && solid[dr] === 0 && m[dr] === MAT_EMPTY) { m[dr] = MAT_WATER; m[i] = MAT_EMPTY; continue; }
          var sl = (x > 0) ? this.idx(x - 1, y) : -1;
          var sr = (x < GW - 1) ? this.idx(x + 1, y) : -1;
          var leftOK = sl >= 0 && solid[sl] === 0 && m[sl] === MAT_EMPTY;
          var rightOK = sr >= 0 && solid[sr] === 0 && m[sr] === MAT_EMPTY;
          if (leftOK && rightOK) { if (dir === 1) { m[sl] = MAT_WATER; m[i] = MAT_EMPTY; } else { m[sr] = MAT_WATER; m[i] = MAT_EMPTY; } continue; }
          if (leftOK) { m[sl] = MAT_WATER; m[i] = MAT_EMPTY; continue; }
          if (rightOK) { m[sr] = MAT_WATER; m[i] = MAT_EMPTY; continue; }
        }
      }
    }
  };

  // --- entity update --------------------------------------------------------
  World.prototype.updateEntities = function (dt) {
    var G = 42;                  // gravity (cells/s^2)
    for (var k = 0; k < this.entities.length; k++) {
      var e = this.entities[k];
      e.age += dt;
      e.bob += dt * 2;
      var hasFire = e.elements.indexOf('fire') >= 0;
      var hasWater = e.elements.indexOf('water') >= 0;

      var ground = this.surfaceAt(e.x);
      if (e.locomotion === 'static') {
        e.vx = 0; e.vy = 0;
        e.y = ground - e.size;
      } else if (e.locomotion === 'grounded') {
        if (e.y < ground - e.size - 0.05) {
          e.vy += G * dt; e.y += e.vy * dt;
        } else {
          e.y = ground - e.size; e.vy = 0;
          this.steer(e, dt, e.behavior === 'predator' ? 7.5 : 6);
        }
        if (this.isSolid(e.x, e.y + e.size)) e.y = ground - e.size;
      } else if (e.locomotion === 'flying') {
        var cruise = this.flyCruise(e, ground);
        var spring = e.settled ? 6 : 1.5;
        e.vy += ((cruise) - e.y) * spring * dt;
        e.vy *= 0.9;
        e.y += e.vy * dt + (e.settled ? 0 : Math.sin(e.bob) * 0.15);
        if (e.behavior === 'settle') { e.x += e.vx * dt; }   // flyCruise steers it
        else this.steer(e, dt, 9);
      } else if (e.locomotion === 'flowing') {
        var w = this.nearestWater(e.x, e.y);
        if (w) {
          e.vx += (w.x - e.x) * 0.8 * dt;
          e.vy += (w.y - e.y) * 0.8 * dt;
        } else {
          if (e.y < ground - e.size - 0.05) { e.vy += G * dt; }
          else { e.y = ground - e.size; e.vy = 0; }
          this.steer(e, dt, 6);
        }
        e.vx *= 0.92; e.vy *= 0.92;
        e.x += e.vx * dt; e.y += e.vy * dt;
      } else if (e.locomotion === 'rising') {
        e.vy -= 8 * dt; e.vx += (Math.random() - 0.5) * 4 * dt;
        e.vx *= 0.95;
        e.x += e.vx * dt; e.y += e.vy * dt;
      }

      if (e.x < 1) { e.x = 1; e.vx = Math.abs(e.vx); }
      if (e.x > GW - 1) { e.x = GW - 1; e.vx = -Math.abs(e.vx); }
      if (e.y < 1) { e.y = 1; e.vy = Math.abs(e.vy); }

      // predation: instincts have consequences — reach prey, catch it
      if (e.behavior === 'predator') {
        for (var pi = 0; pi < this.entities.length; pi++) {
          var preyEnt = this.entities[pi];
          if (preyEnt === e || preyEnt.dead) continue;
          if (preyEnt.behavior === 'predator' || preyEnt.locomotion === 'static') continue;
          var catchR = Math.max(1.2, e.size + preyEnt.size);
          if (Math.hypot(preyEnt.x - e.x, preyEnt.y - e.y) < catchR) {
            preyEnt.dead = true;
            this.particles.push({ x: preyEnt.x, y: preyEnt.y, vx: 0, vy: -0.3, life: 16, max: 16, type: 'flash', r: preyEnt.size * 2 });
          }
        }
      }

      // fire entity deposits fire (the "aura")
      if (hasFire && Math.random() < 0.35) this.depositFire(e);

      // water being douses adjacent fire
      if (hasWater) {
        var nb2 = [[1,0],[-1,0],[0,1],[0,-1]];
        for (var n = 0; n < 4; n++) {
          var mx = Math.floor(e.x) + nb2[n][0], my = Math.floor(e.y) + nb2[n][1];
          if (mx < 0 || mx >= GW || my < 0 || my >= GH) continue;
          var mi = this.idx(mx, my);
          if (this.mat[mi] === MAT_FIRE) {
            this.mat[mi] = MAT_EMPTY; this.fireLife[mi] = 0;
            this.particles.push({ x: mx, y: my, vx: 0, vy: -0.4, life: 22, max: 22, type: 'steam', r: 2 });
          }
        }
      }

      // flammable being ignites when fire touches it (3x3 neighbourhood)
      var ignited = false;
      if (e.flammable) {
        for (var iy = Math.floor(e.y) - 1; iy <= Math.floor(e.y) + 1 && !ignited; iy++) {
          for (var ix = Math.floor(e.x) - 1; ix <= Math.floor(e.x) + 1; ix++) {
            if (this.matAt(ix, iy) === MAT_FIRE) { ignited = true; break; }
          }
        }
      }
      if (ignited) {
        this.depositFire(e);
        e.dead = true;
        this.particles.push({ x: e.x, y: e.y, vx: 0, vy: -0.3, life: 18, max: 18, type: 'flash', r: e.size * 2 });
        continue;
      }

      // fire beings burn out
      if (hasFire) {
        e.life -= dt * 60;
        if (e.life <= 0) { e.dead = true; this.particles.push({ x: e.x, y: e.y, vx: 0, vy: -0.3, life: 16, max: 16, type: 'flash', r: e.size * 2 }); }
      }
    }
  };

  World.prototype.steer = function (e, dt, speed) {
    if (e.behavior === 'predator') {
      var prey = this.nearestOther(e, true);
      if (prey) { e.vx += Math.sign(prey.x - e.x) * speed * dt; e.facing = prey.x >= e.x ? 1 : -1; }
      else e.vx += (Math.random() - 0.5) * speed * dt;
    } else if (e.behavior === 'flee') {
      var threat = this.nearestThreat(e);
      if (threat) { e.vx += Math.sign(e.x - threat.x) * speed * dt; e.facing = threat.x <= e.x ? 1 : -1; }
      else e.vx += (Math.random() - 0.5) * speed * dt;
    } else {
      if (Math.random() < 0.01) e.facing *= -1;
      e.vx += e.facing * speed * 0.4 * dt;
    }
    e.vx = Math.max(-speed, Math.min(speed, e.vx));
    e.x += e.vx * dt;
    if (e.vx !== 0) e.facing = e.vx > 0 ? 1 : -1;
  };

  World.prototype.flyCruise = function (e, ground) {
    if (e.behavior === 'settle') {
      // Flying boulder: ease toward the highest cliff at an altitude above
      // every summit, then descend and sit on top of it.
      var target = this.nearestPeak(e.x);
      var dx = target - e.x;
      if (!e.settled && Math.abs(dx) < 3) e.settled = true;
      if (e.settled) {
        e.vx += (0 - e.vx) * 0.08;
        return this.surfaceAt(e.x) - e.size;
      }
      var desired = Math.max(-7, Math.min(7, dx * 0.25));
      e.vx += (desired - e.vx) * 0.04;
      e.facing = dx >= 0 ? 1 : -1;
      return Math.min(ground - 16 - (e.size * 4), this.surfaceAt(target) - 10);
    }
    return ground - 16 - (e.size * 6) - Math.sin(e.bob) * 2;
  };

  World.prototype.nearestPeak = function (x) {
    var bestX = x, bestH = -1;
    for (var c = 2; c < GW - 2; c += 2) {
      var h = GH - this.surface[c];
      if (h > bestH) { bestH = h; bestX = c; }
    }
    return bestX;
  };

  World.prototype.nearestOther = function (e, preyOnly) {
    var best = null, bd = 1e9;
    for (var i = 0; i < this.entities.length; i++) {
      var o = this.entities[i];
      if (o === e || o.dead) continue;
      if (preyOnly && (o.behavior === 'predator')) continue;
      var d = Math.abs(o.x - e.x) + Math.abs(o.y - e.y) * 0.5;
      if (d < bd && d < 40) { bd = d; best = o; }
    }
    return best;
  };

  World.prototype.nearestThreat = function (e) {
    var best = null, bd = 1e9;
    for (var y = Math.max(0, Math.floor(e.y) - 6); y < Math.min(GH, Math.floor(e.y) + 6); y++) {
      for (var x = Math.max(0, Math.floor(e.x) - 6); x < Math.min(GW, Math.floor(e.x) + 6); x++) {
        if (this.mat[this.idx(x, y)] === MAT_FIRE) {
          var d = Math.abs(x - e.x) + Math.abs(y - e.y);
          if (d < bd) { bd = d; best = { x: x, y: y }; }
        }
      }
    }
    var p = this.nearestOther(e, false);
    if (p && p.behavior === 'predator') {
      var d2 = Math.abs(p.x - e.x) + Math.abs(p.y - e.y);
      if (d2 < bd) best = p;
    }
    return best;
  };

  World.prototype.nearestWater = function (x, y) {
    var best = null, bd = 1e9;
    var r = 22;
    for (var yy = Math.max(0, Math.floor(y) - r); yy < Math.min(GH, Math.floor(y) + r); yy++) {
      for (var xx = Math.max(0, Math.floor(x) - r); xx < Math.min(GW, Math.floor(x) + r); xx++) {
        if (this.mat[this.idx(xx, yy)] === MAT_WATER) {
          var d = (xx - x) * (xx - x) + (yy - y) * (yy - y);
          if (d < bd) { bd = d; best = { x: xx, y: yy }; }
        }
      }
    }
    return best;
  };

  World.prototype.depositFire = function (e) {
    var r = 1;
    for (var dy = -r; dy <= r; dy++) {
      for (var dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r) continue;
        var cx = Math.floor(e.x) + dx, cy = Math.floor(e.y) + dy;
        if (cx < 0 || cx >= GW || cy < 0 || cy >= GH) continue;
        var i = this.idx(cx, cy);
        if (this.solid[i] === 1) continue;
        if (this.mat[i] === MAT_WATER) continue;
        if (this.mat[i] === MAT_EMPTY || this.mat[i] === MAT_FIRE) {
          this.mat[i] = MAT_FIRE; this.fireLife[i] = FIRE_LIFE;
        }
      }
    }
  };

  // --- particles ------------------------------------------------------------
  World.prototype.updateParticles = function (dt) {
    var ps = this.particles;
    for (var i = ps.length - 1; i >= 0; i--) {
      var p = ps[i];
      p.life -= dt * 60;
      p.x += (p.vx || 0) * dt * 6;
      p.y += (p.vy || 0) * dt * 6;
      if (p.type === 'steam') p.vy -= 0.01;
      if (p.life <= 0) ps.splice(i, 1);
    }
    if (ps.length > 400) ps.splice(0, ps.length - 400);
  };

  // ---- serialization for save / share ------------------------------------
  World.prototype.serialize = function () {
    var rle = [];
    var m = this.mat, i = 0, L = m.length;
    while (i < L) {
      var v = m[i], c = 1;
      while (i + c < L && m[i + c] === v && c < 65535) c++;
      rle.push(v, c); i += c;
    }
    var ents = this.entities.map(function (e) {
      return { n: e.name, x: +e.x.toFixed(2), y: +e.y.toFixed(2), e: e.elements, l: e.locomotion,
               f: e.flammable ? 1 : 0, b: e.behavior, s: e.size, g: e.glyph, c: e.color };
    });
    return { v: 1, seed: this.seed, rle: rle, ents: ents };
  };

  World.prototype.load = function (data) {
    if (!data || data.v !== 1) return false;
    this.seed = data.seed >>> 0;
    this.generateTerrain();
    var rle = data.rle, i = 0, k = 0;
    while (i < this.mat.length && k < rle.length) {
      var v = rle[k], c = rle[k + 1]; k += 2;
      for (var j = 0; j < c && i < this.mat.length; j++, i++) {
        this.mat[i] = v;
        this.fireLife[i] = v === MAT_FIRE ? 40 : 0;
      }
    }
    this.entities.length = 0;
    var self = this;
    (data.ents || []).forEach(function (d) {
      var t = { name: d.n, elements: d.e, locomotion: d.l, flammable: !!d.f,
                behavior: d.b, size: d.s, glyph: d.g, material: false, color: d.c };
      self.addEntity(t, d.x, d.y, null);
    });
    this.spawnHistory.length = 0;
    this.particles.length = 0;
    return true;
  };

  global.Game = global.Game || {};
  global.Game.World = World;
  global.Game.MAT = { EMPTY: MAT_EMPTY, FIRE: MAT_FIRE, WATER: MAT_WATER };
  global.Game.GW = GW; global.Game.GH = GH;
})(window);
