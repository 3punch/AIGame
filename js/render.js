/* ===========================================================================
 * render.js  —  A tiny software 3D renderer on a 2D canvas (no libraries,
 * fully offline). Perspective camera orbiting a blocky voxel-ish world:
 * terrain columns with grass/dirt/stone/snow, translucent water blocks,
 * cone flames, and box-built creatures from models.js. Faces are shaded
 * by a fixed sun and drawn back-to-front (painter's algorithm).
 * Drag to orbit, wheel/pinch to zoom (handled in main.js).
 * ========================================================================= */
(function (global) {
  'use strict';

  var LIGHT = norm3([0.42, 0.85, 0.32]);
  var SKY_TOP = '#6ec3f7', SKY_BOT = '#dff4ff';

  function norm3(v) {
    var l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  }
  function cross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }
  function rotX(v, a) { var c = Math.cos(a), s = Math.sin(a); return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c]; }
  function rotY(v, a) { var c = Math.cos(a), s = Math.sin(a); return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]; }
  function rotZ(v, a) { var c = Math.cos(a), s = Math.sin(a); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]]; }
  function applyRot(v, r) { return rotZ(rotY(rotX(v, r[0]), r[1]), r[2]); }

  var rgbCache = {};
  function hexRgb(hex) {
    if (rgbCache[hex]) return rgbCache[hex];
    var h = hex.replace('#', '');
    var c = [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
    rgbCache[hex] = c;
    return c;
  }
  function css(c, alpha) {
    return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (alpha === undefined ? 1 : alpha) + ')';
  }
  function hash2(x, z) {
    var s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
    return s - Math.floor(s);
  }

  // ---- local shape geometry: faces with outward normals ---------------------
  function quadNormal(pts) {
    var a = pts[0], b = pts[1], c = pts[2];
    var u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    var v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    var n = norm3(cross(u, v));
    // orient away from shape centre (origin)
    var cx = 0, cy = 0, cz = 0;
    for (var i = 0; i < pts.length; i++) { cx += pts[i][0]; cy += pts[i][1]; cz += pts[i][2]; }
    if (n[0] * cx + n[1] * cy + n[2] * cz < 0) n = [-n[0], -n[1], -n[2]];
    return n;
  }

  function shapeFaces(shape, d, seg) {
    var hx = d[0] / 2, hy = d[1] / 2, hz = d[2] / 2;
    var faces = [];
    function F(pts, n) { faces.push({ pts: pts, n: n || quadNormal(pts) }); }
    var i, a;
    if (shape === 'box') {
      var c = [[-hx,-hy,-hz],[hx,-hy,-hz],[hx,hy,-hz],[-hx,hy,-hz],
               [-hx,-hy,hz],[hx,-hy,hz],[hx,hy,hz],[-hx,hy,hz]];
      F([c[4],c[5],c[6],c[7]], [0,0,1]);
      F([c[1],c[0],c[3],c[2]], [0,0,-1]);
      F([c[5],c[1],c[2],c[6]], [1,0,0]);
      F([c[0],c[4],c[7],c[3]], [-1,0,0]);
      F([c[3],c[2],c[6],c[7]], [0,1,0]);
      F([c[0],c[1],c[5],c[4]], [0,-1,0]);
    } else if (shape === 'ball') {
      var lon = seg || 8, lat = 5;
      var rings = [];
      for (var j = 0; j <= lat; j++) {
        var phi = -Math.PI / 2 + Math.PI * (j / lat);
        var ring = [];
        for (i = 0; i < lon; i++) {
          a = (i / lon) * Math.PI * 2;
          ring.push([Math.cos(a) * hx * Math.cos(phi), Math.sin(phi) * hy, Math.sin(a) * hz * Math.cos(phi)]);
        }
        rings.push(ring);
      }
      for (j = 0; j < lat; j++) {
        for (i = 0; i < lon; i++) {
          var i2 = (i + 1) % lon;
          F([rings[j][i], rings[j][i2], rings[j + 1][i2], rings[j + 1][i]]);
        }
      }
    } else if (shape === 'cyl') {
      var sg = seg || 8;
      var top = [], bot = [];
      for (i = 0; i < sg; i++) {
        a = (i / sg) * Math.PI * 2;
        top.push([Math.cos(a) * hx, hy, Math.sin(a) * hz]);
        bot.push([Math.cos(a) * hx, -hy, Math.sin(a) * hz]);
      }
      for (i = 0; i < sg; i++) {
        var i3 = (i + 1) % sg;
        F([bot[i], bot[i3], top[i3], top[i]]);
        F([[0, hy, 0], top[i], top[i3]], [0, 1, 0]);
        F([[0, -hy, 0], bot[i3], bot[i]], [0, -1, 0]);
      }
    } else if (shape === 'cone') {
      var sc = seg || 8;
      var base = [];
      for (i = 0; i < sc; i++) {
        a = (i / sc) * Math.PI * 2;
        base.push([Math.cos(a) * hx, -hy, Math.sin(a) * hz]);
      }
      var apex = [0, hy, 0];
      for (i = 0; i < sc; i++) {
        var i4 = (i + 1) % sc;
        F([base[i], base[i4], apex]);
        F([[0, -hy, 0], base[i4], base[i]], [0, -1, 0]);
      }
    } else if (shape === 'wedge') {
      var A = [-hx,-hy,-hz], B = [hx,-hy,-hz], C = [hx,hy,-hz], D = [-hx,hy,-hz];
      var E = [-hx,-hy,hz], Fpx = [hx,-hy,hz];
      F([A, B, Fpx, E], [0,-1,0]);                                     // bottom
      F([B, A, D, C], [0,0,-1]);                                       // back
      F([D, C, Fpx, E], norm3([0, hz, hy]));                           // slope
      F([A, E, D], [-1,0,0]);
      F([B, C, Fpx], [1,0,0]);
    }
    return faces;
  }

  // ---- renderer -------------------------------------------------------------
  function Renderer(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.azimuth = 0.85;
    this.elevation = 0.62;
    var S0 = global.Game.SIZE || 128;
    this.radius = S0 * 1.25;
    this.target = { x: S0 / 2, y: 4, z: S0 / 2 };
    this.lightMul = 1;
    this.shakeAmpW = 0;
    this.t = 0;
    this.camPos = [0, 40, 90];
    this.right = [1, 0, 0]; this.up2 = [0, 1, 0]; this.fwd = [0, 0, -1];
    this.focal = 600;
    this.clouds = [];
    for (var i = 0; i < 10; i++) {
      this.clouds.push({
        x: Math.random() * 110 - 20, y: 25 + Math.random() * 9, z: Math.random() * 110 - 20,
        s: 0.8 + Math.random() * 0.9, v: 0.7 + Math.random() * 0.9
      });
    }
    this.resize();
    this.calcCamera();
  }

  Renderer.prototype.resize = function () {
    var dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    var w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) { w = window.innerWidth || 960; h = window.innerHeight || 600; }
    this.canvas.width = Math.max(1, Math.floor(w * dpr));
    this.canvas.height = Math.max(1, Math.floor(h * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.vw = w; this.vh = h;
    this.focal = Math.max(w, h) * 0.95;
    this.calcCamera();
  };

  Renderer.prototype.calcCamera = function () {
    var az = this.azimuth, el = this.elevation, r = this.radius, tg = this.target;
    this.camPos = [
      tg.x + r * Math.cos(el) * Math.sin(az),
      tg.y + r * Math.sin(el),
      tg.z + r * Math.cos(el) * Math.cos(az)
    ];
    if (this.shakeAmpW > 0) {
      this.camPos[0] += (Math.random() - 0.5) * this.shakeAmpW;
      this.camPos[1] += (Math.random() - 0.5) * this.shakeAmpW * 0.6;
      this.camPos[2] += (Math.random() - 0.5) * this.shakeAmpW;
    }
    this.fwd = norm3([tg.x - this.camPos[0], tg.y - this.camPos[1], tg.z - this.camPos[2]]);
    this.right = norm3(cross(this.fwd, [0, 1, 0]));
    this.up2 = cross(this.right, this.fwd);
  };

  Renderer.prototype.project = function (x, y, z) {
    var rx = x - this.camPos[0], ry = y - this.camPos[1], rz = z - this.camPos[2];
    var xc = rx * this.right[0] + ry * this.right[1] + rz * this.right[2];
    var yc = rx * this.up2[0] + ry * this.up2[1] + rz * this.up2[2];
    var zc = rx * this.fwd[0] + ry * this.fwd[1] + rz * this.fwd[2];
    if (zc < 1) return null;
    var cx = this.vw / 2, cy = this.vh / 2 - this.vh * 0.04;
    return { x: cx + xc * this.focal / zc, y: cy - yc * this.focal / zc, depth: zc, scale: this.focal / zc };
  };

  // collect a face if it faces the camera
  Renderer.prototype.pushFace = function (list, worldPts, worldN, colorHexOrRgb, alpha, outline) {
    // facing test vs camera
    var cx = 0, cy = 0, cz = 0, i;
    for (i = 0; i < worldPts.length; i++) { cx += worldPts[i][0]; cy += worldPts[i][1]; cz += worldPts[i][2]; }
    var n = worldPts.length;
    cx /= n; cy /= n; cz /= n;
    var toCam = [this.camPos[0] - cx, this.camPos[1] - cy, this.camPos[2] - cz];
    if (worldN[0] * toCam[0] + worldN[1] * toCam[1] + worldN[2] * toCam[2] <= 0) return;
    var sp = [], depth = 0;
    for (i = 0; i < worldPts.length; i++) {
      var pr = this.project(worldPts[i][0], worldPts[i][1], worldPts[i][2]);
      if (!pr) return;
      sp.push(pr); depth += pr.depth;
    }
    var col = typeof colorHexOrRgb === 'string' ? hexRgb(colorHexOrRgb) : colorHexOrRgb;
    var li = (0.66 + 0.42 * Math.max(0, worldN[0] * LIGHT[0] + worldN[1] * LIGHT[1] + worldN[2] * LIGHT[2])) * (this.lightMul || 1);
    list.push({
      sp: sp, depth: depth / n, col: col, li: li,
      alpha: alpha === undefined ? 1 : alpha, outline: !!outline,
      n: worldN
    });
  };

  Renderer.prototype.addPartFaces = function (list, part, e) {
    var seg = part.s === 'ball' ? 8 : (part.s === 'cyl' || part.s === 'cone' ? 8 : 0);
    var local = shapeFaces(part.s, part.d, seg);
    var yaw = e.heading || 0;
    for (var i = 0; i < local.length; i++) {
      var f = local[i];
      var wpts = [];
      for (var j = 0; j < f.pts.length; j++) {
        var v = applyRot(f.pts[j], part.r);
        v = rotY(v, yaw);
        wpts.push([v[0] + e.x + part.p[0] * 0 + part.p[0] * Math.cos(yaw) + part.p[2] * Math.sin(yaw),
                   v[1] + e.y + part.p[1],
                   v[2] + e.z - part.p[0] * Math.sin(yaw) + part.p[2] * Math.cos(yaw)]);
      }
      var wn = rotY(applyRot(f.n, part.r), yaw);
      this.pushFace(list, wpts, wn, part.c, part.a, part.s === 'box');
    }
  };

  Renderer.prototype.addWorldShape = function (list, shape, cx, cy, cz, sx, sy, sz, color, alpha, seg) {
    var local = shapeFaces(shape, [sx, sy, sz], seg || 7);
    for (var i = 0; i < local.length; i++) {
      var f = local[i];
      var wpts = f.pts.map(function (p) { return [p[0] + cx, p[1] + cy, p[2] + cz]; });
      this.pushFace(list, wpts, f.n, color, alpha, shape === 'box');
    }
  };

  Renderer.prototype.topColor = function (h, gx, gz, wet, snow) {
    var r = hash2(gx, gz);
    if (snow && !wet && h > 2.1 && r > 0.18) return '#eef4fb';
    if (wet) return '#e4cf9a';
    if (h < 1.9) return '#ecd9a0';                       // sand at the shore
    if (h > 9.6) return '#f5f7fa';                       // snow peaks
    if (h > 8.2) return r > 0.45 ? '#aeb6c0' : '#8d97a1'; // stone high up
    if (h > 6.8) return r > 0.5 ? '#6fae5a' : '#5da354';
    var greens = ['#58b368', '#4da85e', '#67bd72', '#57a75f'];
    return greens[(r * 4) | 0];
  };

  Renderer.prototype.drawTerrain = function (list, world) {
    var GW = world.GW, GZ = world.GZ, CELL = world.CELL;
    var gx, gz, id;
    for (gz = 0; gz < GZ; gz++) {
      for (gx = 0; gx < GW; gx++) {
        id = world.idx(gx, gz);
        var h = world.heights[id];
        var x0 = gx * CELL, z0 = gz * CELL, x1 = x0 + CELL, z1 = z0 + CELL;
        var wet = world.water[id] > 0;
        var top = this.topColor(h, gx, gz, wet, world.snowT > 0);
        this.pushFace(list, [[x0, h, z0], [x1, h, z0], [x1, h, z1], [x0, h, z1]], [0, 1, 0], top, 1, true);
        // sides where neighbour is lower (or world edge -> down to 0)
        var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (var d = 0; d < 4; d++) {
          var nx = gx + dirs[d][0], nz = gz + dirs[d][1];
          var nh = 0;
          if (nx >= 0 && nx < GW && nz >= 0 && nz < GZ) nh = world.heights[world.idx(nx, nz)];
          if (h - nh < 0.06) continue;
          var sideCol = (h - nh > 0.4 && nh < h - 2.4) ? '#8d97a1' : '#8a5f38';
          var pts;
          if (dirs[d][0] === 1) pts = [[x1, h, z0], [x1, h, z1], [x1, nh, z1], [x1, nh, z0]];
          else if (dirs[d][0] === -1) pts = [[x0, h, z1], [x0, h, z0], [x0, nh, z0], [x0, nh, z1]];
          else if (dirs[d][1] === 1) pts = [[x1, h, z1], [x0, h, z1], [x0, nh, z1], [x1, nh, z1]];
          else pts = [[x0, h, z0], [x1, h, z0], [x1, nh, z0], [x0, nh, z0]];
          var nn = [dirs[d][0], 0, dirs[d][1]];
          this.pushFace(list, pts, nn, sideCol, 1, true);
        }
        // water block
        var amt = world.water[id];
        if (amt > 0) {
          var wt = h + amt * 0.35;
          var inset = 0.06;
          var wb = 'rgba(46,168,224,0.8)';
          // softer cube under the surface line
          this.pushFace(list, [[x0 + inset, wt, z0 + inset], [x1 - inset, wt, z0 + inset], [x1 - inset, wt, z1 - inset], [x0 + inset, wt, z1 - inset]], [0, 1, 0], [120, 210, 250], 0.85, false);
          this.pushFace(list, [[x0 + inset, h - 0.4, z0 + inset], [x1 - inset, h - 0.4, z0 + inset], [x1 - inset, h - 0.4, z1 - inset], [x0 + inset, h - 0.4, z1 - inset]], [0, -1, 0], [31, 150, 210], 0.55, false);
          this.pushFace(list, [[x0 + inset, wt, z1 - inset], [x1 - inset, wt, z1 - inset], [x1 - inset, h - 0.4, z1 - inset], [x0 + inset, h - 0.4, z1 - inset]], [0, 0, 1], [46, 168, 224], 0.72, false);
          this.pushFace(list, [[x1 - inset, wt, z0 + inset], [x0 + inset, wt, z0 + inset], [x0 + inset, h - 0.4, z0 + inset], [x1 - inset, h - 0.4, z0 + inset]], [0, 0, -1], [46, 168, 224], 0.72, false);
          this.pushFace(list, [[x1 - inset, wt, z1 - inset], [x1 - inset, wt, z0 + inset], [x1 - inset, h - 0.4, z0 + inset], [x1 - inset, h - 0.4, z1 - inset]], [1, 0, 0], [46, 168, 224], 0.72, false);
          this.pushFace(list, [[x0 + inset, wt, z0 + inset], [x0 + inset, wt, z1 - inset], [x0 + inset, h - 0.4, z1 - inset], [x0 + inset, h - 0.4, z0 + inset]], [-1, 0, 0], [46, 168, 224], 0.72, false);
          void wb;
        }
        // fire cone (outer orange + inner yellow flicker)
        var fl = world.fire[id];
        if (fl > 0) {
          var lf = 0.4 + 0.6 * Math.min(1, fl / 120);
          var fl_h = (1.15 + 0.4 * Math.sin(this.t * 13 + gx * 3.1 + gz * 7.7)) * lf;
          var ccx = x0 + CELL / 2, ccz = z0 + CELL / 2;
          this.addWorldShape(list, 'cone', ccx, h + fl_h / 2, ccz, CELL * 0.95 * lf, fl_h, CELL * 0.95 * lf, [255, 106, 43], 1, 6);
          this.addWorldShape(list, 'cone', ccx, h + fl_h * 0.32, ccz, CELL * 0.5 * lf, fl_h * 0.62, CELL * 0.5 * lf, [255, 201, 61], 1, 6);
        }
        // deterministic decor: grass tuft or pebble on some dry cells
        var hr = hash2(gx * 3 + 11, gz * 5 + 7);
        if (!wet && fl === 0 && h > 2 && h < 8.5) {
          if (hr < 0.16) {
            var tx2 = x0 + CELL * (0.3 + hash2(gx, gz + 9) * 0.4);
            var tz2 = z0 + CELL * (0.3 + hash2(gx + 4, gz) * 0.4);
            this.addWorldShape(list, 'cone', tx2, h + 0.32, tz2, 0.5, 0.65, 0.5, '#3f9e57', 1, 5);
          } else if (hr > 0.93) {
            var rx2 = x0 + CELL * 0.5, rz2 = z0 + CELL * 0.5;
            this.addWorldShape(list, 'ball', rx2, h + 0.18, rz2, 0.55, 0.4, 0.55, '#9aa3ad', 1, 6);
          }
        }
      }
    }
  };

  Renderer.prototype.drawClouds = function (list, dt, size) {
    var f = (size || 96) / 120; // cloud field is authored in a 120-unit sky
    for (var i = 0; i < this.clouds.length; i++) {
      var c = this.clouds[i];
      c.x += c.v * dt;
      if (c.x > 125) c.x = -25;
      var s = c.s * f;
      var cx = c.x * f, cy = c.y * f + 14, cz = c.z * f;
      this.addWorldShape(list, 'ball', cx, cy, cz, 7 * s, 2.6 * s, 4.5 * s, [255, 255, 255], 0.95, 7);
      this.addWorldShape(list, 'ball', cx - 3.4 * s, cy - 0.4 * s, cz + 0.5 * f, 4.5 * s, 1.9 * s, 3.6 * s, [255, 255, 255], 0.95, 7);
      this.addWorldShape(list, 'ball', cx + 3.6 * s, cy - 0.3 * s, cz - 0.4 * f, 4.8 * s, 2.0 * s, 3.8 * s, [248, 252, 255], 0.95, 7);
    }
  };

  Renderer.prototype.draw = function (world, dt) {
    this.t += dt;
    // camera follows the (possibly grown) world centre; weather drives light/sky
    this.target.x = world.SIZE / 2;
    this.target.z = world.SIZE / 2;
    this.target.y = 4;
    this.shakeAmpW = (world.shakeT > 0) ? world.shakeAmp : 0;
    this.lightMul = world.eclipseT > 0 ? 0.34 : (world.isNight ? 0.55 : (world.stormT > 0 ? 0.8 : (world.rainT > 0 ? 0.88 : 1)));
    this.calcCamera();
    var ctx = this.ctx;
    // sky (depends on time of day + weather)
    var skyCols = world.isNight ? ['#0b0a1a', '#241d4d', '#3a3168']
                : world.stormT > 0 ? ['#54657c', '#7d8fa8', '#a8b8c8']
                : world.rainT > 0 ? ['#7fa8c9', '#a8c8e4', '#cfe4f4']
                : [SKY_TOP, '#a8dcff', SKY_BOT];
    var grad = ctx.createLinearGradient(0, 0, 0, this.vh);
    grad.addColorStop(0, skyCols[0]);
    grad.addColorStop(0.55, skyCols[1]);
    grad.addColorStop(1, skyCols[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.vw, this.vh);
    var sunX = this.vw - 90, sunY = 78;
    if (world.isNight) {
      // stars + moon
      for (var sti = 0; sti < 90; sti++) {
        var sa2 = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(this.t * 1.7 + sti * 1.9));
        ctx.fillStyle = 'rgba(240,240,255,' + sa2.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(hash2(sti, 3) * this.vw, hash2(sti, 7) * this.vh * 0.62, 0.8 + hash2(sti, 5) * 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      var mg = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 70);
      mg.addColorStop(0, 'rgba(230,235,255,0.5)');
      mg.addColorStop(1, 'rgba(230,235,255,0)');
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(sunX, sunY, 70, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#eef0e4';
      ctx.beginPath(); ctx.arc(sunX, sunY, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(190,195,180,0.7)';
      ctx.beginPath(); ctx.arc(sunX - 8, sunY - 5, 6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(sunX + 9, sunY + 8, 4.5, 0, Math.PI * 2); ctx.fill();
    } else {
      var dimA = world.stormT > 0 ? 0.45 : 1;
      var sg = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 60);
      sg.addColorStop(0, 'rgba(255,240,170,' + (0.95 * dimA) + ')');
      sg.addColorStop(0.35, 'rgba(255,225,120,' + (0.55 * dimA) + ')');
      sg.addColorStop(1, 'rgba(255,225,120,0)');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(sunX, sunY, 60, 0, Math.PI * 2); ctx.fill();
    }

    var faces = [];
    this.drawTerrain(faces, world);
    this.drawClouds(faces, dt, world.SIZE);
    // entities (sorted with the terrain by depth)
    for (var i = 0; i < world.entities.length; i++) {
      var e = world.entities[i];
      var parts = global.Game.Models.build(e);
      for (var j = 0; j < parts.length; j++) this.addPartFaces(faces, parts[j], e);
    }
    faces.sort(function (a, b) { return b.depth - a.depth; });
    for (var f = 0; f < faces.length; f++) {
      var fc = faces[f];
      var li = fc.li;
      var col = [fc.col[0] * li, fc.col[1] * li, fc.col[2] * li];
      // gentle distance haze toward the horizon colour (thick in fog)
      var foggy = world.fogT > 0;
      var hz = Math.max(0, Math.min(1, (fc.depth - (foggy ? 35 : 85)) / 160)) * (foggy ? 0.62 : 0.22);
      if (hz > 0) {
        col = [col[0] + (200 - col[0]) * hz, col[1] + (235 - col[1]) * hz, col[2] + (255 - col[2]) * hz];
      }
      ctx.fillStyle = css(col, fc.alpha);
      ctx.beginPath();
      ctx.moveTo(fc.sp[0].x, fc.sp[0].y);
      for (var k = 1; k < fc.sp.length; k++) ctx.lineTo(fc.sp[k].x, fc.sp[k].y);
      ctx.closePath();
      ctx.fill();
      if (fc.outline) {
        ctx.strokeStyle = 'rgba(30,25,20,0.13)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // sky wonders: rainbow arc, aurora ribbons, eclipse disc (screen-space)
    if (world.rainbowT > 0) {
      var raf = Math.min(1, world.rainbowT / 2.5);
      var rcx = this.vw * 0.5, rcy = this.vh * 0.95;
      var rR = Math.min(this.vw, this.vh) * 0.88;
      var rcols = ['rgba(255,80,80,', 'rgba(255,160,60,', 'rgba(255,230,90,',
                   'rgba(90,220,120,', 'rgba(80,160,255,', 'rgba(170,110,255,'];
      ctx.save();
      for (var rbi = 0; rbi < 6; rbi++) {
        ctx.beginPath();
        ctx.arc(rcx, rcy, rR - rbi * 7, Math.PI, Math.PI * 2);
        ctx.strokeStyle = rcols[rbi] + (0.32 * raf).toFixed(3) + ')';
        ctx.lineWidth = 6;
        ctx.stroke();
      }
      ctx.restore();
    }
    if (world.auroraT > 0) {
      var aaf = Math.min(1, world.auroraT / 3);
      ctx.save();
      var acols = ['rgba(80,255,170,', 'rgba(120,220,255,', 'rgba(190,140,255,'];
      for (var abi = 0; abi < 3; abi++) {
        var baseY = this.vh * (0.09 + abi * 0.055);
        ctx.beginPath();
        for (var axx = 0; axx <= this.vw; axx += 24) {
          var ayy = baseY + Math.sin(axx * 0.008 + this.t * 0.7 + abi * 1.7) * 13
                          + Math.sin(axx * 0.021 - this.t * 1.2) * 5;
          if (axx === 0) ctx.moveTo(axx, ayy); else ctx.lineTo(axx, ayy);
        }
        ctx.lineTo(this.vw, baseY + 48);
        ctx.lineTo(0, baseY + 48);
        ctx.closePath();
        var agrad = ctx.createLinearGradient(0, baseY, 0, baseY + 48);
        agrad.addColorStop(0, acols[abi] + (0.30 * aaf).toFixed(3) + ')');
        agrad.addColorStop(1, acols[abi] + '0)');
        ctx.fillStyle = agrad;
        ctx.fill();
      }
      ctx.restore();
    }
    if (world.eclipseT > 0) {
      var exx = this.vw * 0.5, eyy = this.vh * 0.15;
      var err = Math.min(this.vw, this.vh) * 0.052;
      ctx.save();
      var egrad = ctx.createRadialGradient(exx, eyy, err * 0.6, exx, eyy, err * 3.4);
      egrad.addColorStop(0, 'rgba(255,245,210,0.38)');
      egrad.addColorStop(0.4, 'rgba(255,245,210,0.12)');
      egrad.addColorStop(1, 'rgba(255,245,210,0)');
      ctx.fillStyle = egrad;
      ctx.beginPath(); ctx.arc(exx, eyy, err * 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#10131c';
      ctx.beginPath(); ctx.arc(exx, eyy, err, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // fog veil + lightning flash (screen-space, after faces)
    if (world.fogT > 0) {
      ctx.fillStyle = 'rgba(226,238,248,0.16)';
      ctx.fillRect(0, 0, this.vw, this.vh);
    }
    if (world.lightning > 0.02) {
      ctx.fillStyle = 'rgba(245,248,255,' + (world.lightning * 0.34).toFixed(3) + ')';
      ctx.fillRect(0, 0, this.vw, this.vh);
      if (world.lightning > 0.45) {
        var boltSeed = Math.floor(this.t * 2.5);
        var bx = hash2(boltSeed, 13) * this.vw * 0.8 + this.vw * 0.1;
        ctx.strokeStyle = 'rgba(255,255,230,0.9)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(bx, -5);
        var by = 0;
        for (var bi = 0; bi < 6; bi++) {
          by += this.vh * 0.09;
          ctx.lineTo(bx + (hash2(boltSeed * 7 + bi, bi) - 0.5) * 46, by);
        }
        ctx.stroke();
      }
    }

    // soft blob shadows under beings (screen-space, after faces)
    for (var si = 0; si < world.entities.length; si++) {
      var se = world.entities[si];
      var gy = world.heightAt(se.x, se.z);
      var pr2 = this.project(se.x, gy + 0.06, se.z);
      if (!pr2) continue;
      var hAbove = Math.max(0, se.y - gy);
      var rad = Math.max(5, (1.1 + se.size) * pr2.scale * (1 / (1 + hAbove * 0.12)));
      ctx.fillStyle = 'rgba(20,30,20,' + (0.2 / (1 + hAbove * 0.25)).toFixed(3) + ')';
      ctx.beginPath();
      ctx.ellipse(pr2.x, pr2.y, rad, rad * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      // spawn flash (bright expanding ring) for the freshest beings
      if (se.age < 0.55) {
        var pc2 = this.project(se.x, se.y + 1.6, se.z);
        if (pc2) {
          var fa = 1 - se.age / 0.55;
          var rr = (1.2 + (1 - fa) * 3.2) * pc2.scale;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = 'rgba(255,255,255,' + (fa * 0.85).toFixed(3) + ')';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(pc2.x, pc2.y, rr, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,' + (fa * 0.35).toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(pc2.x, pc2.y, rr * 0.55, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      }
    }

    this.drawParticles(world);
    this.drawPrecipitation(world);
  };

  Renderer.prototype.drawPrecipitation = function (world) {
    var ctx = this.ctx, i;
    if (world.rainT > 0 || world.stormT > 0) {
      var stormy = world.stormT > 0;
      var count = stormy ? 170 : 110;
      ctx.strokeStyle = stormy ? 'rgba(190,225,255,0.75)' : 'rgba(190,225,255,0.5)';
      ctx.lineWidth = stormy ? 1.4 : 1;
      ctx.beginPath();
      for (i = 0; i < count; i++) {
        var sp = 620 + hash2(i * 1.7, 11) * 320;
        var x = (hash2(i * 1.3, 17) * (this.vw + 120) + this.t * 80) % (this.vw + 120) - 60;
        var y = (hash2(i * 2.3, 5) * this.vh + this.t * sp) % (this.vh + 40) - 20;
        ctx.moveTo(x, y);
        ctx.lineTo(x - 3, y + 14);
      }
      ctx.stroke();
    }
    if (world.snowT > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (i = 0; i < 130; i++) {
        var sx3 = (hash2(i * 3.1, 19) * this.vw + this.t * 24 + Math.sin(this.t * 1.4 + i) * 9) % this.vw;
        if (sx3 < 0) sx3 += this.vw;
        var sy3 = (hash2(i * 2.7, 23) * this.vh + this.t * (52 + hash2(i, 29) * 48)) % (this.vh + 16);
        ctx.beginPath();
        ctx.arc(sx3, sy3, 1.3 + hash2(i, 31) * 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  Renderer.prototype.drawParticles = function (world) {
    var ctx = this.ctx;
    ctx.save();
    for (var i = 0; i < world.particles.length; i++) {
      var p = world.particles[i];
      var pr = this.project(p.x, p.y, p.z);
      if (!pr) continue;
      var lifeF = Math.max(0, p.life / p.max);
      if (p.type === 'flash') {
        ctx.globalCompositeOperation = 'lighter';
        var fade = 1 - lifeF;
        ctx.fillStyle = 'rgba(255,255,255,' + (lifeF * 0.55).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, ((p.r || 2) * (0.5 + fade * 1.4)) * pr.scale, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'steam') {
        ctx.globalCompositeOperation = 'source-over';
        var sr = (0.55 + (1 - lifeF) * 1.7) * pr.scale;
        ctx.fillStyle = 'rgba(244,249,255,' + (lifeF * 0.6).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(pr.x, pr.y, sr, 0, Math.PI * 2); ctx.fill();
        if (Math.random() < 0.05) {
          ctx.fillStyle = 'rgba(255,150,60,' + lifeF.toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(pr.x + (Math.random() - 0.5) * 8, pr.y + (Math.random() - 0.5) * 8, 1.6, 0, Math.PI * 2); ctx.fill();
        }
      } else if (p.type === 'dust') {
        ctx.globalCompositeOperation = 'source-over';
        var dr2 = (0.7 + (1 - lifeF) * 2.2) * pr.scale;
        if (p.color) { ctx.globalAlpha = lifeF * 0.55; ctx.fillStyle = p.color; }
        else ctx.fillStyle = 'rgba(195,165,115,' + (lifeF * 0.5).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(pr.x, pr.y, dr2, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      } else if (p.type === 'wind') {
        ctx.globalCompositeOperation = 'source-over';
        var tail = this.project(p.x - p.vx * 0.07, p.y - p.vy * 0.07, p.z - p.vz * 0.07);
        if (tail) {
          ctx.strokeStyle = 'rgba(255,255,255,' + (lifeF * 0.65).toFixed(3) + ')';
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(tail.x, tail.y); ctx.lineTo(pr.x, pr.y); ctx.stroke();
        }
      } else if (p.type === 'spark') {
        ctx.globalCompositeOperation = 'lighter';
        if (p.color) { ctx.globalAlpha = lifeF; ctx.fillStyle = p.color; }
        else ctx.fillStyle = 'rgba(255,170,60,' + lifeF.toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(pr.x, pr.y, Math.max(1, 0.14 * pr.scale), 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      } else if (p.type === 'confetti') {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = Math.min(1, lifeF * 1.6);
        ctx.fillStyle = p.color || '#ff5a5a';
        var cwu = Math.max(1.3, 0.11 * pr.scale);
        ctx.fillRect(pr.x - cwu, pr.y - cwu * 0.6, cwu * 2, cwu * 1.2);
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  };

  global.Game = global.Game || {};
  global.Game.Renderer = Renderer;
})(window);
