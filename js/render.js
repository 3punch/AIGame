/* ===========================================================================
 * render.js  —  Canvas renderer. Deep indigo void, thin bone-white outlines,
 * flat saturated elemental accents, slow breathing motion, bright spawn
 * flashes, and trait-clash steam/sparks where fire meets water.
 * ========================================================================= */
(function (global) {
  'use strict';

  var INDIGO = '#0b0a1a';
  var TERRAIN_FILL = '#15162e';
  var TERRAIN_TOP = '#e9e4d0';     // bone white
  var WATER = 'rgba(31,200,192,0.78)';
  var WATER_TOP = 'rgba(120,240,232,0.9)';
  var FIRE1 = 'rgba(255,106,43,';   // ember orange (alpha appended)
  var FIRE2 = 'rgba(255,180,60,';

  function Renderer(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.GW = global.Game.GW;
    this.GH = global.Game.GH;
    this.scale = 1; this.offX = 0; this.offY = 0;
    this.stars = [];
    this.t = 0;
    this.resize();
    this.makeStars();
  }

  Renderer.prototype.resize = function () {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    this.canvas.width = Math.max(1, Math.floor(w * dpr));
    this.canvas.height = Math.max(1, Math.floor(h * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.vw = w; this.vh = h;
    this.scale = Math.min(w / this.GW, h / this.GH);
    this.offX = (w - this.GW * this.scale) / 2;
    this.offY = (h - this.GH * this.scale) / 2;
  };

  Renderer.prototype.makeStars = function () {
    this.stars = [];
    var n = 90;
    for (var i = 0; i < n; i++) {
      this.stars.push({
        x: Math.random(), y: Math.random() * 0.7,
        r: Math.random() * 1.3 + 0.2,
        tw: Math.random() * Math.PI * 2
      });
    }
  };

  Renderer.prototype.sx = function (x) { return this.offX + x * this.scale; };
  Renderer.prototype.sy = function (y) { return this.offY + y * this.scale; };
  Renderer.prototype.screenToWorld = function (px, py) {
    return { x: (px - this.offX) / this.scale, y: (py - this.offY) / this.scale };
  };

  Renderer.prototype.draw = function (world, dt) {
    this.t += dt;
    var ctx = this.ctx, s = this.scale;
    // background
    ctx.fillStyle = INDIGO;
    ctx.fillRect(0, 0, this.vw, this.vh);

    this.drawStars(ctx);
    this.drawTerrain(ctx, world);
    this.drawWater(ctx, world);
    this.drawFire(ctx, world);
    this.drawEntities(ctx, world);
    this.drawParticles(ctx, world);
  };

  Renderer.prototype.drawStars = function (ctx) {
    for (var i = 0; i < this.stars.length; i++) {
      var st = this.stars[i];
      var a = 0.3 + 0.4 * (0.5 + 0.5 * Math.sin(this.t * 1.5 + st.tw));
      ctx.fillStyle = 'rgba(233,228,208,' + a.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(st.x * this.vw, st.y * this.vh, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  Renderer.prototype.drawTerrain = function (ctx, world) {
    var s = this.scale, ox = this.offX, oy = this.offY;
    ctx.fillStyle = TERRAIN_FILL;
    for (var x = 0; x < this.GW; x++) {
      var top = world.surface[x];
      var py = oy + top * s;
      var ph = (this.GH - top) * s;
      ctx.fillRect(ox + x * s, py, s + 0.6, ph);
    }
    // thin bone-white contour along the surface
    ctx.strokeStyle = TERRAIN_TOP;
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    for (var x2 = 0; x2 < this.GW; x2++) {
      var yy = oy + world.surface[x2] * s;
      var xx = ox + x2 * s;
      if (x2 === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  };

  Renderer.prototype.drawWater = function (ctx, world) {
    var s = this.scale, m = world.mat;
    ctx.fillStyle = WATER;
    for (var y = 0; y < this.GH; y++) {
      for (var x = 0; x < this.GW; x++) {
        if (m[world.idx(x, y)] !== global.Game.MAT.WATER) continue;
        var px = this.sx(x), py = this.sy(y);
        ctx.fillRect(px, py, s + 0.6, s + 0.6);
        // lighter top edge when cell above is empty
        if (y === 0 || m[world.idx(x, y - 1)] !== global.Game.MAT.WATER) {
          ctx.fillStyle = WATER_TOP;
          ctx.fillRect(px, py, s + 0.6, Math.max(1, s * 0.25));
          ctx.fillStyle = WATER;
        }
      }
    }
  };

  Renderer.prototype.drawFire = function (ctx, world) {
    var s = this.scale, m = world.mat, fl = world.fireLife;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var y = 0; y < this.GH; y++) {
      for (var x = 0; x < this.GW; x++) {
        var i = world.idx(x, y);
        if (m[i] !== global.Game.MAT.FIRE) continue;
        var flick = 0.55 + 0.45 * Math.sin(this.t * 14 + (x * 3 + y * 7));
        var lifeF = Math.min(1, fl[i] / 60);
        var a = flick * (0.4 + 0.6 * lifeF);
        ctx.fillStyle = FIRE2 + (a * 0.9).toFixed(3) + ')';
        ctx.fillRect(this.sx(x) - s * 0.15, this.sy(y) - s * 0.15, s * 1.3, s * 1.3);
        ctx.fillStyle = FIRE1 + (a).toFixed(3) + ')';
        ctx.fillRect(this.sx(x), this.sy(y), s + 0.6, s + 0.6);
      }
    }
    ctx.restore();
  };

  Renderer.prototype.drawEntities = function (ctx, world) {
    var s = this.scale;
    for (var i = 0; i < world.entities.length; i++) {
      var e = world.entities[i];
      var cx = this.sx(e.x), cy = this.sy(e.y);
      var r = Math.max(3, e.size * s * 1.1);
      var age = e.age || 0;   // seconds since this being spawned (survives resets)
      // bright spawn flash ring
      if (age < 0.5) {
        var fa = 1 - age / 0.5;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(255,255,255,' + (fa * 0.6).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(cx, cy, r * (1.6 + (1 - fa) * 2.5), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // glow for fire beings
      if (e.elements.indexOf('fire') >= 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(255,120,40,0.25)';
        ctx.beginPath(); ctx.arc(cx, cy, r * 1.8, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      // body: flat accent fill + thin bone-white outline
      ctx.fillStyle = e.color;
      ctx.strokeStyle = TERRAIN_TOP;
      ctx.lineWidth = 1.6;
      this.drawGlyph(ctx, e, cx, cy, r);
      ctx.stroke();
    }
  };

  Renderer.prototype.drawGlyph = function (ctx, e, cx, cy, r) {
    ctx.beginPath();
    switch (e.glyph) {
      case 'bird':
        ctx.ellipse(cx, cy, r, r * 0.62, 0, 0, Math.PI * 2);
        break;
      case 'fish':
        ctx.ellipse(cx, cy, r * 1.2, r * 0.7, 0, 0, Math.PI * 2);
        break;
      case 'rock':
        ctx.moveTo(cx - r, cy + r * 0.7);
        ctx.lineTo(cx - r * 0.7, cy - r * 0.8);
        ctx.lineTo(cx + r * 0.5, cy - r);
        ctx.lineTo(cx + r, cy + r * 0.4);
        ctx.closePath();
        break;
      case 'plant':
        ctx.moveTo(cx, cy + r);
        ctx.lineTo(cx - r * 0.6, cy - r);
        ctx.lineTo(cx + r * 0.6, cy - r * 0.7);
        ctx.lineTo(cx, cy + r);
        break;
      case 'star':
        this.starPath(ctx, cx, cy, r, r * 0.45, 5);
        break;
      case 'bug':
        ctx.ellipse(cx, cy, r * 0.7, r * 0.55, 0, 0, Math.PI * 2);
        break;
      case 'reptile':
        ctx.ellipse(cx, cy, r * 1.25, r * 0.6, 0, 0, Math.PI * 2);
        break;
      case 'cloud':
        ctx.ellipse(cx, cy, r * 1.2, r * 0.7, 0, 0, Math.PI * 2);
        break;
      case 'flame':
        ctx.moveTo(cx, cy - r);
        ctx.quadraticCurveTo(cx + r, cy, cx, cy + r);
        ctx.quadraticCurveTo(cx - r, cy, cx, cy - r);
        break;
      case 'drop':
        ctx.moveTo(cx, cy - r);
        ctx.quadraticCurveTo(cx + r * 0.9, cy + r * 0.2, cx, cy + r);
        ctx.quadraticCurveTo(cx - r * 0.9, cy + r * 0.2, cx, cy - r);
        break;
      case 'beast':
      case 'prey':
      case 'object':
      case 'wood':
      default:
        ctx.ellipse(cx, cy, r, r * 0.85, 0, 0, Math.PI * 2);
        break;
    }
    ctx.fill();
  };

  Renderer.prototype.starPath = function (ctx, cx, cy, outer, inner, points) {
    var rot = -Math.PI / 2, step = Math.PI / points;
    ctx.moveTo(cx + Math.cos(rot) * outer, cy + Math.sin(rot) * outer);
    for (var i = 0; i < points; i++) {
      rot += step; ctx.lineTo(cx + Math.cos(rot) * inner, cy + Math.sin(rot) * inner);
      rot += step; ctx.lineTo(cx + Math.cos(rot) * outer, cy + Math.sin(rot) * outer);
    }
    ctx.closePath();
  };

  Renderer.prototype.drawParticles = function (ctx, world) {
    ctx.save();
    for (var i = 0; i < world.particles.length; i++) {
      var p = world.particles[i];
      var a = Math.max(0, p.life / p.max);
      var px = this.sx(p.x), py = this.sy(p.y);
      if (p.type === 'flash') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(255,255,255,' + (a * 0.7).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(px, py, (p.r || 4) * this.scale * (0.5 + (1 - a)), 0, Math.PI * 2); ctx.fill();
      } else if (p.type === 'steam') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(220,230,255,' + (a * 0.5).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(px, py, (2 + (1 - a) * 5), 0, Math.PI * 2); ctx.fill();
        // a few ember sparks make the "fight" read
        if (Math.random() < 0.06) {
          ctx.fillStyle = 'rgba(255,150,60,' + a.toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(px + (Math.random() - 0.5) * 6, py + (Math.random() - 0.5) * 6, 1.2, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    ctx.restore();
  };

  global.Game = global.Game || {};
  global.Game.Renderer = Renderer;
})(window);
