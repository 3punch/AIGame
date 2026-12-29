/* ===========================================================================
 * models.js  —  Blocky, Roblox-style 3D creature models built from boxes,
 * balls, cylinders, cones and wedges. A typed word becomes a model you can
 * actually recognise: a duck is yellow with an orange beak and flat feet,
 * a wolf is grey with a pointed snout and bushy tail, and so on.
 *
 * Local space: +Z is the creature's front, +Y is up. Parts are plain data
 * ({s:shape, p:[x,y,z], d:[sx,sy,sz], c:color, r:[rx,ry,rz]}) which the
 * renderer turns into shaded faces. Fused beings start from one parent's
 * model and gain the other parent's traits (stone wings, flame manes...).
 * ========================================================================= */
(function (global) {
  'use strict';

  var PI = Math.PI;

  // --- small color helpers --------------------------------------------------
  function hexRgb(hex) {
    hex = hex.replace('#', '');
    return [parseInt(hex.substr(0, 2), 16), parseInt(hex.substr(2, 2), 16), parseInt(hex.substr(4, 2), 16)];
  }
  function rgbHex(c) {
    function h(v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }
    return '#' + h(c[0]) + h(c[1]) + h(c[2]);
  }
  function mix(c1, c2, amt) {
    var a = hexRgb(c1), b = hexRgb(c2);
    return rgbHex([a[0] + (b[0] - a[0]) * amt, a[1] + (b[1] - a[1]) * amt, a[2] + (b[2] - a[2]) * amt]);
  }
  function isEyeOrBeak(c) { return c === '#181818' || c === '#ff8c1a' || c === '#ffb03a'; }

  // --- main builder ---------------------------------------------------------
  function build(e) {
    var P = [];
    var t = (e.animT !== undefined ? e.animT : (e.age || 0));
    var gait = e.gait || 0;
    var moving = !!e.moving;
    var flying = e.locomotion === 'flying';
    var flap = flying ? Math.sin(t * 15) * 0.75 : 0.12;
    var flapFast = Math.sin(t * 42) * 0.9;

    function add(shape, x, y, z, sx, sy, sz, color, rx, ry, rz, alpha) {
      P.push({ s: shape, p: [x, y, z], d: [sx, sy, sz], c: color,
               r: [rx || 0, ry || 0, rz || 0], a: alpha });
    }
    function box(x, y, z, sx, sy, sz, c, rx, ry, rz, a) { add('box', x, y, z, sx, sy, sz, c, rx, ry, rz, a); }
    function ball(x, y, z, sx, sy, sz, c, rx, ry, rz, a) { add('ball', x, y, z, sx, sy, sz, c, rx, ry, rz, a); }
    function cyl(x, y, z, sx, sy, sz, c, rx, ry, rz, a) { add('cyl', x, y, z, sx, sy, sz, c, rx, ry, rz, a); }
    function cone(x, y, z, sx, sy, sz, c, rx, ry, rz, a) { add('cone', x, y, z, sx, sy, sz, c, rx, ry, rz, a); }
    function wedge(x, y, z, sx, sy, sz, c, rx, ry, rz, a) { add('wedge', x, y, z, sx, sy, sz, c, rx, ry, rz, a); }
    function eyePair(x, y, z, dx, s) {
      ball(-dx, y, z, s, s, s * 0.7, '#181818');
      ball(dx, y, z, s, s, s * 0.7, '#181818');
    }

    // ---- generic quadruped (wolf, dog, horse, cow, ...) -------------------
    function quadruped(o) {
      o = o || {};
      var legH = o.legH || 0.85, bodyH = o.bodyH || 0.95, bodyW = o.bodyW || 0.95, bodyL = o.bodyL || 1.9;
      var bodyY = legH + bodyH / 2 - 0.08;
      var bodyC = o.body || '#9a8a7a', legC = o.legs || o.body || '#8a7a68';
      var bounce = (moving && !flying) ? Math.abs(Math.sin(gait)) * 0.07 : 0;
      bodyY += bounce;
      box(0, bodyY, -0.1, bodyW, bodyH, bodyL, bodyC, o.bodyTilt || 0, 0, 0);
      if (o.belly) ball(0, bodyY - bodyH * 0.22, 0.15, bodyW * 0.8, bodyH * 0.75, bodyL * 0.8, o.belly);
      // legs (diagonal gait pairs)
      var swing = moving ? Math.sin(gait) * 0.5 : 0;
      var lp = [[-1, 1, 0], [1, 1, 1], [-1, -1, 1], [1, -1, 0]];
      for (var li = 0; li < 4; li++) {
        var sgn = lp[li][0], fnt = lp[li][1], ph = lp[li][2];
        var sw = swing * (ph ? -1 : 1);
        box(sgn * (bodyW / 2 - 0.16), legH / 2, -0.1 + fnt * (bodyL / 2 - 0.28), 0.24, legH, 0.26, legC, sw, 0, 0);
        if (o.hooves) box(sgn * (bodyW / 2 - 0.16), 0.09, -0.1 + fnt * (bodyL / 2 - 0.28) + sw * 0.3, 0.28, 0.18, 0.32, '#3a3330', sw, 0, 0);
      }
      // stripes wrapping the body
      if (o.stripes) {
        for (var si2 = 0; si2 < o.stripes.count; si2++) {
          var fz = -bodyL / 2 + (si2 + 1) * (bodyL / (o.stripes.count + 1)) - 0.1;
          box(0, bodyY, fz, bodyW + 0.05, bodyH * 0.98, 0.16, o.stripes.color);
        }
      }
      // side spots / patches
      if (o.spots) {
        var spotPos = o.spots;
        for (var spi = 0; spi < spotPos.length; spi++) {
          var sp = spotPos[spi];
          box(-(bodyW / 2 + 0.02), bodyY + sp[1], sp[0], 0.05, sp[2] || 0.4, sp[3] || 0.5, o.spotColor);
          box(bodyW / 2 + 0.02, bodyY + sp[1], sp[0] * 0.7, 0.05, sp[2] || 0.4, (sp[3] || 0.5) * 0.8, o.spotColor);
        }
      }
      // neck + head
      var headW = o.headW || 0.72, headH = o.headH || 0.68, headD = o.headD || 0.72;
      var headC = o.head || bodyC;
      var hx = 0, hy, hz;
      if (o.neckLen) {
        var tilt = o.neckTilt !== undefined ? o.neckTilt : 0.55;
        box(0, bodyY + bodyH * 0.28 + o.neckLen * 0.32, bodyL / 2 - 0.1 + o.neckLen * 0.22,
            bodyW * 0.52, o.neckLen, bodyW * 0.52, o.neck || bodyC, tilt, 0, 0);
        hy = bodyY + bodyH * 0.28 + o.neckLen * 0.72;
        hz = bodyL / 2 - 0.1 + o.neckLen * 0.55;
      } else {
        hy = bodyY + (o.headUp || 0.22);
        hz = bodyL / 2 - 0.1 + headD * 0.42;
      }
      box(hx, hy, hz, headW, headH, headD, headC);
      // snout / muzzle
      if (o.snout) {
        var snD = o.snoutD || 0.55;
        box(0, hy - headH * 0.14, hz + headD / 2 + snD / 2 - 0.06, headW * (o.snoutW || 0.62), headH * 0.55, snD, o.snoutC || headC);
        box(0, hy - headH * 0.1, hz + headD / 2 + snD - 0.02, headW * 0.3, headH * 0.22, 0.08, o.nose || '#2b2320');
      }
      // eyes
      eyePair(0, hy + headH * 0.14, hz + headD / 2 + 0.02, headW * 0.26, 0.15);
      // ears / horns / extras
      var earT = o.ears || 'point', earC = o.earC || headC;
      var ex = headW / 2 - 0.1, ey = hy + headH / 2;
      if (earT === 'point') {
        cone(-ex, ey + 0.22, hz, 0.34, 0.55, 0.34, earC, 0, 0, 0.18);
        cone(ex, ey + 0.22, hz, 0.34, 0.55, 0.34, earC, 0, 0, -0.18);
      } else if (earT === 'flop') {
        box(-ex - 0.08, hy + 0.02, hz, 0.16, headH * 0.95, 0.42, earC, 0, 0, 0.12);
        box(ex + 0.08, hy + 0.02, hz, 0.16, headH * 0.95, 0.42, earC, 0, 0, -0.12);
      } else if (earT === 'round') {
        ball(-ex, ey + 0.05, hz, 0.34, 0.34, 0.2, earC);
        ball(ex, ey + 0.05, hz, 0.34, 0.34, 0.2, earC);
      } else if (earT === 'horns') {
        cone(-headW * 0.45, ey + 0.18, hz - 0.1, 0.2, 0.6, 0.2, '#e8ddc8', -0.4, 0, 0.65);
        cone(headW * 0.45, ey + 0.18, hz - 0.1, 0.2, 0.6, 0.2, '#e8ddc8', -0.4, 0, -0.65);
      } else if (earT === 'antlers') {
        cyl(-ex, ey + 0.4, hz - 0.05, 0.09, 0.85, 0.09, '#b09a7a', -0.35, 0, 0.35);
        cyl(ex, ey + 0.4, hz - 0.05, 0.09, 0.85, 0.09, '#b09a7a', -0.35, 0, -0.35);
        cyl(-ex - 0.18, ey + 0.62, hz - 0.12, 0.07, 0.5, 0.07, '#b09a7a', -0.8, 0, 0.7);
        cyl(ex + 0.18, ey + 0.62, hz - 0.12, 0.07, 0.5, 0.07, '#b09a7a', -0.8, 0, -0.7);
      } else if (earT === 'long') {
        box(-ex + 0.05, ey + 0.55, hz, 0.2, 1.05, 0.34, earC, 0, 0, 0.1);
        box(ex - 0.05, ey + 0.55, hz, 0.2, 1.05, 0.34, earC, 0, 0, -0.1);
        box(-ex + 0.05, ey + 0.55, hz + headD * 0.32, 0.11, 0.85, 0.08, '#f2a7b8', 0, 0, 0.1);
        box(ex - 0.05, ey + 0.55, hz + headD * 0.32, 0.11, 0.85, 0.08, '#f2a7b8', 0, 0, -0.1);
      }
      // whiskers
      if (o.whiskers) {
        for (var wi = -1; wi <= 1; wi += 2) {
          for (var wj = 0; wj < 3; wj++) {
            box(wi * (headW * 0.55), hy - 0.08 + (wj - 1) * 0.07, hz + headD / 2 + 0.22,
                0.5, 0.03, 0.03, '#e9e4d0', 0, wi * (0.5 - wj * 0.12), 0);
          }
        }
      }
      // tail
      var tailT = o.tail || 'down', tailC = o.tailC || bodyC;
      var wag = Math.sin(t * (o.tailWag !== undefined ? o.tailWag : 3)) * 0.35;
      var tz = -bodyL / 2 - 0.1;
      if (tailT === 'up') {
        cyl(wag * 0.4, bodyY + 0.45, tz - 0.3, 0.15, 1.15, 0.15, tailC, -0.55, wag, 0);
        if (o.tailTip) ball(wag * 0.7, bodyY + 0.95, tz - 0.55, 0.26, 0.26, 0.26, o.tailTip);
      } else if (tailT === 'down') {
        cyl(wag * 0.3, bodyY - 0.35, tz - 0.12, 0.14, 0.95, 0.14, tailC, -0.18, wag, 0);
        if (o.tailTip) ball(wag * 0.4, bodyY - 0.85, tz - 0.22, 0.24, 0.3, 0.24, o.tailTip);
      } else if (tailT === 'bushy') {
        ball(wag * 0.4, bodyY + 0.05, tz - 0.55, 0.62, 0.62, 1.25, tailC, -0.5, wag, 0);
        if (o.tailTip) ball(wag * 0.5, bodyY + 0.35, tz - 1.05, 0.4, 0.4, 0.5, o.tailTip);
      } else if (tailT === 'long') {
        cyl(wag * 0.3, bodyY - 0.2, tz - 0.7, 0.16, 1.7, 0.16, tailC, -1.15, wag, 0);
      }
      if (o.mane) {
        ball(0, hy + 0.1, hz - 0.28, headW * 1.55, headH * 1.5, 0.55, o.mane);
        // re-add face front so mane sits behind it
        box(hx, hy, hz + 0.12, headW, headH, headD, headC);
        eyePair(0, hy + headH * 0.14, hz + headD / 2 + 0.16, headW * 0.26, 0.15);
      }
      return { bodyY: bodyY, headY: hy, headZ: hz, bodyW: bodyW, bodyH: bodyH, bodyL: bodyL };
    }

    // ---- generic bird (ball body + flapping wings) -------------------------
    function bird(o) {
      o = o || {};
      var wt = e.settled ? 0.2 : t;   // wing clock freezes once settled
      var bodyC = o.body || '#4aa3e8', wingC = o.wings || o.body || '#3a86d0';
      var lift = Math.abs(Math.sin(wt * 15)) * 0.35;
      ball(0, 1.05, 0, 1.05, 0.95, 1.5, bodyC);
      if (o.belly) ball(0, 0.88, 0.38, 0.78, 0.72, 1.0, o.belly);
      ball(0, 1.72, 0.62, 0.85, 0.8, 0.85, o.head || bodyC);
      cone(0, 1.68, 1.22, 0.38, 0.65, 0.38, o.beak || '#ff8c1a', PI / 2, 0, 0);
      eyePair(0, 1.86, 0.95, 0.3, 0.16);
      // wings
      var side = [-1, 1];
      for (var i = 0; i < 2; i++) {
        var sg = side[i];
        var tipUp = Math.sin(wt * 15) * 0.7 + 0.12;
        box(sg * (0.5 + (o.wingLen || 0.95)), 1.22 + Math.abs(Math.sin(wt * 15)) * 0.3, -0.05,
            (o.wingLen || 0.95) * 2, 0.13, 1.0, wingC, 0, 0, sg * tipUp);
      }
      // tail fan
      var fans = o.tailFan || 1;
      for (var fi = -1; fi <= 1; fi += 2 * (fans === 1 ? 2 : 1)) {
        box(fi * 0.22 * (fans > 1 ? 1 : 0), 1.12, -1.05, 0.42, 0.11, 1.0 * (o.tailLen || 1), o.tail || wingC, -0.28, fi * 0.32, 0);
      }
      if (fans === 1) box(0, 1.12, -1.05, 0.5, 0.11, 1.0, o.tail || wingC, -0.28, 0, 0);
      if (o.crest) {
        cone(-0.2, 2.3, 0.45, 0.16, 0.55, 0.16, o.crest, -0.5, 0, 0.3);
        cone(0, 2.38, 0.4, 0.18, 0.65, 0.18, o.crest, -0.5, 0, 0);
        cone(0.2, 2.3, 0.45, 0.16, 0.55, 0.16, o.crest, -0.5, 0, -0.3);
      }
      cyl(-0.18, 0.45, 0.1, 0.09, 0.5, 0.09, '#ff8c1a');
      cyl(0.18, 0.45, 0.1, 0.09, 0.5, 0.09, '#ff8c1a');
    }

    // ---- bespoke recipes ----------------------------------------------------
    var R = {};

    // THE duck: yellow box body, box head, orange wedge beak, flat feet.
    R.duck = function () {
      var waddle = moving ? Math.sin(gait * 2) * 0.09 : 0;
      var yellow = '#ffd83d', shade = '#f0b41f';
      box(0, 0.92, 0, 1.55, 1.0, 1.95, yellow, 0, 0, waddle);                 // body
      box(0, 1.18, -0.95, 1.0, 0.55, 0.75, shade, -0.5, 0, waddle);            // tail up
      box(-0.82, 0.95, -0.1, 0.22, 0.68, 1.25, shade, 0, 0, 0.1 + waddle);     // wings
      box(0.82, 0.95, -0.1, 0.22, 0.68, 1.25, shade, 0, 0, -0.1 + waddle);
      box(0, 1.95 + Math.abs(waddle) * 0.4, 0.78, 1.08, 1.0, 1.0, yellow);     // head
      wedge(0, 1.78, 1.62, 0.95, 0.38, 0.75, '#ff8c1a', 0.12, 0, 0);           // beak
      ball(-0.31, 2.18, 1.3, 0.17, 0.2, 0.17, '#181818');                     // eyes
      ball(0.31, 2.18, 1.3, 0.17, 0.2, 0.17, '#181818');
      box(-0.36, 0.16, 0.28, 0.52, 0.14, 0.85, '#ff8c1a', moving ? Math.sin(gait) * 0.3 : 0, 0, 0); // feet
      box(0.36, 0.16, 0.28, 0.52, 0.14, 0.85, '#ff8c1a', moving ? Math.sin(gait + PI) * 0.3 : 0, 0, 0);
      cyl(-0.36, 0.45, 0.1, 0.13, 0.5, 0.13, '#ff8c1a');
      cyl(0.36, 0.45, 0.1, 0.13, 0.5, 0.13, '#ff8c1a');
    };

    R.chicken = function (nm) {
      var rooster = nm === 'rooster';
      ball(0, 0.95, 0, 1.25, 1.15, 1.55, rooster ? '#c96f2e' : '#f5f1e6', 0.35, 0, 0);
      ball(0, 1.78, 0.62, 0.78, 0.78, 0.78, rooster ? '#e08a3e' : '#ffffff');
      cone(0, 1.72, 1.18, 0.3, 0.5, 0.3, '#ffb03a', PI / 2, 0, 0);              // beak
      ball(-0.24, 1.92, 0.92, 0.14, 0.16, 0.14, '#181818');
      ball(0.24, 1.92, 0.92, 0.14, 0.16, 0.14, '#181818');
      ball(0, 2.32, 0.55, 0.34, 0.3, 0.55, '#e5342b');                          // comb
      ball(0, 1.38, 0.92, 0.3, 0.42, 0.3, '#e5342b');                          // wattle
      if (rooster) {
        ball(0, 1.45, 0.55, 0.95, 0.7, 0.8, '#e8a33d');                        // hackles
        box(-0.3, 1.55, -0.85, 0.22, 1.15, 0.6, '#1f7a5c', -0.5, 0.3, 0);
        box(0, 1.7, -0.95, 0.24, 1.35, 0.65, '#2a9d8f', -0.55, 0, 0);
        box(0.3, 1.55, -0.85, 0.22, 1.15, 0.6, '#1f7a5c', -0.5, -0.3, 0);
      } else {
        box(-0.25, 1.45, -0.8, 0.2, 0.85, 0.5, '#e8e0cc', -0.5, 0.25, 0);
        box(0.25, 1.45, -0.8, 0.2, 0.85, 0.5, '#e8e0cc', -0.5, -0.25, 0);
      }
      box(-0.68, 1.0, 0, 0.18, 0.6, 1.0, rooster ? '#a8561f' : '#e2d9c2', 0, 0, 0.15);
      box(0.68, 1.0, 0, 0.18, 0.6, 1.0, rooster ? '#a8561f' : '#e2d9c2', 0, 0, -0.15);
      cyl(-0.25, 0.3, 0.15, 0.09, 0.6, 0.09, '#ffb03a');
      cyl(0.25, 0.3, 0.15, 0.09, 0.6, 0.09, '#ffb03a');
      box(-0.25, 0.06, 0.3, 0.4, 0.08, 0.55, '#ffb03a');
      box(0.25, 0.06, 0.3, 0.4, 0.08, 0.55, '#ffb03a');
    };

    R.pig = function () {
      quadruped({ body: '#f2a0b5', legs: '#e58aa2', head: '#f2a0b5', ears: 'flop', earC: '#e58aa2', tail: 'none' });
      // snout disk + nostrils
      cyl(0, 1.5, 1.62, 0.62, 0.3, 0.62, '#e58aa2', PI / 2, 0, 0);
      ball(-0.13, 1.5, 1.79, 0.1, 0.14, 0.08, '#8a4a5e');
      ball(0.13, 1.5, 1.79, 0.1, 0.14, 0.08, '#8a4a5e');
      // curly tail
      cyl(0, 1.7, -1.15, 0.11, 0.5, 0.11, '#e58aa2', -0.9, 0, 0);
      cyl(0.12, 1.95, -1.3, 0.1, 0.45, 0.1, '#e58aa2', -0.4, 0, 1.1);
    };

    R.frog = function () {
      ball(0, 0.62, 0, 1.5, 0.95, 1.35, '#4caf50');
      ball(0, 0.45, 0.45, 1.05, 0.65, 0.8, '#d8efc0');
      ball(-0.42, 1.12, 0.45, 0.42, 0.4, 0.42, '#4caf50');                     // eye bumps
      ball(0.42, 1.12, 0.45, 0.42, 0.4, 0.42, '#4caf50');
      ball(-0.42, 1.2, 0.62, 0.22, 0.26, 0.18, '#ffffff');
      ball(0.42, 1.2, 0.62, 0.22, 0.26, 0.18, '#ffffff');
      ball(-0.42, 1.22, 0.78, 0.12, 0.16, 0.1, '#181818');
      ball(0.42, 1.22, 0.78, 0.12, 0.16, 0.1, '#181818');
      box(0, 0.72, 0.82, 0.95, 0.09, 0.1, '#2c6e31');                          // mouth line
      ball(-0.85, 0.5, -0.35, 0.55, 0.65, 0.9, '#43a047');                     // folded hind legs
      ball(0.85, 0.5, -0.35, 0.55, 0.65, 0.9, '#43a047');
      box(-0.8, 0.12, 0.35, 0.5, 0.14, 0.6, '#43a047');
      box(0.8, 0.12, 0.35, 0.5, 0.14, 0.6, '#43a047');
    };

    R.elephant = function () {
      quadruped({ body: '#9aa3ad', legs: '#8d97a1', head: '#9aa3ad', headW: 1.05, headH: 1.05, headD: 0.9,
                  legH: 1.15, bodyH: 1.45, bodyW: 1.55, bodyL: 2.5, tail: 'down', tailC: '#8d97a1', tailTip: '#6e7780' });
      // trunk: descending tapering segments in front of the face
      cyl(0, 1.75, 1.75, 0.4, 0.85, 0.4, '#9aa3ad', 0.25, 0, 0);
      cyl(0, 1.05, 2.0, 0.34, 0.85, 0.34, '#9aa3ad', 0.1, 0, 0);
      cyl(0, 0.45, 2.05, 0.27, 0.7, 0.27, '#9aa3ad', -0.15, 0, 0);
      box(-0.85, 2.25, 1.35, 0.14, 1.1, 1.05, '#8d97a1', 0, 0.25, 0.15);        // big ears
      box(0.85, 2.25, 1.35, 0.14, 1.1, 1.05, '#8d97a1', 0, -0.25, -0.15);
      cone(-0.42, 1.55, 1.95, 0.16, 0.8, 0.16, '#f5efe0', 1.9, 0, 0.35);       // tusks
      cone(0.42, 1.55, 1.95, 0.16, 0.8, 0.16, '#f5efe0', 1.9, 0, -0.35);
    };

    R.giraffe = function () {
      var inf = quadruped({ body: '#f2c14e', legs: '#eab543', head: '#f2c14e', bodyL: 2.1, bodyW: 1.1, bodyH: 1.05,
                            legH: 1.7, ears: 'round', earC: '#eab543', tail: 'down', tailC: '#c98f2e', tailTip: '#7a5514',
                            spots: [[0.6, 0.15, 0.45, 0.55], [-0.2, -0.1, 0.4, 0.45], [-0.7, 0.2, 0.38, 0.4]],
                            spotColor: '#a86f24', neckLen: 1.9, neckTilt: 0.5, headW: 0.55, headH: 0.6, headD: 0.95 });
      // ossicones + mane down the neck
      cone(-0.16, inf.headY + 0.45, inf.headZ + 0.1, 0.12, 0.4, 0.12, '#a86f24');
      cone(0.16, inf.headY + 0.45, inf.headZ + 0.1, 0.12, 0.4, 0.12, '#a86f24');
      ball(-0.16, inf.headY + 0.68, inf.headZ + 0.1, 0.18, 0.18, 0.18, '#7a5514');
      ball(0.16, inf.headY + 0.68, inf.headZ + 0.1, 0.18, 0.18, 0.18, '#7a5514');
      box(0, inf.bodyY + 1.55, inf.headZ - 0.85, 0.18, 1.9, 0.3, '#7a5514', 0.5, 0, 0);
      box(-0.1, inf.headY - 0.15, inf.headZ + 0.55, 0.3, 0.2, 0.15, '#5e4210'); // nose-ish muzzle end
    };

    R.penguin = function () {
      ball(0, 1.15, 0, 1.3, 1.9, 1.15, '#23272e');
      ball(0, 1.05, 0.38, 0.95, 1.55, 0.75, '#f8f8f5');
      ball(-0.3, 1.95, 0.52, 0.3, 0.36, 0.16, '#ffffff');
      ball(0.3, 1.95, 0.52, 0.3, 0.36, 0.16, '#ffffff');
      ball(-0.3, 1.97, 0.62, 0.14, 0.18, 0.1, '#181818');
      ball(0.3, 1.97, 0.62, 0.14, 0.18, 0.1, '#181818');
      cone(0, 1.72, 0.78, 0.26, 0.55, 0.26, '#ff8c1a', PI / 2, 0, 0);
      var fl = Math.sin(gait * 2) * 0.25;
      box(-0.72, 1.15, 0, 0.16, 1.05, 0.65, '#23272e', 0, 0, 0.25 + fl);
      box(0.72, 1.15, 0, 0.16, 1.05, 0.65, '#23272e', 0, 0, -0.25 + fl);
      box(-0.3, 0.1, 0.3, 0.45, 0.13, 0.75, '#ff8c1a', moving ? Math.sin(gait) * 0.2 : 0, 0, 0);
      box(0.3, 0.1, 0.3, 0.45, 0.13, 0.75, '#ff8c1a', moving ? Math.sin(gait + PI) * 0.2 : 0, 0, 0);
    };

    R.crocodile = function () {
      box(0, 0.62, 0.2, 1.5, 0.75, 2.6, '#4e7a3a');
      box(0, 0.55, 2.0, 0.95, 0.5, 1.5, '#5d8a46');                            // long snout
      box(0, 0.38, 2.0, 0.85, 0.16, 1.35, '#466e34');                          // jaw line
      for (var i = 0; i < 4; i++) cone(-0.42, 0.42, 1.55 + i * 0.35, 0.13, 0.3, 0.13, '#f5efe0', PI, 0, 0);
      for (var j = 0; j < 4; j++) cone(0.42, 0.42, 1.55 + j * 0.35, 0.13, 0.3, 0.13, '#f5efe0', PI, 0, 0);
      ball(-0.4, 1.18, 1.15, 0.34, 0.3, 0.34, '#5d8a46');                      // eye bumps
      ball(0.4, 1.18, 1.15, 0.34, 0.3, 0.34, '#5d8a46');
      ball(-0.4, 1.28, 1.28, 0.15, 0.15, 0.12, '#181818');
      ball(0.4, 1.28, 1.28, 0.15, 0.15, 0.12, '#181818');
      for (var k = 0; k < 5; k++) cone(0, 1.12, 0.9 - k * 0.55, 0.24, 0.4, 0.24, '#3c612c');
      box(-0.4, 0.48, -1.85, 0.95 - 0.1, 0.55, 1.5, '#4e7a3a', 0, Math.sin(gait) * 0.15, 0); // tail
      box(0, 0.45, -2.9, 0.45, 0.4, 1.2, '#466e34', 0, Math.sin(gait + 0.6) * 0.25, 0);
      cone(0, 0.42, -3.8, 0.35, 1.0, 0.35, '#3c612c', -PI / 2, 0, 0);
      var sw2 = moving ? Math.sin(gait) * 0.35 : 0;
      cyl(-0.85, 0.3, 0.9, 0.22, 0.6, 0.22, '#466e34', 0, 0, 0.8 + sw2);
      cyl(0.85, 0.3, 0.9, 0.22, 0.6, 0.22, '#466e34', 0, 0, -0.8 - sw2);
      cyl(-0.85, 0.3, -0.7, 0.22, 0.6, 0.22, '#466e34', 0, 0, 0.8 - sw2);
      cyl(0.85, 0.3, -0.7, 0.22, 0.6, 0.22, '#466e34', 0, 0, -0.8 + sw2);
    };

    R.snake = function () {
      var col = '#57a64b';
      for (var i = 0; i < 8; i++) {
        var f = i / 7;
        var sz = 0.78 - f * 0.4;
        var sx3 = Math.sin(gait * 1.4 - i * 0.8) * 0.4 * f;
        ball(sx3, 0.42, 1.15 - i * 0.48, sz, sz * 0.8, sz * 1.15, i % 2 ? '#4b9a41' : col);
      }
      ball(0, 0.55, 1.55, 0.72, 0.6, 0.85, col);                               // head
      ball(-0.22, 0.68, 1.85, 0.13, 0.15, 0.12, '#181818');
      ball(0.22, 0.68, 1.85, 0.13, 0.15, 0.12, '#181818');
      box(0, 0.45, 2.12, 0.07, 0.05, 0.5, '#e5342b');                         // tongue
      box(-0.09, 0.45, 2.38, 0.05, 0.04, 0.25, '#e5342b', 0, 0.4, 0);
      box(0.09, 0.45, 2.38, 0.05, 0.04, 0.25, '#e5342b', 0, -0.4, 0);
      ball(-0.3, 0.35, 1.95, 0.16, 0.2, 0.14, '#ffd83d');
      ball(0.3, 0.35, 1.95, 0.16, 0.2, 0.14, '#ffd83d');
    };

    R.turtle = function () {
      ball(0, 0.72, -0.1, 1.75, 1.05, 2.0, '#7a5c36');                         // shell
      ball(0, 0.95, -0.15, 1.35, 0.75, 1.55, '#5d8a46');
      box(0, 1.28, -0.3, 0.5, 0.14, 0.5, '#7a5c36');
      box(0, 1.3, 0.35, 0.45, 0.14, 0.45, '#7a5c36');
      ball(0, 0.62, 1.25, 0.6, 0.55, 0.65, '#8fbf6a');                         // head
      ball(-0.18, 0.72, 1.5, 0.11, 0.13, 0.1, '#181818');
      ball(0.18, 0.72, 1.5, 0.11, 0.13, 0.1, '#181818');
      cyl(-0.75, 0.3, 0.65, 0.2, 0.55, 0.2, '#8fbf6a', 0, 0, 0.5);
      cyl(0.75, 0.3, 0.65, 0.2, 0.55, 0.2, '#8fbf6a', 0, 0, -0.5);
      cyl(-0.75, 0.3, -0.8, 0.2, 0.55, 0.2, '#8fbf6a', 0, 0, 0.5);
      cyl(0.75, 0.3, -0.8, 0.2, 0.55, 0.2, '#8fbf6a', 0, 0, -0.5);
    };

    R.fishLike = function (o) {
      o = o || {};
      var col = o.body || '#3e9be8', belly = o.belly || '#bfe4ff';
      ball(0, 0.9, 0, 0.95, 0.85, 2.1, col);
      ball(0, 0.72, 0.3, 0.75, 0.6, 1.5, belly);
      wedge(0, 1.55, -0.2, 0.12, 0.75, 1.0, o.fin || col, 0, 0, 0);            // dorsal fin
      box(0, 0.95, -1.35, 0.13, 1.35, 0.95, o.fin || col, 0, Math.sin(gait * 2) * 0.35, 0); // tail fin
      ball(-0.42, 1.05, 0.75, 0.16, 0.18, 0.14, '#181818');
      ball(0.42, 1.05, 0.75, 0.16, 0.18, 0.14, '#181818');
      box(-0.58, 0.85, 0.25, 0.1, 0.55, 0.7, o.fin || col, 0, 0, 0.3 + Math.sin(gait * 2) * 0.2);
      box(0.58, 0.85, 0.25, 0.1, 0.55, 0.7, o.fin || col, 0, 0, -0.3 - Math.sin(gait * 2) * 0.2);
    };

    R.shark = function () {
      ball(0, 0.95, 0, 1.15, 1.0, 2.6, '#7d8fa3');
      ball(0, 0.7, 0.4, 0.9, 0.65, 1.9, '#f2f6f9');
      wedge(0, 1.85, -0.3, 0.14, 1.05, 1.3, '#6b7e91', 0, 0, 0);               // dorsal
      box(0, 1.0, -1.7, 0.14, 1.9, 1.15, '#6b7e91', 0, Math.sin(gait * 1.6) * 0.4, 0);
      box(-0.62, 0.8, 0.3, 0.65, 0.12, 0.85, '#6b7e91', 0, 0, 0.35);
      box(0.62, 0.8, 0.3, 0.65, 0.12, 0.85, '#6b7e91', 0, 0, -0.35);
      ball(-0.45, 1.1, 1.0, 0.17, 0.19, 0.15, '#181818');
      ball(0.45, 1.1, 1.0, 0.17, 0.19, 0.15, '#181818');
      box(0, 0.62, 1.35, 0.8, 0.12, 0.25, '#46586b');                          // mouth
      cone(-0.25, 0.5, 1.42, 0.1, 0.3, 0.1, '#ffffff', PI, 0, 0);
      cone(0.05, 0.5, 1.48, 0.1, 0.3, 0.1, '#ffffff', PI, 0, 0);
      cone(0.35, 0.5, 1.42, 0.1, 0.3, 0.1, '#ffffff', PI, 0, 0);
    };

    R.octopus = function () {
      ball(0, 1.35, 0, 1.6, 1.5, 1.6, '#9b59c9');
      ball(0, 1.85, 0.1, 1.1, 0.9, 1.1, '#a86ad4');
      ball(-0.38, 1.3, 0.72, 0.3, 0.36, 0.2, '#ffffff');
      ball(0.38, 1.3, 0.78, 0.3, 0.36, 0.2, '#ffffff');
      ball(-0.38, 1.32, 0.88, 0.15, 0.2, 0.12, '#181818');
      ball(0.38, 1.32, 0.94, 0.15, 0.2, 0.12, '#181818');
      box(0, 0.98, 0.82, 0.3, 0.09, 0.1, '#5b2d85');
      for (var i = 0; i < 8; i++) {
        var a = (i / 8) * PI * 2;
        var wig = Math.sin(gait * 2 + i * 1.3) * 0.35;
        cyl(Math.cos(a) * 0.62, 0.42, Math.sin(a) * 0.62, 0.3, 0.85, 0.3, '#8a4bb8',
            Math.sin(a) * 0.55 + Math.sin(a) * wig * 0.3, 0, -Math.cos(a) * 0.55 + wig * 0.2);
      }
      ball(-0.5, 2.1, 0.4, 0.22, 0.18, 0.22, '#b07fe0');
      ball(0.55, 2.3, -0.2, 0.18, 0.15, 0.18, '#b07fe0');
    };

    R.crab = function () {
      ball(0, 0.62, 0, 1.8, 0.85, 1.3, '#e8543a');
      box(-0.95, 0.72, 0.75, 0.55, 0.55, 0.7, '#d6452c', 0, 0.4, 0);           // claws
      box(0.95, 0.72, 0.75, 0.55, 0.55, 0.7, '#d6452c', 0, -0.4, 0);
      cone(-1.1, 0.95, 1.15, 0.32, 0.6, 0.32, '#f06444', PI / 2.4, 0, 0.5);
      cone(1.1, 0.95, 1.15, 0.32, 0.6, 0.32, '#f06444', PI / 2.4, 0, -0.5);
      cyl(-0.2, 1.15, 0.5, 0.09, 0.5, 0.09, '#d6452c', 0.3, 0, 0.2);
      cyl(0.2, 1.15, 0.5, 0.09, 0.5, 0.09, '#d6452c', 0.3, 0, -0.2);
      ball(-0.2, 1.42, 0.58, 0.16, 0.18, 0.16, '#181818');
      ball(0.2, 1.42, 0.58, 0.16, 0.18, 0.16, '#181818');
      for (var i = 0; i < 3; i++) {
        var ph = Math.sin(gait * 3 + i * 2.1) * 0.25;
        cyl(-1.05, 0.35, 0.35 - i * 0.4, 0.11, 0.95, 0.11, '#d6452c', 0, 0, 0.95 + ph);
        cyl(1.05, 0.35, 0.35 - i * 0.4, 0.11, 0.95, 0.11, '#d6452c', 0, 0, -0.95 - ph);
      }
    };

    R.snail = function () {
      box(0, 0.32, 0.2, 0.85, 0.4, 2.2, '#e8d9a8');
      ball(0, 0.75, 1.05, 0.55, 0.5, 0.55, '#e8d9a8');
      cyl(-0.18, 1.15, 1.25, 0.07, 0.55, 0.07, '#d9c98e', 0.35, 0, 0.3);
      cyl(0.18, 1.15, 1.25, 0.07, 0.55, 0.07, '#d9c98e', 0.35, 0, -0.3);
      ball(-0.3, 1.45, 1.38, 0.15, 0.17, 0.15, '#181818');
      ball(0.3, 1.45, 1.38, 0.15, 0.17, 0.15, '#181818');
      ball(0, 1.05, -0.35, 1.45, 1.35, 1.45, '#b07a45');                       // shell
      ball(0, 1.1, -0.3, 0.85, 0.8, 0.85, '#8f5f30');
      ball(0, 1.1, -0.28, 0.4, 0.4, 0.4, '#b07a45');
    };

    R.spider = function () {
      ball(0, 0.72, -0.45, 1.15, 1.0, 1.25, '#4a3b47');
      ball(0, 0.58, 0.55, 0.68, 0.6, 0.65, '#5d4a59');
      ball(-0.2, 0.68, 0.9, 0.13, 0.15, 0.11, '#ffffff');
      ball(0.2, 0.68, 0.9, 0.13, 0.15, 0.11, '#ffffff');
      ball(-0.2, 0.7, 0.98, 0.07, 0.09, 0.06, '#181818');
      ball(0.2, 0.7, 0.98, 0.07, 0.09, 0.06, '#181818');
      for (var i = 0; i < 4; i++) {
        var zz = 0.55 - i * 0.38;
        var ph = moving ? Math.sin(gait * 2 + i * 1.7) * 0.18 : 0;
        cyl(-0.85, 0.55, zz, 0.11, 1.35, 0.11, '#4a3b47', 0, (i - 1.5) * 0.45, 0.95 + ph);
        cyl(0.85, 0.55, zz, 0.11, 1.35, 0.11, '#4a3b47', 0, -(i - 1.5) * 0.45, -0.95 - ph);
      }
    };

    R.bee = function () {
      ball(0, 0.75, 0, 1.0, 0.95, 1.45, '#ffd83d');
      cyl(0, 0.75, 0.28, 1.06, 0.3, 1.06, '#2b2320', PI / 2, 0, 0);            // stripes (bands along Z)
      cyl(0, 0.75, -0.32, 0.96, 0.28, 0.96, '#2b2320', PI / 2, 0, 0);
      ball(0, 0.82, 0.78, 0.62, 0.6, 0.55, '#ffd83d');
      ball(-0.18, 0.92, 1.02, 0.13, 0.15, 0.1, '#181818');
      ball(0.18, 0.92, 1.02, 0.13, 0.15, 0.1, '#181818');
      cone(0, 0.68, -0.95, 0.2, 0.5, 0.2, '#2b2320', -PI / 2, 0, 0);           // stinger
      var wf = Math.sin(t * 45) * 0.8;
      box(-0.55, 1.35, 0.1, 1.0, 0.06, 0.55, '#ffffff', 0, 0.35, 0.5 + wf, 0.55);
      box(0.55, 1.35, 0.1, 1.0, 0.06, 0.55, '#ffffff', 0, -0.35, -0.5 - wf, 0.55);
      cyl(-0.14, 1.35, 0.95, 0.05, 0.4, 0.05, '#2b2320', 0.6, 0, 0.3);
      cyl(0.14, 1.35, 0.95, 0.05, 0.4, 0.05, '#2b2320', 0.6, 0, -0.3);
    };

    R.butterfly = function (o) {
      o = o || {};
      var col = o.main || '#ff8c42', col2 = o.second || '#ffb03a';
      var f = Math.sin(t * 34) * 0.95;
      cyl(0, 0.8, 0, 0.2, 1.3, 0.2, '#2b2320', PI / 2, 0, 0);
      ball(0, 0.85, 0.72, 0.34, 0.34, 0.34, '#2b2320');
      cyl(-0.1, 1.05, 0.9, 0.04, 0.4, 0.04, '#2b2320', 0.7, 0, 0.4);
      cyl(0.1, 1.05, 0.9, 0.04, 0.4, 0.04, '#2b2320', 0.7, 0, -0.4);
      ball(-0.12, 1.22, 1.0, 0.09, 0.09, 0.09, '#2b2320');
      ball(0.12, 1.22, 1.0, 0.09, 0.09, 0.09, '#2b2320');
      function wing(sg, zoff, len, wid, c) {
        box(sg * (0.28 + len / 2), 0.92 + Math.abs(Math.sin(t * 34)) * 0.3, zoff, len, 0.07, wid, c, 0, sg * 0.25, sg * f);
      }
      wing(-1, 0.28, 1.25, 0.85, col); wing(1, 0.28, 1.25, 0.85, col);
      wing(-1, -0.32, 0.95, 0.7, col2); wing(1, -0.32, 0.95, 0.7, col2);
    };

    R.bug = function () {
      // ant-ish default insect
      var col = '#7a4a2b';
      ball(0, 0.42, 0.75, 0.5, 0.45, 0.55, col);
      ball(0, 0.45, 0.1, 0.42, 0.4, 0.5, col);
      ball(0, 0.55, -0.55, 0.68, 0.62, 0.85, '#5d3820');
      ball(-0.13, 0.52, 1.02, 0.1, 0.12, 0.09, '#181818');
      ball(0.13, 0.52, 1.02, 0.1, 0.12, 0.09, '#181818');
      cyl(-0.1, 0.75, 0.9, 0.04, 0.45, 0.04, col, 0.6, 0, 0.35);
      cyl(0.1, 0.75, 0.9, 0.04, 0.45, 0.04, col, 0.6, 0, -0.35);
      for (var i = 0; i < 3; i++) {
        var ph = moving ? Math.sin(gait * 2 + i * 2.1) * 0.2 : 0;
        cyl(-0.4, 0.3, 0.35 - i * 0.3, 0.06, 0.7, 0.06, col, 0, 0, 0.8 + ph);
        cyl(0.4, 0.3, 0.35 - i * 0.3, 0.06, 0.7, 0.06, col, 0, 0, -0.8 - ph);
      }
    };

    R.dragon = function () {
      var inf = quadruped({ body: '#c23b2e', legs: '#a83226', head: '#c23b2e', belly: '#f0c8a0',
                            bodyL: 2.4, bodyW: 1.15, bodyH: 1.1, legH: 0.95, ears: 'horns', tail: 'long', tailC: '#c23b2e' });
      cone(-0.3, inf.headY + 0.5, inf.headZ - 0.2, 0.17, 0.7, 0.17, '#e8ddc8', -0.7, 0, 0.3);
      cone(0.3, inf.headY + 0.5, inf.headZ - 0.2, 0.17, 0.7, 0.17, '#e8ddc8', -0.7, 0, -0.3);
      box(0, inf.headY - 0.28, inf.headZ + 0.45, 0.7, 0.14, 0.7, '#7a1f16');
      for (var i = 0; i < 3; i++) cone(-0.2 + i * 0.2, inf.headY - 0.42, inf.headZ + 0.5, 0.1, 0.3, 0.1, '#ffffff', PI, 0, 0);
      for (var k = 0; k < 5; k++) cone(0, inf.bodyY + 0.62, 0.8 - k * 0.5, 0.22, 0.45, 0.22, '#ffb03a');
      // wings: arm + membrane boxes, flapping
      var wf = Math.sin(t * 7) * 0.55 + 0.25;
      box(-1.15, inf.bodyY + 0.75 + Math.abs(Math.sin(t * 7)) * 0.3, -0.3, 2.1, 0.12, 1.15, '#e86a3a', 0, 0.3, wf);
      box(1.15, inf.bodyY + 0.75 + Math.abs(Math.sin(t * 7)) * 0.3, -0.3, 2.1, 0.12, 1.15, '#e86a3a', 0, -0.3, -wf);
      cyl(-0.1, inf.bodyY - 0.1, -2.5, 0.1, 1.1, 0.1, '#a83226', -1.0, Math.sin(gait) * 0.2, 0);
      box(0, inf.bodyY - 0.25, -3.05, 0.55, 0.1, 0.7, '#ffb03a', 0, Math.sin(gait) * 0.2, 0);
    };

    R.dinosaur = function () {
      var bounce = moving ? Math.abs(Math.sin(gait)) * 0.1 : 0;
      ball(0, 1.55 + bounce, -0.2, 1.35, 1.35, 2.5, '#6fae5a', 0.5, 0, 0);     // tilted body
      box(0, 2.25 + bounce, 1.25, 0.85, 0.8, 1.35, '#6fae5a', 0.2, 0, 0);      // head
      wedge(0, 2.05 + bounce, 2.05, 0.7, 0.4, 0.6, '#5d9c4c', 0.15, 0, 0);     // snout
      ball(-0.28, 2.45 + bounce, 1.75, 0.15, 0.17, 0.13, '#181818');
      ball(0.28, 2.45 + bounce, 1.75, 0.15, 0.17, 0.13, '#181818');
      for (var i = 0; i < 3; i++) cone(-0.2 + i * 0.2, 1.82 + bounce, 2.15, 0.1, 0.28, 0.1, '#ffffff', PI, 0, 0);
      cyl(-0.4, 1.35 + bounce, 0.9, 0.15, 0.7, 0.15, '#5d9c4c', 0.7, 0, 0.2);  // tiny arms
      cyl(0.4, 1.35 + bounce, 0.9, 0.15, 0.7, 0.15, '#5d9c4c', 0.7, 0, -0.2);
      var sw = moving ? Math.sin(gait) * 0.55 : 0;
      box(-0.5, 0.85, -0.5, 0.42, 1.7, 0.5, '#5d9c4c', sw, 0, 0);               // big hind legs
      box(0.5, 0.85, -0.5, 0.42, 1.7, 0.5, '#5d9c4c', -sw, 0, 0);
      box(-0.5, 0.12, -0.35 + sw * 0.5, 0.45, 0.18, 0.95, '#4b8a3e');
      box(0.5, 0.12, -0.35 - sw * 0.5, 0.45, 0.18, 0.95, '#4b8a3e');
      ball(0, 1.35 + bounce, -1.8, 0.85, 0.85, 1.9, '#6fae5a', -0.45, Math.sin(gait) * 0.12, 0); // tail
      cone(0, 1.7 + bounce, -2.9, 0.5, 1.4, 0.5, '#5d9c4c', -PI / 2 - 0.35, 0, 0);
      for (var k = 0; k < 4; k++) cone(0, 2.35 + bounce - k * 0.08, 0.55 - k * 0.55, 0.2, 0.42, 0.2, '#8fbf6a');
    };


    R.whale = function () {
      ball(0, 1.5, 0, 2.6, 2.2, 4.4, '#5b7fa6');
      ball(0, 1.1, 0.5, 2.05, 1.55, 3.4, '#cfe0ee');
      box(-0.95, 1.6, -2.55, 1.7, 0.22, 1.05, '#4a6d94', 0, 0.5 + Math.sin(gait * 1.5) * 0.3, 0);
      box(0.95, 1.6, -2.55, 1.7, 0.22, 1.05, '#4a6d94', 0, -0.5 + Math.sin(gait * 1.5) * 0.3, 0);
      wedge(0, 2.72, -1.15, 0.18, 0.85, 1.15, '#4a6d94', 0, 0, 0);
      ball(-1.18, 1.62, 1.65, 0.2, 0.2, 0.16, '#181818');
      ball(1.18, 1.62, 1.65, 0.2, 0.2, 0.16, '#181818');
      box(0, 0.92, 2.08, 1.75, 0.14, 0.3, '#33506e');
      ball(0, 2.66, 1.25, 0.45, 0.28, 0.55, '#4a6d94');
      box(-1.5, 0.95, 1.0, 0.95, 0.16, 1.1, '#4a6d94', 0, 0.3, 0.4);
      box(1.5, 0.95, 1.0, 0.95, 0.16, 1.1, '#4a6d94', 0, -0.3, -0.4);
    };

    R.dolphin = function () {
      ball(0, 1.25, 0, 1.25, 1.15, 2.9, '#7d9cb8');
      ball(0, 1.0, 0.35, 0.95, 0.8, 2.1, '#dcedf7');
      cone(0, 1.22, 1.78, 0.4, 0.85, 0.4, '#6b8aa5', PI / 2, 0, 0);
      wedge(0, 2.0, -0.35, 0.16, 0.8, 1.05, '#6b8aa5', 0, 0, 0);
      box(-0.7, 1.3, -1.8, 1.35, 0.16, 0.75, '#6b8aa5', 0, 0.45 + Math.sin(gait * 2) * 0.35, 0);
      box(0.7, 1.3, -1.8, 1.35, 0.16, 0.75, '#6b8aa5', 0, -0.45 + Math.sin(gait * 2) * 0.35, 0);
      box(-0.72, 0.85, 0.55, 0.75, 0.13, 0.95, '#6b8aa5', 0, 0.25, 0.35);
      box(0.72, 0.85, 0.55, 0.75, 0.13, 0.95, '#6b8aa5', 0, -0.25, -0.35);
      ball(-0.5, 1.48, 1.2, 0.16, 0.18, 0.13, '#181818');
      ball(0.5, 1.48, 1.2, 0.16, 0.18, 0.13, '#181818');
    };

    R.seal = function () {
      ball(0, 0.95, 0, 1.7, 1.5, 2.6, '#9aa3ad');
      ball(-0.4, 1.62, -0.4, 0.4, 0.22, 0.5, '#7d8595');
      ball(0.45, 1.6, 0.3, 0.35, 0.2, 0.45, '#7d8595');
      ball(0, 1.3, 1.45, 0.95, 0.85, 0.9, '#a7b0ba');
      box(0, 1.12, 1.98, 0.55, 0.4, 0.42, '#c9a0ae');
      ball(0, 1.28, 2.2, 0.24, 0.18, 0.14, '#2b2320');
      ball(-0.29, 1.5, 1.82, 0.14, 0.16, 0.12, '#181818');
      ball(0.29, 1.5, 1.82, 0.14, 0.16, 0.12, '#181818');
      box(-0.98, 0.55, 0.85, 0.18, 0.75, 1.0, '#8d97a1', 0, 0.35, 0.3);
      box(0.98, 0.55, 0.85, 0.18, 0.75, 1.0, '#8d97a1', 0, -0.35, -0.3);
      box(-0.5, 0.8, -1.55, 0.55, 0.14, 0.9, '#8d97a1', 0, 0.5, 0);
      box(0.5, 0.8, -1.55, 0.55, 0.14, 0.9, '#8d97a1', 0, -0.5, 0);
    };

    R.eel = function () {
      for (var i = 0; i < 9; i++) {
        var f = i / 8;
        var sz = 0.72 - f * 0.42;
        var sx3 = Math.sin(gait * 1.8 - i * 0.85) * 0.42 * f;
        ball(sx3, 0.52, 1.3 - i * 0.42, sz, sz * 0.85, sz * 1.2, i % 2 ? '#357f96' : '#3e8ea8');
        if (i > 1 && i % 2 === 0) box(sx3, 0.52 + sz * 0.62, 1.3 - i * 0.42, 0.1, 0.42, 0.45, '#2b6a7d');
      }
      ball(0, 0.6, 1.62, 0.68, 0.55, 0.8, '#3e8ea8');
      ball(-0.24, 0.72, 1.9, 0.12, 0.14, 0.1, '#181818');
      ball(0.24, 0.72, 1.9, 0.12, 0.14, 0.1, '#181818');
      box(0, 0.42, 2.05, 0.4, 0.09, 0.18, '#22505f');
    };

    R.lizard = function () {
      ball(0, 0.55, 0, 1.1, 0.8, 2.0, '#6fae5a');
      wedge(0, 0.78, 1.38, 0.85, 0.55, 0.95, '#5d9c4c', 0.12, 0, 0);
      ball(-0.3, 0.98, 1.55, 0.14, 0.16, 0.12, '#181818');
      ball(0.3, 0.98, 1.55, 0.14, 0.16, 0.12, '#181818');
      box(0, 1.0, -0.1, 0.2, 0.1, 1.8, '#4b8a3e');
      cone(0, 0.5, -1.85, 0.45, 1.7, 0.45, '#5d9c4c', -PI / 2, 0, 0);
      cyl(-0.7, 0.3, 0.65, 0.16, 0.75, 0.16, '#5d9c4c', 0, 0, 1.0);
      cyl(0.7, 0.3, 0.65, 0.16, 0.75, 0.16, '#5d9c4c', 0, 0, -1.0);
      cyl(-0.7, 0.3, -0.65, 0.16, 0.75, 0.16, '#5d9c4c', 0, 0, 1.0);
      cyl(0.7, 0.3, -0.65, 0.16, 0.75, 0.16, '#5d9c4c', 0, 0, -1.0);
    };

    R.ladybug = function () {
      ball(0, 0.55, 0, 1.3, 0.85, 1.5, '#e5342b');
      ball(0, 0.62, 0.85, 0.72, 0.58, 0.52, '#2b2320');
      box(0, 0.97, -0.05, 0.09, 0.08, 1.35, '#2b2320');
      ball(-0.36, 0.88, 0.4, 0.22, 0.14, 0.3, '#2b2320');
      ball(0.36, 0.88, 0.4, 0.22, 0.14, 0.3, '#2b2320');
      ball(-0.32, 0.86, -0.42, 0.18, 0.12, 0.26, '#2b2320');
      ball(0.32, 0.86, -0.42, 0.18, 0.12, 0.26, '#2b2320');
      ball(-0.18, 0.72, 1.1, 0.1, 0.12, 0.08, '#ffffff');
      ball(0.18, 0.72, 1.1, 0.1, 0.12, 0.08, '#ffffff');
      for (var i = 0; i < 3; i++) {
        cyl(-0.68, 0.3, 0.45 - i * 0.45, 0.07, 0.55, 0.07, '#2b2320', 0, 0, 0.9);
        cyl(0.68, 0.3, 0.45 - i * 0.45, 0.07, 0.55, 0.07, '#2b2320', 0, 0, -0.9);
      }
    };

    R.bat = function () {
      var wt = e.settled ? 0.2 : t;
      ball(0, 1.2, 0, 1.0, 0.95, 1.3, '#3a3348');
      ball(0, 1.88, 0.5, 0.75, 0.72, 0.7, '#443b55');
      cone(-0.28, 2.35, 0.42, 0.3, 0.62, 0.3, '#443b55', 0, 0, 0.25);
      cone(0.28, 2.35, 0.42, 0.3, 0.62, 0.3, '#443b55', 0, 0, -0.25);
      ball(-0.2, 1.94, 0.82, 0.14, 0.16, 0.11, '#ff5252');
      ball(0.2, 1.94, 0.82, 0.14, 0.16, 0.11, '#ff5252');
      cone(-0.12, 1.62, 0.85, 0.09, 0.28, 0.09, '#ffffff', PI, 0, 0);
      cone(0.12, 1.62, 0.85, 0.09, 0.28, 0.09, '#ffffff', PI, 0, 0);
      var fl = Math.sin(wt * 11) * 0.55 + 0.15;
      var lift = Math.abs(Math.sin(wt * 11)) * 0.4;
      box(-1.6, 1.55 + lift, -0.25, 2.7, 0.1, 1.5, '#4a3f63', 0, 0.28, -fl);
      box(1.6, 1.55 + lift, -0.25, 2.7, 0.1, 1.5, '#4a3f63', 0, -0.28, fl);
      box(-2.85, 1.5 + lift, -0.55, 0.9, 0.09, 1.1, '#4a3f63', 0, 0.5, -fl * 1.15);
      box(2.85, 1.5 + lift, -0.55, 0.9, 0.09, 1.1, '#4a3f63', 0, -0.5, fl * 1.15);
      cone(0, 1.05, -0.85, 0.3, 0.7, 0.3, '#3a3348', -PI / 2, 0, 0);
      cyl(-0.22, 0.55, 0.15, 0.09, 0.55, 0.09, '#2b2438');
      cyl(0.22, 0.55, 0.15, 0.09, 0.55, 0.09, '#2b2438');
    };

    R.ostrich = function () {
      cyl(-0.3, 0.85, 0, 0.16, 1.7, 0.16, '#c9a06a');
      cyl(0.3, 0.85, 0, 0.16, 1.7, 0.16, '#c9a06a');
      box(-0.3, 0.08, 0.18, 0.34, 0.14, 0.7, '#8a6a45');
      box(0.3, 0.08, 0.18, 0.34, 0.14, 0.7, '#8a6a45');
      ball(0, 2.25, 0, 1.7, 1.5, 2.2, '#6e5540');
      box(-0.9, 2.35, -0.2, 0.2, 0.85, 1.3, '#5d4630', 0, 0, 0.2);
      box(0.9, 2.35, -0.2, 0.2, 0.85, 1.3, '#5d4630', 0, 0, -0.2);
      cyl(0, 3.2, 1.02, 0.3, 1.95, 0.3, '#d9b48a', 0.28, 0, 0);
      ball(0, 4.15, 1.32, 0.55, 0.52, 0.72, '#e8c9a0');
      box(0, 4.02, 1.78, 0.42, 0.24, 0.55, '#b08954');
      ball(-0.22, 4.3, 1.58, 0.13, 0.15, 0.11, '#181818');
      ball(0.22, 4.3, 1.58, 0.13, 0.15, 0.11, '#181818');
      box(-0.35, 2.7, -1.15, 0.4, 0.9, 0.5, '#4a3826', -0.6, 0.3, 0);
      box(0.35, 2.7, -1.15, 0.4, 0.9, 0.5, '#4a3826', -0.6, -0.3, 0);
      box(0, 2.85, -1.25, 0.42, 1.0, 0.5, '#5d4630', -0.65, 0, 0);
    };

    R.flamingo = function () {
      cyl(-0.22, 1.0, 0, 0.1, 2.0, 0.1, '#e86a9a', 0, 0, 0.06);
      cyl(0.22, 1.0, 0, 0.1, 2.0, 0.1, '#e86a9a', 0, 0, -0.06);
      box(-0.22, 0.06, 0.22, 0.3, 0.1, 0.6, '#e8542e');
      box(0.22, 0.06, 0.22, 0.3, 0.1, 0.6, '#e8542e');
      ball(0, 2.3, 0, 1.5, 1.25, 2.0, '#ff8fb5');
      ball(0, 2.05, 0.4, 1.1, 0.9, 1.4, '#ffb7d9');
      cyl(0, 3.05, 0.78, 0.22, 0.95, 0.22, '#ff8fb5', 0.55, 0, 0);
      cyl(0, 3.72, 0.6, 0.2, 0.85, 0.2, '#ff8fb5', -0.45, 0, 0);
      ball(0, 4.08, 0.98, 0.5, 0.46, 0.62, '#ffa8c5');
      cone(0, 3.88, 1.32, 0.3, 0.85, 0.3, '#ffb03a', 2.15, 0, 0);
      cone(0, 3.58, 1.55, 0.22, 0.5, 0.22, '#2b2320', 2.15, 0, 0);
      ball(-0.2, 4.18, 1.18, 0.11, 0.13, 0.1, '#181818');
      ball(0.2, 4.18, 1.18, 0.11, 0.13, 0.1, '#181818');
      wedge(0, 2.5, -1.05, 0.8, 0.6, 0.8, '#e86a9a', -0.3, 0, 0);
    };

    R.peacock = function () {
      ball(0, 1.05, 0, 1.2, 1.05, 1.7, '#2a66c9');
      box(-0.66, 1.1, -0.1, 0.16, 0.7, 1.1, '#8a6a45', 0, 0, 0.18);
      box(0.66, 1.1, -0.1, 0.16, 0.7, 1.1, '#8a6a45', 0, 0, -0.18);
      cyl(0, 1.88, 0.78, 0.26, 1.0, 0.26, '#2a66c9', 0.32, 0, 0);
      ball(0, 2.38, 1.0, 0.56, 0.52, 0.56, '#3a78e0');
      cone(0, 2.42, 1.38, 0.26, 0.5, 0.26, '#9aa3ad', PI / 2, 0, 0);
      ball(-0.18, 2.5, 1.2, 0.11, 0.13, 0.1, '#181818');
      ball(0.18, 2.5, 1.2, 0.11, 0.13, 0.1, '#181818');
      cyl(-0.14, 2.78, 0.92, 0.045, 0.4, 0.045, '#3a78e0', -0.2, 0, 0.3);
      cyl(0, 2.84, 0.92, 0.045, 0.45, 0.045, '#3a78e0', -0.2, 0, 0);
      cyl(0.14, 2.78, 0.92, 0.045, 0.4, 0.045, '#3a78e0', -0.2, 0, -0.3);
      ball(-0.14, 3.0, 0.9, 0.11, 0.11, 0.11, '#7cc4ef');
      ball(0, 3.08, 0.9, 0.12, 0.12, 0.12, '#7cc4ef');
      ball(0.14, 3.0, 0.9, 0.11, 0.11, 0.11, '#7cc4ef');
      for (var i = -2; i <= 2; i++) {
        box(i * 0.52, 1.95, -1.45, 0.48, 2.7, 0.12, i % 2 ? '#2e9e6b' : '#359355', -0.52, i * 0.26, i * 0.2);
        ball(i * 0.78, 3.05, -1.95, 0.36, 0.48, 0.16, '#ffd83d');
        ball(i * 0.78, 3.05, -1.82, 0.22, 0.32, 0.1, '#2a66c9');
      }
      cyl(-0.24, 0.32, 0.2, 0.09, 0.65, 0.09, '#8a8f98');
      cyl(0.24, 0.32, 0.2, 0.09, 0.65, 0.09, '#8a8f98');
    };

    R.gorilla = function () {
      ball(0, 1.75, -0.1, 2.1, 2.2, 1.7, '#3a3330');
      ball(0, 2.0, 0.5, 1.5, 1.45, 1.05, '#6e6259');
      ball(0, 3.1, 0.55, 1.05, 0.98, 0.95, '#2b2320');
      box(0, 2.95, 1.0, 0.78, 0.68, 0.32, '#8a6a58');
      box(0, 3.35, 1.02, 0.85, 0.24, 0.28, '#2b2320');
      ball(-0.24, 3.15, 1.16, 0.14, 0.15, 0.1, '#ffb03a');
      ball(0.24, 3.15, 1.16, 0.14, 0.15, 0.1, '#ffb03a');
      ball(-0.13, 2.78, 1.18, 0.1, 0.09, 0.08, '#3a2c22');
      ball(0.13, 2.78, 1.18, 0.1, 0.09, 0.08, '#3a2c22');
      var sw = moving ? Math.sin(gait) * 0.3 : 0;
      cyl(-1.18, 1.0, 0.35, 0.38, 2.0, 0.38, '#2b2320', sw, 0, 0.12);
      cyl(1.18, 1.0, 0.35, 0.38, 2.0, 0.38, '#2b2320', -sw, 0, -0.12);
      ball(-1.22, 0.2, 0.55 + sw * 0.3, 0.5, 0.42, 0.55, '#2b2320');
      ball(1.22, 0.2, 0.55 - sw * 0.3, 0.5, 0.42, 0.55, '#2b2320');
      cyl(-0.55, 0.55, -0.1, 0.45, 1.1, 0.45, '#2b2320');
      cyl(0.55, 0.55, -0.1, 0.45, 1.1, 0.45, '#2b2320');
      box(-0.55, 0.1, 0.25, 0.5, 0.2, 0.85, '#2b2320');
      box(0.55, 0.1, 0.25, 0.5, 0.2, 0.85, '#2b2320');
    };

    R.hedgehog = function () {
      ball(0, 0.62, -0.1, 1.5, 1.15, 1.7, '#8a5f38');
      for (var si = 0; si < 16; si++) {
        var aa = si * 2.4;
        var rr = 0.3 + (si % 4) * 0.18;
        cone(Math.cos(aa) * rr * 1.15, 1.12 - rr * 0.3, -0.25 + Math.sin(aa) * rr * 1.25,
             0.17, 0.48, 0.17, si % 2 ? '#5d4630' : '#75502e', Math.sin(aa) * 0.5, 0, -Math.cos(aa) * 0.5);
      }
      wedge(0, 0.62, 1.05, 0.85, 0.6, 0.85, '#e8d3ae', 0.15, 0, 0);
      ball(0, 0.62, 1.5, 0.18, 0.16, 0.16, '#2b2320');
      ball(-0.28, 0.88, 1.22, 0.12, 0.14, 0.1, '#181818');
      ball(0.28, 0.88, 1.22, 0.12, 0.14, 0.1, '#181818');
      ball(-0.48, 1.02, 0.95, 0.17, 0.17, 0.12, '#c9a06a');
      ball(0.48, 1.02, 0.95, 0.17, 0.17, 0.12, '#c9a06a');
      box(-0.4, 0.1, 0.75, 0.35, 0.16, 0.5, '#c9a06a');
      box(0.4, 0.1, 0.75, 0.35, 0.16, 0.5, '#c9a06a');
    };

    R.otter = function () {
      ball(0, 0.75, 0, 1.15, 1.0, 2.4, '#8a5f38');
      ball(0, 0.55, 0.5, 0.85, 0.7, 1.7, '#c9a06a');
      ball(0, 0.98, 1.32, 0.82, 0.72, 0.78, '#9a6d43');
      box(0, 0.85, 1.78, 0.5, 0.32, 0.4, '#c9a06a');
      ball(0, 0.98, 1.98, 0.16, 0.13, 0.12, '#2b2320');
      ball(-0.24, 1.12, 1.62, 0.12, 0.14, 0.1, '#181818');
      ball(0.24, 1.12, 1.62, 0.12, 0.14, 0.1, '#181818');
      ball(-0.42, 1.3, 1.2, 0.16, 0.16, 0.12, '#75502e');
      ball(0.42, 1.3, 1.2, 0.16, 0.16, 0.12, '#75502e');
      cyl(0, 0.62, -1.95, 0.34, 1.9, 0.34, '#75502e', -1.25, Math.sin(gait * 2) * 0.3, 0);
      cyl(-0.55, 0.3, 0.8, 0.18, 0.6, 0.18, '#75502e', 0, 0, 0.5);
      cyl(0.55, 0.3, 0.8, 0.18, 0.6, 0.18, '#75502e', 0, 0, -0.5);
      cyl(-0.55, 0.3, -0.8, 0.18, 0.6, 0.18, '#75502e', 0, 0, 0.5);
      cyl(0.55, 0.3, -0.8, 0.18, 0.6, 0.18, '#75502e', 0, 0, -0.5);
    };

    R.vehicle = function (nm) {
      var isBus = nm === 'bus', isTruck = nm === 'truck';
      var len = isBus ? 4.6 : (isTruck ? 4.3 : 3.1);
      var bodyC = isBus ? '#f2b83d' : (isTruck ? '#3e9be8' : '#e5342b');
      var bodyY = 0.98;
      box(0, bodyY, 0, 1.85, 0.88, len, bodyC);
      if (isTruck) {
        box(0, bodyY + 0.55, -len / 2 + 1.15, 1.95, 1.7, len - 2.0, '#eef1f5'); // cargo box
        box(0, bodyY + 0.42, len / 2 - 0.5, 1.75, 0.95, 1.1, bodyC);              // cab
        box(0, bodyY + 0.68, len / 2 + 0.02, 1.5, 0.5, 0.1, '#bfe4ff');          // windshield
      } else if (isBus) {
        box(-0.95, bodyY + 0.22, 0, 0.08, 0.48, len * 0.82, '#bfe4ff');
        box(0.95, bodyY + 0.22, 0, 0.08, 0.48, len * 0.82, '#bfe4ff');
        box(0, bodyY + 0.75, len / 2 + 0.02, 1.5, 0.55, 0.1, '#bfe4ff');
      } else {
        box(0, bodyY + 0.62, -0.12, 1.55, 0.68, len * 0.46, '#bfe4ff');          // glass cabin
        box(0, bodyY + 1.0, -0.12, 1.65, 0.14, len * 0.5, bodyC);                // roof
      }
      var wz = [len / 2 - 0.65, -(len / 2 - 0.65)];
      for (var wi = 0; wi < 2; wi++) {
        cyl(-0.88, 0.42, wz[wi], 0.66, 0.36, 0.66, '#232323', 0, 0, PI / 2);
        cyl(0.88, 0.42, wz[wi], 0.66, 0.36, 0.66, '#232323', 0, 0, PI / 2);
        ball(-1.05, 0.42, wz[wi], 0.3, 0.3, 0.3, '#b8c4d4');
        ball(1.05, 0.42, wz[wi], 0.3, 0.3, 0.3, '#b8c4d4');
      }
      ball(-0.58, bodyY + 0.02, len / 2 + 0.05, 0.28, 0.24, 0.16, '#ffe08a');
      ball(0.58, bodyY + 0.02, len / 2 + 0.05, 0.28, 0.24, 0.16, '#ffe08a');
      box(0, bodyY - 0.32, len / 2 + 0.06, 1.9, 0.3, 0.18, '#8d97a1');
      box(0, bodyY - 0.32, -len / 2 - 0.06, 1.9, 0.3, 0.18, '#8d97a1');
    };

    R.train = function () {
      cyl(0, 1.55, 1.15, 1.0, 2.3, 1.0, '#2e7d46', PI / 2, 0, 0);              // boiler
      cone(0, 1.55, 2.45, 0.9, 0.7, 0.9, '#256b3a', PI / 2, 0, 0);
      box(0, 1.75, -1.55, 1.95, 2.0, 1.6, '#c23b2e');                          // cab
      box(0, 2.9, -1.55, 2.2, 0.25, 1.85, '#2b2320');
      box(-1.0, 2.15, -1.55, 0.08, 0.6, 0.8, '#ffe08a');
      box(1.0, 2.15, -1.55, 0.08, 0.6, 0.8, '#ffe08a');
      cyl(0, 2.65, 1.95, 0.42, 0.95, 0.42, '#2b2320');                        // chimney
      cone(0, 3.25, 1.95, 0.62, 0.5, 0.62, '#2b2320');
      ball(0, 2.2, 1.15, 0.42, 0.42, 0.42, '#ffd83d');                        // dome
      wedge(0, 0.55, 2.55, 1.8, 1.0, 0.9, '#8a5f38', 0.15, 0, 0);             // cowcatcher
      ball(0, 1.55, 2.85, 0.3, 0.3, 0.2, '#ffe08a');
      var wheels = [[1.35, 0.62], [0.1, 0.62], [-1.35, 0.5]];
      for (var wi = 0; wi < 3; wi++) {
        cyl(-1.0, wheels[wi][1], wheels[wi][0], wheels[wi][1] * 2, 0.24, wheels[wi][1] * 2, '#7a1f16', 0, 0, PI / 2);
        cyl(1.0, wheels[wi][1], wheels[wi][0], wheels[wi][1] * 2, 0.24, wheels[wi][1] * 2, '#7a1f16', 0, 0, PI / 2);
      }
    };

    R.plane = function () {
      cyl(0, 1.3, 0, 1.1, 4.2, 1.1, '#e8edf2', PI / 2, 0, 0);
      cone(0, 1.3, 2.5, 0.95, 1.15, 0.95, '#e8542e', PI / 2, 0, 0);
      ball(0, 1.95, 0.95, 0.85, 0.6, 1.15, '#7cc4ef');
      box(0, 1.12, 0.15, 4.8, 0.14, 1.15, '#e8542e', 0, 0, 0.03);
      box(0, 1.6, -2.1, 2.1, 0.12, 0.75, '#e8542e');
      box(0, 2.05, -2.1, 0.12, 1.15, 0.85, '#e8542e');
      box(-0.58, 1.5, 0.6, 0.06, 0.3, 1.6, '#7cc4ef');
      box(0.58, 1.5, 0.6, 0.06, 0.3, 1.6, '#7cc4ef');
      var pa = t * 32;
      box(0, 1.3, 3.12, 0.2, 2.3, 0.08, '#3a3330', 0, 0, pa);
      box(0, 1.3, 3.12, 2.3, 0.2, 0.08, '#3a3330', 0, 0, pa);
      ball(0, 1.3, 3.12, 0.3, 0.3, 0.3, '#8d97a1');
    };

    R.rocket = function () {
      cyl(0, 1.9, 0, 1.1, 3.4, 1.1, '#f2f4f8');
      cone(0, 4.15, 0, 1.05, 1.25, 1.05, '#e5342b');
      ball(0, 2.65, 0.52, 0.46, 0.46, 0.28, '#7cc4ef');
      cyl(0, 1.15, 0, 1.14, 0.35, 1.14, '#e5342b');
      for (var i = 0; i < 3; i++) {
        var a = (i / 3) * PI * 2 + 0.5;
        box(Math.cos(a) * 0.72, 0.72, Math.sin(a) * 0.72, 0.14, 1.35, 0.85, '#e5342b', 0, -a, 0);
      }
      var fl2 = 1 + Math.sin(t * 24) * 0.18;
      cone(0, 0.3 * fl2, 0, 0.72 * fl2, 1.5 * fl2, 0.72 * fl2, '#ff8c1a', PI, 0, 0);
      cone(0, 0.42 * fl2, 0, 0.42 * fl2, 0.95 * fl2, 0.42 * fl2, '#ffd83d', PI, 0, 0);
    };

    R.helicopter = function () {
      ball(0, 1.35, 0, 1.9, 1.6, 2.8, '#e8542e');
      ball(0, 1.5, 1.2, 1.45, 1.2, 1.25, '#bfe4ff');
      cyl(0, 1.6, -2.45, 0.5, 2.7, 0.5, '#c23b2e', PI / 2, 0, 0);
      box(0, 2.15, -3.7, 0.12, 1.1, 0.7, '#c23b2e');
      var ta = t * 38;
      box(0, 1.7, -3.82, 0.1, 1.5, 0.1, '#3a3330', 0, 0, ta);
      cyl(0, 2.5, -0.1, 0.24, 0.75, 0.24, '#3a3330');
      box(0, 2.92, -0.1, 5.8, 0.1, 0.5, '#3a3330', 0, t * 24, 0);
      box(0, 2.92, -0.1, 5.8, 0.1, 0.5, '#3a3330', 0, t * 24 + PI / 2, 0);
      cyl(-0.85, 0.32, 0.3, 0.14, 2.6, 0.14, '#3a3330', PI / 2, 0, 0);
      cyl(0.85, 0.32, 0.3, 0.14, 2.6, 0.14, '#3a3330', PI / 2, 0, 0);
      cyl(-0.7, 0.62, 0.9, 0.1, 0.7, 0.1, '#3a3330', 0, 0, 0.4);
      cyl(0.7, 0.62, 0.9, 0.1, 0.7, 0.1, '#3a3330', 0, 0, -0.4);
      cyl(-0.7, 0.62, -0.5, 0.1, 0.7, 0.1, '#3a3330', 0, 0, 0.4);
      cyl(0.7, 0.62, -0.5, 0.1, 0.7, 0.1, '#3a3330', 0, 0, -0.4);
    };

    R.ball = function () {
      ball(0, 0.95, 0, 1.85, 1.85, 1.85, '#e5342b');
      cyl(0, 0.95, 0, 1.9, 0.42, 1.9, '#ffffff');
      ball(0.7, 1.5, 0.65, 0.4, 0.4, 0.4, '#ffffff');
      ball(-0.75, 0.6, 0.55, 0.36, 0.36, 0.36, '#ffd83d');
      ball(0.2, 0.45, -0.8, 0.34, 0.34, 0.34, '#3e9be8');
    };

    R.egg = function () {
      cyl(0, 0.28, 0, 1.75, 0.55, 1.75, '#a8763e');
      cyl(0, 0.52, 0, 1.95, 0.24, 1.95, '#8a5f38');
      ball(0, 1.1, 0, 1.05, 1.4, 1.05, '#fff6e8');
      ball(0.85, 0.72, 0.5, 0.55, 0.45, 0.55, '#f5e8d2');
    };

    R.hat = function () {
      cyl(0, 0.35, 0, 2.25, 0.14, 2.25, '#e8c86a');
      ball(0, 0.66, 0, 1.3, 0.9, 1.3, '#f0d47e');
      cyl(0, 0.5, 0, 1.34, 0.24, 1.34, '#c23b2e');
    };

    R.cap = function () {
      ball(0, 0.52, 0, 1.4, 0.85, 1.4, '#3e9be8');
      wedge(0, 0.44, 0.92, 1.15, 0.14, 0.85, '#2b7fd4', 0.05, 0, 0);
      ball(0, 0.98, 0, 0.22, 0.2, 0.22, '#2b7fd4');
    };

    R.boxProp = function () {
      box(0, 0.85, 0, 1.75, 1.65, 1.75, '#c99a63');
      box(0, 1.7, 0, 1.78, 0.1, 0.34, '#a87c4a');
      box(0, 1.7, 0, 0.34, 0.1, 1.78, '#a87c4a');
      box(0, 0.95, 0.89, 0.85, 0.62, 0.06, '#f5f1e6');
      box(0, 1.72, 0, 1.78, 0.12, 1.78, '#b98c56');
    };

    R.chair = function () {
      box(0, 0.95, 0, 1.55, 0.18, 1.45, '#a8763e');
      box(0, 1.05, 0, 1.35, 0.14, 1.25, '#e8542e');
      box(0, 1.95, -0.66, 1.55, 1.95, 0.17, '#a8763e');
      box(0, 2.35, -0.55, 1.3, 0.3, 0.08, '#8a5f38');
      box(0, 1.7, -0.55, 1.3, 0.28, 0.08, '#8a5f38');
      cyl(-0.62, 0.45, 0.55, 0.14, 0.9, 0.14, '#7a5230');
      cyl(0.62, 0.45, 0.55, 0.14, 0.9, 0.14, '#7a5230');
      cyl(-0.62, 0.45, -0.55, 0.14, 0.9, 0.14, '#7a5230');
      cyl(0.62, 0.45, -0.55, 0.14, 0.9, 0.14, '#7a5230');
    };

    R.table = function () {
      box(0, 1.5, 0, 2.7, 0.22, 1.85, '#8a5f38');
      box(0, 1.64, 0, 2.3, 0.08, 1.5, '#f5f1e6');
      box(-0.95, 1.78, 0.2, 0.65, 0.2, 0.48, '#c23b2e', 0, 0.4, 0);
      cyl(0.65, 1.85, -0.25, 0.34, 0.36, 0.34, '#3e9be8');
      box(-1.15, 0.72, 0.7, 0.24, 1.45, 0.24, '#7a5230');
      box(1.15, 0.72, 0.7, 0.24, 1.45, 0.24, '#7a5230');
      box(-1.15, 0.72, -0.7, 0.24, 1.45, 0.24, '#7a5230');
      box(1.15, 0.72, -0.7, 0.24, 1.45, 0.24, '#7a5230');
    };

    R.beer = function () {
      cyl(0, 0.8, 0, 1.05, 1.6, 1.05, '#e8a33d', 0, 0, 0, 0.92);
      ball(0, 1.72, 0, 1.1, 0.55, 1.1, '#ffffff');
      ball(-0.3, 1.92, 0.15, 0.4, 0.34, 0.4, '#ffffff');
      ball(0.35, 1.85, -0.2, 0.34, 0.3, 0.34, '#f8f4e8');
      cyl(0.68, 1.05, 0, 0.14, 0.85, 0.14, '#c47f28');
      box(0.58, 1.42, 0, 0.4, 0.14, 0.14, '#c47f28');
      box(0.58, 0.68, 0, 0.4, 0.14, 0.14, '#c47f28');
    };

    R.volcano = function () {
      cone(0, 2.2, 0, 5.8, 4.4, 5.8, '#7a6a5f');
      cone(0, 1.5, 0.6, 4.4, 3.2, 4.4, '#8a7a6a');
      cyl(0, 4.38, 0, 2.1, 0.55, 2.1, '#5d4f45');
      cyl(0, 4.58, 0, 1.55, 0.35, 1.55, '#ff6a2b');
      cyl(0, 4.66, 0, 0.9, 0.26, 0.9, '#ffc93d');
      box(-1.05, 3.1, 1.85, 0.4, 2.0, 0.18, '#ff8c1a', 0.62, 0, 0.12);
      box(0, 3.15, 2.05, 0.45, 2.1, 0.18, '#ff6a2b', 0.66, 0, 0);
      box(1.05, 3.1, 1.85, 0.4, 2.0, 0.18, '#ffc93d', 0.62, 0, -0.12);
      ball(-2.6, 0.55, 1.6, 1.3, 1.0, 1.3, '#6e6259');
      ball(2.7, 0.5, -1.2, 1.2, 0.95, 1.2, '#7d7062');
      ball(1.9, 0.42, 2.4, 0.95, 0.8, 0.95, '#8a7a6a');
    };

    R.island = function () {
      cyl(0, 0.3, 0, 6.6, 0.6, 6.6, '#ecd9a0');
      cyl(0, 0.68, 0, 5.3, 0.3, 5.3, '#58b368');
      cyl(0.35, 1.9, 0, 0.38, 2.7, 0.38, '#9a7a4a', 0, 0, -0.24);
      for (var i = 0; i < 6; i++) {
        var a = (i / 6) * PI * 2;
        box(0.75 + Math.cos(a) * 1.2, 3.2, Math.sin(a) * 1.2, 2.4, 0.14, 0.52, '#3fa362', Math.sin(a) * 0.5, -a, Math.cos(a) * 0.5);
      }
      ball(0.55, 3.0, 0.3, 0.34, 0.34, 0.34, '#7a5230');
      ball(0.95, 2.95, -0.25, 0.32, 0.32, 0.32, '#7a5230');
      ball(-1.7, 1.15, 0.8, 1.3, 1.0, 1.3, '#3fa362');
      ball(1.9, 0.95, -1.1, 0.9, 0.8, 0.9, '#7d8595');
    };

    R.bridge = function () {
      for (var i = -2; i <= 2; i++) {
        box(0, 1.02 + (2 - Math.abs(i)) * 0.13, i * 1.08, 2.7, 0.18, 1.02, i % 2 ? '#a8763e' : '#9a6d43');
      }
      cyl(-1.2, 1.85, 0, 0.13, 5.8, 0.13, '#7a5230', PI / 2, 0, 0);
      cyl(1.2, 1.85, 0, 0.13, 5.8, 0.13, '#7a5230', PI / 2, 0, 0);
      var postZ = [-2.3, -0.8, 0.8, 2.3];
      for (var pi = 0; pi < postZ.length; pi++) {
        cyl(-1.2, 1.45, postZ[pi], 0.11, 0.95, 0.11, '#7a5230');
        cyl(1.2, 1.45, postZ[pi], 0.11, 0.95, 0.11, '#7a5230');
      }
      box(-0.95, 0.5, 1.95, 0.28, 1.05, 0.28, '#7a5230');
      box(0.95, 0.5, 1.95, 0.28, 1.05, 0.28, '#7a5230');
      box(-0.95, 0.5, -1.95, 0.28, 1.05, 0.28, '#7a5230');
      box(0.95, 0.5, -1.95, 0.28, 1.05, 0.28, '#7a5230');
    };

    // ---- plants & stone -----------------------------------------------------
    R.tree = function (nm) {
      cyl(0, 0.85, 0, 0.55, 1.7, 0.55, '#7a5230');
      cyl(0, 1.75, 0, 0.38, 0.6, 0.38, '#8a5f38', 0, 0, 0.12);
      if (nm === 'pine') {
        cone(0, 2.3, 0, 2.5, 1.9, 2.5, '#2e7d46');
        cone(0, 3.35, 0, 1.85, 1.6, 1.85, '#359355');
        cone(0, 4.3, 0, 1.2, 1.3, 1.2, '#3fa362');
      } else if (nm === 'palm') {
        cyl(0.25, 1.5, 0, 0.4, 2.6, 0.4, '#9a7a4a', 0, 0, -0.22);
        for (var i = 0; i < 6; i++) {
          var a = (i / 6) * PI * 2;
          box(Math.cos(a) * 1.15 + 0.55, 3.0 - Math.abs(Math.sin(a)) * 0.15, Math.sin(a) * 1.15,
              2.3, 0.14, 0.5, '#3fa362', Math.sin(a) * 0.5, -a, Math.cos(a) * 0.5);
        }
        ball(0.5, 2.85, 0.25, 0.32, 0.32, 0.32, '#7a5230');
        ball(0.75, 2.8, -0.2, 0.3, 0.3, 0.3, '#7a5230');
      } else {
        var greens = ['#3fa362', '#359355', '#2e8b4a', '#46ad6d'];
        ball(0, 2.9, 0, 2.5, 2.1, 2.5, greens[0]);
        ball(-0.85, 2.35, 0.4, 1.5, 1.3, 1.5, greens[1]);
        ball(0.9, 2.5, -0.3, 1.45, 1.3, 1.45, greens[2]);
        ball(0.15, 3.8, 0.2, 1.5, 1.2, 1.5, greens[3]);
        var apples = [[-1.05, 2.9, 0.95], [0.95, 2.5, 0.95], [0.4, 3.5, 1.15], [-0.5, 3.7, 0.9], [1.15, 3.1, 0.5]];
        for (var ai = 0; ai < apples.length; ai++) ball(apples[ai][0], apples[ai][1], apples[ai][2], 0.26, 0.26, 0.26, '#e5342b');
      }
    };

    R.plant = function (nm) {
      if (nm === 'flower' || nm === 'rose') {
        cyl(0, 0.6, 0, 0.11, 1.2, 0.11, '#2e8b4a');
        box(-0.3, 0.5, 0, 0.6, 0.1, 0.3, '#3fa362', 0, 0, 0.4);
        for (var i = 0; i < 6; i++) {
          var a = (i / 6) * PI * 2;
          ball(Math.cos(a) * 0.42, 1.3, Math.sin(a) * 0.42, 0.42, 0.3, 0.42, nm === 'rose' ? '#e5342b' : '#ff7ab0');
        }
        ball(0, 1.38, 0, 0.4, 0.3, 0.4, '#ffd83d');
      } else if (nm === 'cactus') {
        cyl(0, 1.15, 0, 0.75, 2.3, 0.75, '#2e8b4a');
        cyl(-0.65, 1.45, 0, 0.42, 0.4, 0.42, '#2e8b4a', 0, 0, PI / 2);
        cyl(-0.85, 1.75, 0, 0.4, 1.0, 0.4, '#359355');
        cyl(0.65, 1.15, 0, 0.42, 0.4, 0.42, '#2e8b4a', 0, 0, PI / 2);
        cyl(0.85, 1.45, 0, 0.4, 0.9, 0.4, '#359355');
        ball(0, 2.42, 0, 0.3, 0.35, 0.3, '#ff7ab0');
      } else if (nm === 'mushroom') {
        cyl(0, 0.6, 0, 0.5, 1.2, 0.5, '#f5efe0');
        ball(0, 1.3, 0, 1.7, 0.95, 1.7, '#e5342b');
        ball(-0.4, 1.72, 0.3, 0.28, 0.16, 0.28, '#ffffff');
        ball(0.45, 1.65, -0.35, 0.22, 0.14, 0.22, '#ffffff');
        ball(0.1, 1.85, 0.55, 0.18, 0.12, 0.18, '#ffffff');
      } else { // bush / grass / generic leafy plant
        ball(0, 0.85, 0, 1.7, 1.3, 1.7, '#359355');
        ball(-0.6, 0.6, 0.35, 1.1, 0.9, 1.1, '#2e8b4a');
        ball(0.65, 0.65, -0.25, 1.05, 0.9, 1.05, '#3fa362');
        cone(-0.3, 0.45, 0.8, 0.3, 0.9, 0.3, '#46ad6d', 0.3, 0, 0.2);
        cone(0.35, 0.45, 0.75, 0.3, 0.9, 0.3, '#46ad6d', 0.35, 0, -0.2);
      }
    };

    R.rock = function (nm) {
      if (nm === 'crystal' || nm === 'gem') {
        ball(0, 0.35, 0, 1.9, 0.7, 1.9, '#7d8595');
        var col = nm === 'gem' ? '#4fd8e8' : '#b48cff';
        cone(-0.45, 1.35, 0, 0.75, 2.2, 0.75, col, 0, 0, 0.3);
        cone(0.4, 1.05, 0.25, 0.6, 1.6, 0.6, nm === 'gem' ? '#7ce8f5' : '#cdb0ff', 0.15, 0, -0.25);
        cone(0.05, 0.85, -0.5, 0.5, 1.3, 0.5, col, -0.2, 0, 0.1);
      } else if (nm === 'mountain') {
        cone(0, 2.2, 0, 5.2, 4.4, 5.2, '#8d97a1');
        cone(0, 3.9, 0, 1.9, 1.6, 1.9, '#f5f7fa');
        cone(-1.6, 1.5, 0.8, 2.4, 3.0, 2.4, '#7d8595');
      } else {
        ball(0, 0.85, 0, 2.0, 1.6, 1.9, '#8d97a1');
        ball(-0.85, 0.55, 0.55, 1.15, 0.95, 1.1, '#7d8595');
        ball(0.8, 0.5, -0.45, 1.0, 0.85, 1.0, '#9aa3ad');
        box(-0.3, 1.55, 0.3, 0.8, 0.7, 0.8, '#a7b0ba', 0.3, 0.4, 0.2);
      }
    };

    // ---- objects & sky things -------------------------------------------------
    R.house = function (nm) {
      var castle = nm === 'castle';
      var wallC = castle ? '#9aa3ad' : '#f0e3c8';
      var hgt = castle ? 3.2 : 2.0;
      box(0, hgt / 2, 0, castle ? 3.6 : 3.2, hgt, castle ? 3.0 : 2.8, wallC);
      if (castle) {
        cyl(-1.6, 2.0, -1.2, 1.1, 4.0, 1.1, '#8d97a1');
        cyl(1.6, 2.0, -1.2, 1.1, 4.0, 1.1, '#8d97a1');
        cone(-1.6, 4.5, -1.2, 1.5, 1.3, 1.5, '#5b7fd4');
        cone(1.6, 4.5, -1.2, 1.5, 1.3, 1.5, '#5b7fd4');
        for (var i = 0; i < 5; i++) box(-1.6 + i * 0.8, hgt + 0.3, 1.5, 0.5, 0.6, 0.35, '#8d97a1');
        box(0, 1.1, 1.52, 1.2, 2.2, 0.12, '#5d4630');
        box(-0.9, 2.4, 1.52, 0.55, 0.8, 0.1, '#ffd83d');
        box(0.9, 2.4, 1.52, 0.55, 0.8, 0.1, '#ffd83d');
      } else {
        box(0, hgt + 0.62, 0, 3.7, 1.7, 1.7, '#c23b2e', PI / 4, 0, 0);         // prism roof (diamond section)
        box(3.55 / 2 - 0.5, hgt / 2 + 0.9, -1.42, 0.5, 1.8, 0.5, '#8d97a1');   // chimney
        box(0, 0.95, 1.42, 1.0, 1.9, 0.12, '#5d4630');                        // door
        ball(0.32, 0.95, 1.52, 0.13, 0.13, 0.13, '#ffd83d');
        box(-1.05, 1.35, 1.42, 0.65, 0.7, 0.1, '#ffe08a');                    // windows
        box(1.05, 1.35, 1.42, 0.65, 0.7, 0.1, '#ffe08a');
        box(0, 2.35, 1.42, 0.45, 0.45, 0.1, '#ffe08a');
      }
    };

    R.object = function (nm) {
      if (nm === 'sword' || nm === 'knife' || nm === 'spear' || nm === 'axe') {
        box(0, 1.5, 0, 0.22, 2.4, 0.5, '#cfd8e3', 0, 0, 0.38);                // blade stuck in ground
        cone(0.42, 2.85, 0, 0.5, 0.7, 0.22, '#cfd8e3', 0, 0, 0.38);
        box(-0.28, 0.85, 0, 1.15, 0.22, 0.34, '#ffb03a', 0, 0, 0.38);         // guard
        cyl(-0.55, 0.35, 0, 0.2, 0.85, 0.2, '#5d4630', 0, 0, 0.38);
        ball(-0.72, 0.02, 0, 0.3, 0.3, 0.3, '#ffb03a');
      } else if (nm === 'shield') {
        cyl(0, 1.4, 0, 2.1, 0.28, 2.1, '#b8c4d4', PI / 2, 0, 0);
        ball(0, 1.4, 0.32, 0.55, 0.55, 0.4, '#ffb03a');
        box(0, 1.4, 0.18, 0.3, 1.9, 0.1, '#c23b2e');
        box(0, 1.4, 0.18, 1.9, 0.3, 0.1, '#c23b2e');
      } else if (nm === 'boat' || nm === 'ship' || nm === 'raft') {
        box(0, 0.55, 0, 1.8, 0.8, 3.2, '#8a5f38');
        wedge(0, 0.55, 1.95, 1.8, 0.8, 1.1, '#7a5230', PI, 0, 0);
        box(0, 0.95, 0, 2.0, 0.25, 3.4, '#a8763e');
        cyl(0, 2.0, 0.2, 0.16, 2.4, 0.16, '#5d4630');
        box(0.08, 2.25, 0.2, 0.08, 1.7, 1.5, '#ffffff', 0, 0, 0.06);          // sail
        if (nm === 'ship') box(-0.08, 1.95, 0.2, 0.08, 1.2, 1.15, '#f0e3c8', 0, 0, -0.06);
      } else if (nm === 'tower') {
        cyl(0, 1.9, 0, 1.9, 3.8, 1.9, '#9aa3ad');
        for (var i = 0; i < 6; i++) {
          var a = (i / 6) * PI * 2;
          box(Math.cos(a) * 0.85, 4.05, Math.sin(a) * 0.85, 0.5, 0.55, 0.5, '#8d97a1');
        }
        cone(0, 4.75, 0, 2.3, 1.5, 2.3, '#5b7fd4');
        box(0, 1.6, 0.98, 0.6, 0.85, 0.1, '#ffd83d');
      } else if (nm === 'lamp' || nm === 'lantern' || nm === 'torch') {
        cyl(0, 0.9, 0, 0.16, 1.8, 0.16, '#3a3330');
        ball(0, 2.15, 0, 0.62, 0.62, 0.62, '#ffb03a');
        cone(0, 2.68, 0, 0.95, 0.6, 0.95, '#c23b2e');
        if (nm === 'torch') cone(0, 2.45, 0, 0.5, 1.1, 0.5, '#ff8c1a');
      } else if (nm === 'bell') {
        cone(0, 1.15, 0, 1.6, 1.9, 1.6, '#ffb03a');
        ball(0, 0.25, 0, 0.42, 0.42, 0.42, '#e89a1f');
      } else if (nm === 'crown') {
        cyl(0, 0.55, 0, 1.7, 0.8, 1.7, '#ffd83d');
        for (var ci = 0; ci < 5; ci++) {
          var ca = (ci / 5) * PI * 2;
          cone(Math.cos(ca) * 0.72, 1.25, Math.sin(ca) * 0.72, 0.4, 0.75, 0.4, '#ffd83d');
        }
        ball(0, 0.85, 0.86, 0.24, 0.24, 0.16, '#e5342b');
      } else { // generic treasure-ish blocky object in elemental color
        var col = '#ffb03a';
        box(0, 0.75, 0, 1.5, 1.1, 1.1, col);
        box(0, 1.42, 0, 1.65, 0.28, 1.25, '#e89a1f');
        ball(0, 1.42, 0.64, 0.3, 0.22, 0.12, '#8a5f38');
      }
    };

    R.sky = function (nm) {
      if (nm === 'cloud' || nm === 'mist' || nm === 'fog' || nm === 'storm' || nm === 'ghost') {
        var col = nm === 'ghost' ? '#f2f4f8' : '#ffffff';
        ball(0, 1.2, 0, 2.6, 1.5, 1.6, col, 0, 0, 0, 0.92);
        ball(-1.1, 1.0, 0.15, 1.6, 1.1, 1.3, col, 0, 0, 0, 0.92);
        ball(1.15, 1.05, -0.1, 1.7, 1.15, 1.35, col, 0, 0, 0, 0.92);
        if (nm === 'ghost') {
          ball(-0.3, 1.35, 0.72, 0.2, 0.26, 0.14, '#181818');
          ball(0.3, 1.35, 0.72, 0.2, 0.26, 0.14, '#181818');
          ball(0, 0.95, 0.78, 0.2, 0.26, 0.12, '#181818');
          for (var gi = 0; gi < 4; gi++) ball(-0.8 + gi * 0.55, 0.45, 0, 0.4, 0.5, 0.5, col);
        }
        if (nm === 'storm') {
          box(0, 0.2, 0.3, 0.35, 0.9, 0.2, '#ffd83d', 0, 0, 0.3);
          box(-0.25, -0.55, 0.3, 0.3, 0.9, 0.18, '#ffd83d', 0, 0, -0.35);
          box(0.05, -1.2, 0.3, 0.26, 0.8, 0.16, '#ffd83d', 0, 0, 0.25);
        }
      } else if (nm === 'sun') {
        ball(0, 1.4, 0, 2.0, 2.0, 2.0, '#ffd83d');
        ball(0, 1.4, -0.3, 1.55, 1.55, 1.55, '#ffcf3f');
        for (var si = 0; si < 8; si++) {
          var sa = (si / 8) * PI * 2;
          cone(Math.cos(sa) * 1.45, 1.4 + Math.sin(sa) * 1.45, 0, 0.42, 1.0, 0.42, '#ffb03a', 0, 0, sa - PI / 2);
        }
        ball(-0.35, 1.6, 0.95, 0.18, 0.2, 0.12, '#8a5f38');
        ball(0.35, 1.6, 0.95, 0.18, 0.2, 0.12, '#8a5f38');
      } else if (nm === 'moon') {
        ball(0, 1.5, 0, 1.9, 1.9, 1.0, '#f5f0dc');
        ball(-0.4, 1.8, 0.48, 0.4, 0.4, 0.15, '#ddd5ba');
        ball(0.45, 1.2, 0.48, 0.3, 0.3, 0.15, '#ddd5ba');
        ball(0.05, 1.65, 0.52, 0.24, 0.24, 0.12, '#ddd5ba');
      } else if (nm === 'rainbow') {
        var cols = ['#e5342b', '#ff8c1a', '#ffd83d', '#4caf50', '#3e9be8', '#9b59c9'];
        for (var ri = 0; ri < cols.length; ri++) {
          for (var aux = 0; aux < 7; aux++) {
            var ra = PI - (aux / 6) * PI;
            var rr = 2.35 - ri * 0.32;
            ball(Math.cos(ra) * rr, 0.4 + Math.sin(ra) * rr, 0, 0.42, 0.42, 0.42, cols[ri]);
          }
        }
      } else if (nm === 'lightning') {
        box(0.2, 2.6, 0, 0.4, 1.3, 0.25, '#ffd83d', 0, 0, 0.35);
        box(-0.3, 1.5, 0, 0.34, 1.3, 0.22, '#ffd83d', 0, 0, -0.4);
        box(0.1, 0.55, 0, 0.3, 1.1, 0.2, '#ffd83d', 0, 0, 0.3);
      } else { // star / comet / sparkle diamond
        cone(0, 1.95, 0, 1.15, 1.6, 1.15, '#ffe08a');
        cone(0, 0.85, 0, 1.15, 1.6, 1.15, '#ffb03a', PI, 0, 0);
        if (nm === 'comet') for (var ti = 0; ti < 4; ti++) ball(-0.5 - ti * 0.55, 2.5 + ti * 0.3, -0.4 - ti * 0.2, 0.6 - ti * 0.1, 0.6 - ti * 0.1, 0.6 - ti * 0.1, '#bfe4ff', 0, 0, 0, 0.7);
      }
    };

    // ---- recipe tables --------------------------------------------------------
    var QUAD = {
      wolf:    { body: '#8d97a1', legs: '#7d8595', head: '#8d97a1', belly: '#d8dde3', ears: 'point', earC: '#6e7780', tail: 'bushy', tailC: '#7d8595', snout: true, snoutD: 0.7, snoutW: 0.45 },
      dog:     { body: '#b08954', legs: '#9a7443', head: '#b08954', ears: 'flop', earC: '#6e4f2c', tail: 'up', tailC: '#b08954', snout: true },
      fox:     { body: '#e87a2e', legs: '#3a3330', head: '#e87a2e', belly: '#ffffff', ears: 'point', earC: '#2b2320', tail: 'bushy', tailC: '#e87a2e', tailTip: '#ffffff', snout: true, snoutD: 0.65, snoutW: 0.4 },
      cat:     { body: '#e8a33d', legs: '#d9932f', head: '#e8a33d', ears: 'point', earC: '#e8a33d', tail: 'up', tailC: '#d9932f', snout: true, snoutD: 0.4, snoutW: 0.5, whiskers: true, stripes: null },
      lion:    { body: '#d9a441', legs: '#c78f30', head: '#d9a441', ears: 'round', earC: '#b57d28', tail: 'down', tailC: '#d9a441', tailTip: '#7a4a1f', snout: true, mane: '#8a5a24', bodyL: 2.2, bodyW: 1.15 },
      tiger:   { body: '#f08a24', legs: '#e07a1a', head: '#f08a24', belly: '#ffffff', ears: 'round', earC: '#333333', tail: 'long', tailC: '#e07a1a', snout: true, snoutD: 0.5, stripes: { count: 4, color: '#2b2320' }, bodyL: 2.2 },
      bear:    { body: '#8a5f38', legs: '#75502e', head: '#8a5f38', ears: 'round', earC: '#75502e', tail: 'none', snout: true, snoutC: '#c9a06a', bodyH: 1.15, bodyW: 1.25, bodyL: 2.1, legH: 0.75 },
      deer:    { body: '#c68b59', legs: '#b57a4a', head: '#c68b59', belly: '#e8d3b5', ears: 'antlers', earC: '#a86d42', tail: 'up', tailC: '#e8d3b5', snout: true, snoutD: 0.55, snoutW: 0.45, neckLen: 0.9, neckTilt: 0.5, legH: 1.05, bodyL: 2.0 },
      rabbit:  { body: '#e8e2d8', legs: '#d8d0c2', head: '#e8e2d8', ears: 'long', earC: '#e8e2d8', tail: 'bushy', tailC: '#ffffff', snout: true, snoutD: 0.35, snoutW: 0.5, bodyH: 0.8, bodyL: 1.6 },
      mouse:   { body: '#9aa0a8', legs: '#848b94', head: '#9aa0a8', ears: 'round', earC: '#c9a0ae', tail: 'long', tailC: '#c9a0ae', snout: true, snoutD: 0.45, snoutW: 0.4, bodyH: 0.55, bodyW: 0.65, bodyL: 1.3, legH: 0.4 },
      horse:   { body: '#8a5f38', legs: '#75502e', head: '#8a5f38', ears: 'point', earC: '#75502e', tail: 'down', tailC: '#3a2c1c', snout: true, snoutD: 0.75, snoutW: 0.5, neckLen: 1.15, neckTilt: 0.62, legH: 1.1, bodyL: 2.3, hooves: true },
      cow:     { body: '#f5f1e6', legs: '#e2dac8', head: '#f5f1e6', ears: 'flop', earC: '#e8c9c0', tail: 'down', tailC: '#e2dac8', tailTip: '#8a7a68', snout: true, snoutC: '#e8a0b5', snoutD: 0.5, bodyL: 2.3, bodyW: 1.25, spots: [[0.55, 0.1, 0.6, 0.8], [-0.5, -0.05, 0.5, 0.65]], spotColor: '#3a3330', hooves: true },
      sheep:   { body: '#f2ede0', legs: '#4a4038', head: '#4a4038', ears: 'flop', earC: '#4a4038', tail: 'bushy', tailC: '#f2ede0', bodyH: 1.0, bodyW: 1.2, bodyL: 1.9, legH: 0.7 },
      goat:    { body: '#d8d2c4', legs: '#c4bda9', head: '#d8d2c4', ears: 'horns', earC: '#b0a892', tail: 'up', tailC: '#c4bda9', snout: true, snoutD: 0.5, neckLen: 0.7, legH: 0.95 },
      boar:    { body: '#6e5540', legs: '#5d4630', head: '#6e5540', ears: 'point', earC: '#5d4630', tail: 'down', tailC: '#5d4630', snout: true, snoutC: '#a88a72', snoutD: 0.45, bodyH: 1.05, bodyW: 1.2, legH: 0.7 },
      zebra:   { body: '#f5f1e6', legs: '#f5f1e6', head: '#f5f1e6', ears: 'point', earC: '#333333', tail: 'down', tailC: '#333333', snout: true, snoutC: '#4a4038', neckLen: 1.0, neckTilt: 0.6, legH: 1.1, stripes: { count: 4, color: '#2b2320' }, hooves: true },
      monkey:  { body: '#8a6a45', legs: '#75582f', head: '#8a6a45', belly: '#d9bd8f', ears: 'round', earC: '#d9bd8f', tail: 'up', tailC: '#8a6a45', snout: true, snoutC: '#d9bd8f', snoutD: 0.4 },
      camel:   { body: '#d9a45c', legs: '#c28d47', head: '#d9a45c', ears: 'round', earC: '#b57d28', tail: 'down', tailC: '#c28d47', tailTip: '#8a6a45', snout: true, snoutD: 0.5, neckLen: 1.05, neckTilt: 0.32, legH: 1.2, bodyL: 2.35 },
      buffalo: { body: '#5d4a38', legs: '#4c3b2c', head: '#5d4a38', ears: 'horns', tail: 'down', tailC: '#4c3b2c', tailTip: '#2b2320', snout: true, snoutC: '#8a7663', snoutD: 0.55, bodyH: 1.2, bodyW: 1.35, bodyL: 2.3, legH: 0.85 },
      rhino:   { body: '#9aa3ad', legs: '#8d97a1', head: '#9aa3ad', ears: 'round', earC: '#8d97a1', tail: 'down', tailC: '#8d97a1', snout: true, snoutC: '#7d8595', snoutD: 0.65, bodyH: 1.25, bodyW: 1.4, bodyL: 2.4, legH: 0.8 },
      koala:   { body: '#9aa3ad', legs: '#8d97a1', head: '#9aa3ad', ears: 'round', earC: '#f0f3f6', tail: 'none', snout: true, snoutC: '#c9d1d9', snoutD: 0.35, bodyH: 0.85, bodyW: 0.95, bodyL: 1.5, legH: 0.55 },
      squirrel:{ body: '#c96f2e', legs: '#a85a24', head: '#c96f2e', belly: '#f0d9b8', ears: 'point', earC: '#a85a24', tail: 'bushy', tailC: '#b45f28', snout: true, snoutD: 0.35, bodyH: 0.6, bodyW: 0.65, bodyL: 1.25, legH: 0.45 },
      raccoon: { body: '#9a958c', legs: '#7a756c', head: '#9a958c', ears: 'point', earC: '#7a756c', tail: 'bushy', tailC: '#8a857c', snout: true, snoutD: 0.5, bodyH: 0.75, bodyW: 0.85, bodyL: 1.6 },
      beaver:  { body: '#8a5f38', legs: '#75502e', head: '#8a5f38', ears: 'round', earC: '#75502e', tail: 'none', snout: true, snoutC: '#c9a06a', snoutD: 0.45, bodyH: 0.85, bodyW: 1.0, bodyL: 1.7, legH: 0.5 },
      moose:   { body: '#6e5540', legs: '#5d4630', head: '#6e5540', ears: 'flop', earC: '#5d4630', tail: 'none', snout: true, snoutD: 0.6, neckLen: 1.1, neckTilt: 0.45, legH: 1.15, bodyL: 2.3 },
      donkey:  { body: '#9a958c', legs: '#8a857c', head: '#9a958c', ears: 'long', earC: '#9a958c', tail: 'down', tailC: '#8a857c', tailTip: '#3a3330', snout: true, snoutC: '#d8d2c4', snoutD: 0.55, neckLen: 0.9, neckTilt: 0.5, legH: 1.0, bodyL: 2.1 },
      llama:   { body: '#efe6d4', legs: '#dccdb2', head: '#efe6d4', ears: 'point', earC: '#dccdb2', tail: 'bushy', tailC: '#efe6d4', snout: true, snoutD: 0.4, neckLen: 1.25, neckTilt: 0.16, legH: 1.05, bodyL: 2.0 },
      alpaca:  { body: '#f2ead8', legs: '#e2d4b8', head: '#f2ead8', ears: 'point', earC: '#e2d4b8', tail: 'bushy', tailC: '#f2ead8', snout: true, snoutD: 0.38, neckLen: 1.1, neckTilt: 0.18, legH: 0.9, bodyL: 1.8 },
      rat:     { body: '#8d8578', legs: '#7a7264', head: '#8d8578', ears: 'round', earC: '#c9a0ae', tail: 'long', tailC: '#c9a0ae', snout: true, snoutD: 0.45, snoutW: 0.4, bodyH: 0.6, bodyW: 0.7, bodyL: 1.35, legH: 0.42 }
    };
    // deer needs antlers on top of the generic ears: patch via name check below.
    var NAMED = {
      duck: R.duck, chicken: R.chicken, hen: R.chicken, rooster: R.chicken,
      goose: R.duck, swan: R.duck, duckling: R.duck,
      pig: R.pig, frog: R.frog, toad: R.frog, elephant: R.elephant, giraffe: R.giraffe,
      penguin: R.penguin, crocodile: R.crocodile, alligator: R.crocodile,
      snake: R.snake, turtle: R.turtle, shark: R.shark, octopus: R.octopus,
      crab: R.crab, snail: R.snail, spider: R.spider, bee: R.bee, wasp: R.bee,
      butterfly: R.butterfly, dragon: R.dragon, dinosaur: R.dinosaur, raptor: R.dinosaur,
      tree: R.tree, oak: R.tree, pine: R.tree, palm: R.tree,
      flower: R.plant, rose: R.plant, cactus: R.plant, mushroom: R.plant,
      bush: R.plant, shrub: R.plant, grass: R.plant, moss: R.plant, vine: R.plant, fern: R.plant, leaf: R.plant,
      stone: R.rock, rock: R.rock, boulder: R.rock, pebble: R.rock, dirt: R.rock, sand: R.rock, mud: R.rock, metal: R.rock, iron: R.rock, gold: R.rock,
      crystal: R.rock, gem: R.rock, mountain: R.rock, cliff: R.rock,
      house: R.house, castle: R.house, home: R.house, tower: R.object,
      whale: R.whale, dolphin: R.dolphin, seal: R.seal, eel: R.eel,
      kraken: R.octopus, lizard: R.lizard, ladybug: R.ladybug, bat: R.bat,
      ostrich: R.ostrich, flamingo: R.flamingo, peacock: R.peacock,
      gorilla: R.gorilla, hedgehog: R.hedgehog, otter: R.otter,
      salmon: function () { R.fishLike({ body: '#e88ca0', belly: '#f5d7dc', fin: '#c96a7a' }); },
      trout: function () { R.fishLike({ body: '#8fae8a', belly: '#e8e4cc', fin: '#5d7a52' }); },
      moth: function () { R.butterfly({ main: '#b8a888', second: '#9a8a68' }); },
      car: R.vehicle, bus: R.vehicle, truck: R.vehicle, train: R.train,
      airplane: R.plane, plane: R.plane, rocket: R.rocket, helicopter: R.helicopter,
      ball: R.ball, egg: R.egg, hat: R.hat, cap: R.cap, box: R.boxProp,
      chair: R.chair, table: R.table, beer: R.beer, volcano: R.volcano,
      island: R.island, bridge: R.bridge,
      cloud: R.sky, mist: R.sky, fog: R.sky, storm: R.sky, ghost: R.sky,
      sun: R.sky, moon: R.sky, rainbow: R.sky, lightning: R.sky,
      star: R.sky, comet: R.sky, dream: R.sky, spirit: R.sky, soul: R.sky
    };
    var GLYPH = {
      duck: R.duck, chicken: R.chicken, pig: R.pig, frog: R.frog, elephant: R.elephant,
      giraffe: R.giraffe, penguin: R.penguin, crocodile: R.crocodile, reptile: R.turtle,
      fish: function () { R.fishLike(); }, octopus: R.octopus, crab: R.crab, snail: R.snail,
      spider: R.spider, bug: R.bug, plant: R.plant, rock: R.rock, house: R.house, object: R.object,
      whale: R.whale, dolphin: R.dolphin, seal: R.seal, eel: R.eel, bat: R.bat,
      ostrich: R.ostrich, flamingo: R.flamingo, peacock: R.peacock, gorilla: R.gorilla,
      hedgehog: R.hedgehog, otter: R.otter, ladybug: R.ladybug, lizard: R.lizard,
      car: R.vehicle, train: R.train, plane: R.plane, rocket: R.rocket, helicopter: R.helicopter,
      ball: R.ball, egg: R.egg, hat: R.hat, cap: R.cap, box: R.boxProp, chair: R.chair,
      table: R.table, beer: R.beer, volcano: R.volcano, island: R.island, bridge: R.bridge,
      cloud: R.sky, star: R.sky, wood: R.rock, beast: null, prey: null, bird: null, flame: null, drop: null
    };

    function buildOne(nm, ent) {
      if (nm === 'bison') nm = 'buffalo';
      var fn = NAMED[nm];
      if (fn) { fn(nm); return; }
      if (QUAD[nm]) {
        var inf = quadruped(QUAD[nm]);
        var bTop = inf.bodyY + inf.bodyH / 2;
        if (nm === 'horse' || nm === 'zebra' || nm === 'donkey') {
          // mane segments along the back of the neck, head-anchored
          for (var mi = 0; mi < 3; mi++) {
            var mf = mi / 2;
            box(0, bTop + 0.35 + mf * (inf.headY - bTop) * 0.75,
                (inf.bodyL / 2 - 0.25) + mf * (inf.headZ - inf.bodyL / 2) * 0.8,
                0.16, 0.62, 0.42, '#3a2c1c', 0.55, 0, 0);
          }
        }
        if (nm === 'sheep') { // extra wool puffs
          ball(-0.55, bTop + 0.05, 0.4, 0.85, 0.8, 0.85, '#f8f4e8');
          ball(0.55, bTop, -0.3, 0.8, 0.75, 0.8, '#f8f4e8');
          ball(0, bTop + 0.3, -0.5, 0.85, 0.7, 0.85, '#ffffff');
        }
        if (nm === 'goat') {
          cone(0, inf.headY - 0.55, inf.headZ + 0.32, 0.2, 0.5, 0.2, '#e8e2d2', 0.5, 0, 0); // beard
        }
        if (nm === 'cow') {
          ball(0, inf.bodyY - inf.bodyH / 2 - 0.1, -0.55, 0.72, 0.55, 0.72, '#e8a0b5');       // udder
          cone(-0.42, inf.headY + 0.42, inf.headZ, 0.16, 0.5, 0.16, '#e8ddc8', 0, 0, 0.55);    // horns
          cone(0.42, inf.headY + 0.42, inf.headZ, 0.16, 0.5, 0.16, '#e8ddc8', 0, 0, -0.55);
        }
        if (nm === 'cat') {
          for (var si3 = 0; si3 < 3; si3++) box(0, bTop - 0.04, 0.55 - si3 * 0.5, inf.bodyW + 0.04, 0.15, 0.13, '#c47f28');
        }
        if (nm === 'camel') {
          ball(0, bTop + 0.28, 0.5, 0.85, 0.75, 0.95, '#c28d47');                              // twin humps
          ball(0, bTop + 0.28, -0.55, 0.85, 0.75, 0.95, '#c28d47');
        }
        if (nm === 'buffalo' || nm === 'bison') {
          ball(0, bTop + 0.18, inf.bodyL / 2 - 0.55, 1.15, 0.9, 1.1, '#4c3b2c');               // shoulder hump
          cone(0, inf.headY - 0.5, inf.headZ + 0.3, 0.22, 0.55, 0.22, '#2b2320', 0.5, 0, 0);   // beard
        }
        if (nm === 'rhino') {
          cone(0, inf.headY + 0.28, inf.headZ + 0.62, 0.26, 1.0, 0.26, '#e8e2d2', -0.4, 0, 0); // nose horn
          cone(0, inf.headY + 0.45, inf.headZ + 0.28, 0.18, 0.55, 0.18, '#ddd5ba', -0.3, 0, 0);
        }
        if (nm === 'koala') {
          ball(-0.5, inf.headY + 0.35, inf.headZ, 0.52, 0.52, 0.3, '#f8fafc');                 // fluffy ears
          ball(0.5, inf.headY + 0.35, inf.headZ, 0.52, 0.52, 0.3, '#f8fafc');
          box(0, inf.headY - 0.02, inf.headZ + 0.5, 0.34, 0.52, 0.14, '#3a3330');               // big nose
        }
        if (nm === 'squirrel') {
          ball(0, inf.bodyY + 0.8, -inf.bodyL / 2 - 0.35, 0.8, 1.35, 0.85, '#b45f28', -0.5, 0, 0); // huge tail
          ball(0, inf.bodyY + 1.35, -inf.bodyL / 2 - 0.62, 0.55, 0.8, 0.6, '#c96f2e', -0.5, 0, 0);
        }
        if (nm === 'raccoon') {
          ball(-0.2, inf.headY + 0.12, inf.headZ + 0.42, 0.36, 0.26, 0.12, '#2b2320');          // mask
          ball(0.2, inf.headY + 0.12, inf.headZ + 0.42, 0.36, 0.26, 0.12, '#2b2320');
        }
        if (nm === 'beaver') {
          box(0, 0.16, -inf.bodyL / 2 - 0.7, 1.15, 0.18, 1.55, '#6e5540', 0.08, 0, 0);         // flat paddle tail
          box(0, inf.headY - 0.42, inf.headZ + 0.62, 0.32, 0.26, 0.1, '#ffffff');               // teeth
        }
        if (nm === 'moose') {
          box(-0.68, inf.headY + 0.78, inf.headZ, 0.95, 0.6, 0.15, '#c9a06a', 0, 0.15, 0.35);   // palm antlers
          box(0.68, inf.headY + 0.78, inf.headZ, 0.95, 0.6, 0.15, '#c9a06a', 0, -0.15, -0.35);
          cone(-0.95, inf.headY + 1.15, inf.headZ, 0.13, 0.45, 0.13, '#c9a06a', 0, 0, 0.5);
          cone(0.95, inf.headY + 1.15, inf.headZ, 0.13, 0.45, 0.13, '#c9a06a', 0, 0, -0.5);
          ball(0, inf.headY - 0.62, inf.headZ + 0.35, 0.3, 0.45, 0.3, '#5d4630');               // dewlap bell
        }
        if (nm === 'llama' || nm === 'alpaca') {
          for (var li2 = 0; li2 < 4; li2++) {
            ball((li2 % 2 ? -0.26 : 0.26), bTop + 0.45 + li2 * 0.42, inf.bodyL / 2 + 0.02 + li2 * 0.1,
                 0.58, 0.6, 0.58, '#f8f2e4');
          }
        }
        if (nm === 'rat') {
          ball(0, inf.headY - 0.12, inf.headZ + 0.72, 0.17, 0.15, 0.14, '#e8a0b5');             // pink nose
        }
        return;
      }
      var g = ent && ent.glyph;
      if (nm === 'eagle' || nm === 'hawk' || nm === 'owl' || nm === 'raven' || nm === 'crow' || nm === 'turkey' ||
          nm === 'robin' || nm === 'sparrow' || nm === 'pigeon' || nm === 'swallow') {
        var styles = {
          eagle: { body: '#6e4f2c', head: '#f5f1e6', wings: '#5d4630', beak: '#ffb03a', wingLen: 1.4, tailFan: 2 },
          hawk: { body: '#8a6a45', wings: '#75582f', beak: '#ffb03a', wingLen: 1.25, tailFan: 2 },
          owl: { body: '#9a7a55', belly: '#e8dcc4', wings: '#866844', beak: '#ffb03a', wingLen: 1.05 },
          raven: { body: '#2b2b33', wings: '#23232a', beak: '#181818', wingLen: 1.25, tailFan: 2, tailLen: 1.3 },
          crow: { body: '#33333c', wings: '#2b2b33', beak: '#181818', wingLen: 1.15 },
          robin: { body: '#7a7f8a', belly: '#e8543a', wings: '#666b75', beak: '#ffb03a', wingLen: 1.0 },
          sparrow: { body: '#a88a68', belly: '#e8dcc4', wings: '#8f7554', beak: '#8a6a45', wingLen: 0.9 },
          pigeon: { body: '#9aa3ad', wings: '#7d8595', beak: '#e8543a', wingLen: 1.1 },
          swallow: { body: '#2b3a67', belly: '#f5f1e6', wings: '#232f52', beak: '#ffb03a', wingLen: 1.3, tailLen: 1.35, tailFan: 2 },
          turkey: { body: '#8a6a45', belly: '#75582f', wings: '#6e5540', beak: '#4a4038', wingLen: 1.15, tailLen: 1.5, tailFan: 2 }
        };
        bird(styles[nm] || {});
        if (nm === 'turkey') {
          ball(0, 1.32, 1.02, 0.3, 0.45, 0.26, '#e5342b');                    // wattle
          cone(0, 1.95, 1.0, 0.2, 0.55, 0.2, '#e8a0b5', 0.7, 0, 0);           // snood
        }
        if (nm === 'owl') {
          ball(-0.24, 1.86, 1.02, 0.3, 0.3, 0.12, '#ffffff');                  // eye discs
          ball(0.24, 1.86, 1.02, 0.3, 0.3, 0.12, '#ffffff');
          ball(-0.24, 1.86, 1.1, 0.14, 0.16, 0.08, '#181818');
          ball(0.24, 1.86, 1.1, 0.14, 0.16, 0.08, '#181818');
          cone(-0.34, 2.2, 0.55, 0.18, 0.45, 0.18, '#866844', 0, 0, 0.4);
          cone(0.34, 2.2, 0.55, 0.18, 0.45, 0.18, '#866844', 0, 0, -0.4);
        }
        return;
      }
      if (nm === 'phoenix') { bird({ body: '#e8542e', belly: '#ffb03a', wings: '#f07a2e', beak: '#ffd83d', crest: '#ffd83d', tailLen: 1.9, tailFan: 2, wingLen: 1.45 }); return; }
      if (nm === 'angel') { bird({ body: '#ffffff', belly: '#ffffff', wings: '#f2ede0', beak: '#ffb03a', wingLen: 1.5 }); return; }
      if (nm === 'demon') {
        quadruped({ body: '#8e2f26', head: '#8e2f26', legs: '#74241d', ears: 'horns', tail: 'long', tailC: '#74241d', snout: true, snoutD: 0.6 });
        box(-1.05, 2.2, -0.4, 1.9, 0.12, 1.05, '#5d1f18', 0, 0.3, 0.55);
        box(1.05, 2.2, -0.4, 1.9, 0.12, 1.05, '#5d1f18', 0, -0.3, -0.55);
        return;
      }
      if (nm === 'unicorn') {
        quadruped(QUAD.horse);
        box(0, 2.75, 1.15, 0.16, 1.25, 0.5, '#ff8c42', 0.62, 0, 0);
        cone(0, 3.35, 1.95, 0.18, 0.85, 0.18, '#ffd83d', 1.15, 0, 0);
        return;
      }
      if (nm === 'golem') {
        R.rock('boulder');
        ball(0, 2.3, 0, 1.1, 1.0, 1.0, '#8d97a1');
        ball(-0.22, 2.4, 0.45, 0.15, 0.15, 0.12, '#ffd83d');
        ball(0.22, 2.4, 0.45, 0.15, 0.15, 0.12, '#ffd83d');
        cyl(-1.15, 1.35, 0, 0.5, 1.9, 0.5, '#7d8595', 0, 0, 0.25);
        cyl(1.15, 1.35, 0, 0.5, 1.9, 0.5, '#7d8595', 0, 0, -0.25);
        return;
      }
      if (nm === 'fairy') {
        ball(0, 1.15, 0, 0.9, 1.0, 0.9, '#ffb7d9');
        ball(0, 2.05, 0.15, 0.62, 0.62, 0.62, '#ffe0c9');
        cone(0, 1.15, 0, 1.0, 1.5, 1.0, '#ff8fc0', PI, 0, 0);
        var wa = Math.sin(t * 30) * 0.7;
        box(-0.75, 1.7, -0.35, 1.3, 0.07, 0.8, '#dff4ff', 0, 0.4, 0.5 + wa, 0.6);
        box(0.75, 1.7, -0.35, 1.3, 0.07, 0.8, '#dff4ff', 0, -0.4, -0.5 - wa, 0.6);
        ball(-0.14, 2.08, 0.42, 0.1, 0.12, 0.08, '#181818');
        ball(0.14, 2.08, 0.42, 0.1, 0.12, 0.08, '#181818');
        return;
      }
      if (GLYPH[g]) { GLYPH[g](nm); return; }
      if (g === 'bird') { bird({ body: '#4aa3e8', belly: '#bfe4ff', wings: '#3a86d0' }); return; }
      if (g === 'beast' || g === 'prey') { quadruped({ body: '#9a8a7a', belly: '#d8c9ae', ears: 'point', tail: 'down', snout: true }); return; }
      // locomotion fallback
      var loc = ent && ent.locomotion;
      if (loc === 'flying') { bird({}); return; }
      if (loc === 'flowing') { R.fishLike(); return; }
      if (loc === 'static') { R.plant(nm); return; }
      quadruped({});
    }

    var name = (e.name || '').toLowerCase();
    var tokens = name.split(/\s+/).filter(Boolean);

    if (tokens.length >= 2) {
      // FUSION: pick the more "creaturely" parent as the body, then apply
      // the other parent's traits (colors, wings, flames, rocks...).
      var pureWords = { fire: 1, flame: 1, water: 1, sea: 1, stone: 1, rock: 1, air: 1, wind: 1,
                        earth: 1, lava: 1, ocean: 1, river: 1, cloud: 1, mist: 1, fog: 1 };
      var baseTok = tokens[0], otherTok = tokens[1];
      if (pureWords[baseTok] && !pureWords[otherTok]) { baseTok = tokens[1]; otherTok = tokens[0]; }
      var baseEnt = global.Vocab ? global.Vocab.get(baseTok) : null;
      buildOne(baseTok, baseEnt || e);

      var els = e.elements || [];
      var oi;
      if (els.indexOf('earth') >= 0 && (e.locomotion === 'flying' || otherTok === 'stone' || otherTok === 'rock')) {
        // stony being: grey the body (keep eyes/beaks), add rock lumps
        for (oi = 0; oi < P.length; oi++) if (!isEyeOrBeak(P[oi].c)) P[oi].c = mix(P[oi].c, '#8d97a1', 0.78);
        ball(0, 1.55, -0.35, 1.15, 0.95, 1.15, '#7d8595');
        ball(-0.55, 1.25, 0.35, 0.8, 0.7, 0.8, '#9aa3ad');
        ball(0.6, 1.2, -0.7, 0.7, 0.6, 0.7, '#8d97a1');
      }
      if (els.indexOf('fire') >= 0) {
        for (oi = 0; oi < P.length; oi++) if (!isEyeOrBeak(P[oi].c)) P[oi].c = mix(P[oi].c, '#e8542e', 0.28);
        cone(0, 1.95, -0.5, 0.5, 1.0, 0.5, '#ff8c1a', -0.4, 0, 0);
        cone(0, 2.15, -1.15, 0.42, 0.85, 0.42, '#ffb03a', -0.7, 0, 0);
        cone(-0.45, 1.8, -0.1, 0.36, 0.7, 0.36, '#ff8c1a', -0.3, 0, 0.35);
        cone(0.45, 1.8, -0.1, 0.36, 0.7, 0.36, '#ff8c1a', -0.3, 0, -0.35);
        cone(0, 1.35, -1.85, 0.55, 1.1, 0.55, '#ff8c1a', -1.15, 0, 0);
      }
      if (els.indexOf('water') >= 0) {
        for (oi = 0; oi < P.length; oi++) if (!isEyeOrBeak(P[oi].c)) P[oi].c = mix(P[oi].c, '#2eafc9', 0.3);
        ball(0, 1.75, -0.2, 0.5, 0.55, 0.5, '#3ec6e0');
        ball(-0.55, 1.35, 0.45, 0.34, 0.42, 0.34, '#3ec6e0');
        ball(0.55, 1.3, 0.3, 0.3, 0.38, 0.3, '#6fd8ec');
        wedge(-0.75, 1.1, -0.2, 0.14, 0.8, 1.0, '#2eafc9', 0, 0.3, 0.4);
        wedge(0.75, 1.1, -0.2, 0.14, 0.8, 1.0, '#2eafc9', 0, -0.3, -0.4);
      }
      if (els.indexOf('air') >= 0 && e.locomotion === 'flying' && baseTok !== 'bird' && !NAMED[baseTok] ) {
        // give non-bird flyers violet-white wings
        var wf2 = Math.sin(t * 12) * 0.6 + 0.2;
        box(-1.3, 1.9, -0.3, 2.2, 0.12, 1.1, '#c9b8ff', 0, 0.25, wf2);
        box(1.3, 1.9, -0.3, 2.2, 0.12, 1.1, '#c9b8ff', 0, -0.25, -wf2);
      }
      if (otherTok !== baseTok && (otherTok === 'tree' || otherTok === 'oak' || otherTok === 'pine')) {
        ball(0, 2.0, -0.3, 1.2, 1.0, 1.2, '#3fa362');
        ball(-0.5, 1.7, 0.3, 0.8, 0.7, 0.8, '#46ad6d');
      }
    } else {
      buildOne(tokens[0] || '', e);
    }

    // scale by trait size
    var k = 0.75 + (e.size || 0.8) * 0.5;
    for (var i = 0; i < P.length; i++) {
      P[i].p = [P[i].p[0] * k, P[i].p[1] * k, P[i].p[2] * k];
      P[i].d = [P[i].d[0] * k, P[i].d[1] * k, P[i].d[2] * k];
    }
    return P;
  }

  global.Game = global.Game || {};
  global.Game.Models = { build: build };
})(window);
