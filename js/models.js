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

    // ---- generic blocky humanoid (people & famous characters) --------------
    // Landmarks (local units, ground=0): hips .72, chest 1.06, shoulders 1.34,
    // head centre 1.72 (top ~1.98), hands ~.68. Character extras anchor here.
    R.humanoid = function (o) {
      o = o || {};
      var skin = o.skin || '#f2c9a0';
      var shirtC = o.shirt || '#c95f3a';
      var pantsC = o.pants || '#3a4a6b';
      var shoeC = o.shoes || '#4a3626';
      var hairC = o.hairC || '#4a3421';
      var bulk = o.bulk || 1;
      var hs = o.headScale || 1;
      var swing = moving ? Math.sin(gait) * 0.45 : 0;
      var bounce = (moving && !flying) ? Math.abs(Math.sin(gait)) * 0.06 : 0;
      var armRxBase = o.armPose === 'hero' ? -1.5 : (o.armPose === 'down' ? 0.45 : 0);
      var lx = 0.17 * bulk, ax = 0.34 * bulk + 0.1;
      var s, sw;
      for (s = -1; s <= 1; s += 2) {   // legs + shoes, swinging with gait
        sw = (s < 0 ? swing : -swing);
        box(s * lx, 0.37, 0, 0.25 * bulk, 0.74, 0.29, o.legs || pantsC, sw, 0, 0);
        box(s * lx, 0.08, 0.07 + sw * 0.22, 0.27 * bulk, 0.16, 0.42, shoeC, sw, 0, 0);
      }
      if (o.skirt) box(0, 0.8, 0, (0.95 + (o.skirtScale || 0)) * bulk, 0.55, 0.8 * bulk, o.skirt);
      if (o.robe) box(0, 0.98 + bounce, 0, 0.82 * bulk, 1.22, 0.64 * bulk, o.robe);
      box(0, 1.07 + bounce, 0, 0.66 * bulk, 0.72, 0.42 * bulk, shirtC);
      if (o.belly) box(0, 0.96 + bounce, 0.14 * bulk, 0.52 * bulk, 0.46, 0.3 * bulk, o.belly === true ? shirtC : o.belly);
      if (o.belt) box(0, 0.78 + bounce, 0, 0.68 * bulk, 0.16, 0.44 * bulk, o.belt);
      function arm(sx, ay, len, rad, col, ph) {
        var rxx = armRxBase + (moving && !o.armPose ? Math.sin(gait + ph) * 0.4 : 0);
        box(sx, ay, 0, rad, len, rad * 1.15, col, rxx, 0, sx > 0 ? 0.06 : -0.06);
        var hy2 = ay - (len / 2) * Math.cos(rxx) - 0.04;
        var hz2 = -(len / 2) * Math.sin(rxx);
        ball(sx, hy2, hz2, rad * 1.05, rad * 1.05, rad * 1.05, o.gloves || skin);
      }
      arm(-ax, 1.05, 0.62, 0.2 * bulk, o.sleeves || shirtC, PI);
      arm(ax, 1.05, 0.62, 0.2 * bulk, o.sleeves || shirtC, 0);
      if (o.arms === 4) {
        arm(-(0.3 * bulk + 0.09), 0.9, 0.55, 0.18 * bulk, o.sleeves || shirtC, 0);
        arm(0.3 * bulk + 0.09, 0.9, 0.55, 0.18 * bulk, o.sleeves || shirtC, PI);
      }
      if (o.cape) {
        var flut = flying ? Math.sin(t * 7) * 0.12 : 0;
        box(0, 1.08 + bounce, -0.27 * bulk - 0.02, 0.82 * bulk, 1.32, 0.07, o.cape, 0.1 + flut, 0, 0);
      }
      cyl(0, 1.47 + bounce, 0, 0.18, 0.2, 0.18, skin);
      var hy = 1.72 + bounce, hw = 0.54 * hs, hd = 0.52 * hs;
      box(0, hy, 0, hw, 0.52 * hs, hd, o.head || skin);
      var ex = hw * 0.26, ez = hd / 2 + 0.015, ey = hy + 0.07 * hs;
      if (o.eyes !== 'none') {
        var ec = o.eyes === 'white' ? '#f5f7fa' : '#181818';
        var es = o.eyes === 'white' ? [0.14, 0.16, 0.05] : [0.09, 0.13, 0.05];
        box(-ex, ey, ez, es[0], es[1], es[2], ec);
        box(ex, ey, ez, es[0], es[1], es[2], ec);
      }
      if (o.brows) {
        box(-ex, ey + 0.14, ez, 0.17, 0.05, 0.04, o.brows, 0, 0, 0.35);
        box(ex, ey + 0.14, ez, 0.17, 0.05, 0.04, o.brows, 0, 0, -0.35);
      }
      var my = hy - 0.16 * hs, mz = hd / 2 + 0.015;
      if (o.mouth === 'smile') box(0, my, mz, 0.15, 0.035, 0.04, '#7a4a2b');
      else if (o.mouth === 'grin') box(0, my, mz, 0.22, 0.09, 0.04, '#f5f0e6');
      else if (o.mouth === 'frown') box(0, my, mz, 0.14, 0.035, 0.04, '#141414');
      var topY = hy + 0.26 * hs;
      if (o.hair === 'flat' || o.hair === 'long') box(0, topY + 0.02, -0.04, hw + 0.06, 0.18, hd + 0.06, hairC);
      if (o.hair === 'spiky') {
        cone(0, topY + 0.12, -0.02, 0.2, 0.45, 0.2, hairC);
        cone(-hw * 0.36, topY + 0.08, -0.02, 0.17, 0.38, 0.17, hairC, 0, 0, 0.45);
        cone(hw * 0.36, topY + 0.08, -0.02, 0.17, 0.38, 0.17, hairC, 0, 0, -0.45);
        cone(0, topY + 0.02, -hd * 0.4, 0.17, 0.4, 0.17, hairC, -0.6, 0, 0);
      }
      if (o.hair === 'long') {
        box(0, hy - 0.28, -hd / 2 - 0.05, hw + 0.04, 0.8, 0.16, hairC);
        box(-hw / 2 - 0.03, hy - 0.22, 0.02, 0.13, 0.62, 0.4, hairC);
        box(hw / 2 + 0.03, hy - 0.22, 0.02, 0.13, 0.62, 0.4, hairC);
      }
      return { headY: hy, headTop: topY, chestZ: 0.21 * bulk, ax: ax };
    };

    // ---- famous characters -------------------------------------------------
    R.shrek = function () {
      R.humanoid({ skin: '#7ab648', shirt: '#e8dcc0', pants: '#9a7a52', shoes: '#5d4630',
                   bulk: 1.3, belly: '#e8dcc0', belt: '#4a3626', hair: 'none', mouth: 'grin' });
      cyl(-0.22, 2.1, 0, 0.07, 0.34, 0.07, '#7ab648', 0, 0, 0.5);   // antenna ears
      cyl(0.22, 2.1, 0, 0.07, 0.34, 0.07, '#7ab648', 0, 0, -0.5);
      ball(-0.31, 2.27, 0, 0.17, 0.17, 0.17, '#8ac454');
      ball(0.31, 2.27, 0, 0.17, 0.17, 0.17, '#8ac454');
      box(-0.3, 1.3, 0.29, 0.3, 0.4, 0.08, '#7a5c3e');              // vest panels
      box(0.3, 1.3, 0.29, 0.3, 0.4, 0.08, '#7a5c3e');
      box(0, 0.84, 0.4, 0.2, 0.17, 0.06, '#c9a227');                // belt buckle over belly
      ball(0, 1.68, 0.3, 0.18, 0.15, 0.15, '#6da33f');              // nose
    };

    R.ben10 = function () {
      R.humanoid({ skin: '#f2c9a0', shirt: '#20222e', pants: '#4a5d3a', shoes: '#22242c',
                   bulk: 0.82, hair: 'flat', hairC: '#4a3421', mouth: 'grin' });
      box(0, 1.18, 0.19, 0.34, 0.5, 0.06, '#f5f5f0');               // white tee under jacket
      box(0, 1.22, 0.23, 0.12, 0.12, 0.03, '#39b54a', 0, 0, PI / 4); // the "10"
      box(-0.23, 1.08, 0.18, 0.09, 0.55, 0.05, '#39b54a');          // jacket stripes
      box(0.23, 1.08, 0.18, 0.09, 0.55, 0.05, '#39b54a');
      box(-0.4, 0.72, 0.14, 0.2, 0.18, 0.2, '#2b2b2b');             // Omnitrix on left wrist
      box(-0.4, 0.72, 0.25, 0.13, 0.1, 0.03, '#39ff64');
      box(-0.4, 0.72, 0.27, 0.05, 0.05, 0.02, '#eaffef');
    };

    R.spiderman = function () {
      R.humanoid({ skin: '#c1272d', shirt: '#c1272d', pants: '#27408b', shoes: '#c1272d',
                   eyes: 'none', mouth: 'none', hair: 'none' });
      box(-0.14, 1.79, 0.27, 0.16, 0.2, 0.05, '#f5f7fa', 0, 0, 0.3);  // big white eyes
      box(0.14, 1.79, 0.27, 0.16, 0.2, 0.05, '#f5f7fa', 0, 0, -0.3);
      box(0, 1.1, 0.22, 0.05, 0.68, 0.03, '#7a1616');                // webbing
      box(0, 0.96, 0.22, 0.6, 0.05, 0.03, '#7a1616');
      box(0, 1.24, 0.22, 0.6, 0.05, 0.03, '#7a1616');
      box(0, 1.33, 0.23, 0.11, 0.15, 0.04, '#14161a');               // spider emblem
    };

    R.batman = function () {
      R.humanoid({ skin: '#3c424c', shirt: '#454c59', pants: '#2b2f36', shoes: '#14161a',
                   hair: 'none', eyes: 'none', mouth: 'none', cape: '#14161a', bulk: 1.12 });
      cone(-0.18, 2.12, 0, 0.17, 0.36, 0.17, '#14161a', 0, 0, 0.12); // cowl ears
      cone(0.18, 2.12, 0, 0.17, 0.36, 0.17, '#14161a', 0, 0, -0.12);
      box(0, 1.6, 0.24, 0.36, 0.28, 0.1, '#e8b48c');                 // exposed jaw
      box(0, 1.54, 0.3, 0.14, 0.03, 0.03, '#5d3a26');                // frown
      box(-0.13, 1.79, 0.27, 0.14, 0.05, 0.04, '#f5f7fa');           // white eye slits
      box(0.13, 1.79, 0.27, 0.14, 0.05, 0.04, '#f5f7fa');
      ball(0, 1.3, 0.24, 0.36, 0.18, 0.08, '#f2c230');               // bat emblem
      box(-0.19, 0.8, 0.25, 0.15, 0.12, 0.05, '#f2c230');           // utility belt
      box(0, 0.8, 0.26, 0.15, 0.12, 0.05, '#f2c230');
      box(0.19, 0.8, 0.25, 0.15, 0.12, 0.05, '#f2c230');
    };

    R.superman = function () {
      R.humanoid({ skin: '#f2c9a0', shirt: '#2456c8', pants: '#2456c8', shoes: '#c1272d',
                   hair: 'flat', hairC: '#141414', cape: '#c1272d', armPose: 'hero', mouth: 'smile' });
      box(0, 1.3, 0.22, 0.2, 0.2, 0.05, '#f2c230', 0, 0, PI / 4);    // S-shield diamond
      box(0, 1.3, 0.24, 0.11, 0.11, 0.04, '#c1272d', 0, 0, PI / 4);
      box(0, 0.84, 0, 0.64, 0.28, 0.44, '#c1272d');                  // red trunks
      box(0, 0.99, 0.2, 0.42, 0.09, 0.06, '#f2c230');                // belt
    };

    R.ironman = function () {
      R.humanoid({ skin: '#b8352c', shirt: '#b8352c', pants: '#93302a', shoes: '#c9a227',
                   hair: 'none', eyes: 'none', mouth: 'none', armPose: 'down', bulk: 1.08 });
      box(0, 1.72, 0.24, 0.42, 0.46, 0.1, '#e8b93b');                // gold faceplate
      box(-0.12, 1.79, 0.3, 0.15, 0.05, 0.03, '#bfe9ff');            // glowing eyes
      box(0.12, 1.79, 0.3, 0.15, 0.05, 0.03, '#bfe9ff');
      box(0, 1.58, 0.29, 0.16, 0.05, 0.03, '#7a5c14');               // mouth slit
      box(0, 1.28, 0.23, 0.15, 0.15, 0.05, '#bfe9ff', 0, 0, PI / 4); // arc reactor
      ball(-0.47, 1.4, 0, 0.3, 0.24, 0.3, '#c9a227');                // shoulder pads
      ball(0.47, 1.4, 0, 0.3, 0.24, 0.3, '#c9a227');
      box(0, 0.92, 0.22, 0.5, 0.12, 0.05, '#c9a227');                // gold waist
    };

    R.hulk = function () {
      R.humanoid({ skin: '#5da244', shirt: '#5da244', pants: '#6b4a8a', shoes: '#4c8a38',
                   bulk: 1.45, belly: '#5da244', hair: 'flat', hairC: '#141414',
                   headScale: 0.85, brows: '#1e3a14', mouth: 'none' });
      box(0, 1.54, 0.24, 0.28, 0.1, 0.05, '#f5f5f0');                // gritted teeth
      box(0, 1.46, 0.18, 0.36, 0.14, 0.2, '#54963e');                // heavy jaw
    };


    R.captainamerica = function () {
      R.humanoid({ skin: '#f2c9a0', shirt: '#2456c8', pants: '#2456c8', shoes: '#7a4a2b',
                   hair: 'none', mouth: 'smile', bulk: 1.08 });
      box(0, 1.97, -0.02, 0.58, 0.24, 0.56, '#2456c8');              // cowl cap
      box(0, 1.9, 0.32, 0.42, 0.06, 0.24, '#2456c8');                // brim
      box(0, 1.98, 0.28, 0.17, 0.17, 0.04, '#f5f7fa');               // A badge
      box(0, 1.32, 0.24, 0.17, 0.17, 0.05, '#f5f7fa', 0, 0, PI / 4); // chest star
      box(0, 1.02, 0.23, 0.6, 0.11, 0.05, '#f5f7fa');                // stripes
      box(0, 0.9, 0.23, 0.6, 0.11, 0.05, '#c1272d');
      cyl(-0.52, 1.0, 0.22, 0.88, 0.07, 0.88, '#c1272d', PI / 2, 0, 0);  // round shield
      cyl(-0.52, 1.0, 0.27, 0.62, 0.07, 0.62, '#f5f7fa', PI / 2, 0, 0);
      cyl(-0.52, 1.0, 0.32, 0.38, 0.07, 0.38, '#2456c8', PI / 2, 0, 0);
      box(-0.52, 1.0, 0.37, 0.16, 0.16, 0.04, '#f5f7fa', 0, 0, PI / 4);
    };

    R.thor = function () {
      R.humanoid({ skin: '#f2c9a0', shirt: '#5a6472', pants: '#3a3f4a', shoes: '#2b2b2b',
                   hair: 'long', hairC: '#e8c84a', cape: '#a81f24', belt: '#2b2b2b', mouth: 'none' });
      box(0, 1.53, 0.23, 0.36, 0.26, 0.12, '#e8c84a');               // beard
      box(0, 1.6, 0.28, 0.16, 0.04, 0.04, '#7a4a2b');                // grin over beard
      cyl(0.52, 0.64, 0.3, 0.09, 0.45, 0.09, '#7a4a2b', 1.0, 0, 0);  // Mjolnir handle
      box(0.52, 0.5, 0.52, 0.38, 0.3, 0.32, '#9aa3ad');              // hammer head
      for (var d = 0; d < 3; d++) {
        ball(-0.13, 1.08 + d * 0.13, 0.22, 0.09, 0.09, 0.06, '#c9ced6');
        ball(0.13, 1.08 + d * 0.13, 0.22, 0.09, 0.09, 0.06, '#c9ced6');
      }
    };

    R.flash = function () {
      R.humanoid({ skin: '#d42a20', shirt: '#d42a20', pants: '#d42a20', shoes: '#f2c230',
                   hair: 'none', eyes: 'none', mouth: 'none', belt: '#f2c230' });
      box(-0.14, 1.79, 0.27, 0.15, 0.06, 0.04, '#f5f7fa', 0, 0, 0.35);  // slanted eyes
      box(0.14, 1.79, 0.27, 0.15, 0.06, 0.04, '#f5f7fa', 0, 0, -0.35);
      box(-0.3, 1.94, 0, 0.07, 0.24, 0.32, '#f2c230', 0, 0, 0.25);      // ear wings
      box(0.3, 1.94, 0, 0.07, 0.24, 0.32, '#f2c230', 0, 0, -0.25);
      box(0, 1.26, 0.22, 0.09, 0.26, 0.04, '#f2c230', 0, 0, 0.3);       // lightning emblem
      box(0.03, 1.1, 0.22, 0.17, 0.08, 0.04, '#f2c230', 0, 0, -0.45);
    };

    R.blackpanther = function () {
      R.humanoid({ skin: '#17181c', shirt: '#1d1f26', pants: '#17181c', shoes: '#101116',
                   hair: 'none', eyes: 'none', mouth: 'none', belt: '#3a3f4a' });
      cone(-0.17, 2.08, 0, 0.14, 0.28, 0.14, '#101116', 0, 0, 0.1);   // panther ears
      cone(0.17, 2.08, 0, 0.14, 0.28, 0.14, '#101116', 0, 0, -0.1);
      box(-0.13, 1.79, 0.27, 0.15, 0.05, 0.04, '#f5f7fa');
      box(0.13, 1.79, 0.27, 0.15, 0.05, 0.04, '#f5f7fa');
      for (var n = -2; n <= 2; n++) ball(n * 0.11, 1.38 - (2 - Math.abs(n)) * 0.035, 0.23, 0.07, 0.09, 0.05, '#c9ced6'); // necklace
      for (var c = 0; c < 3; c++) box(-0.12 + c * 0.12, 1.17, 0.22, 0.04, 0.22, 0.03, '#c9ced6', 0, 0, 0.4); // claw marks
    };

    R.wolverine = function () {
      R.humanoid({ skin: '#f2c9a0', shirt: '#e8b93b', pants: '#27408b', shoes: '#5d4630',
                   hair: 'none', eyes: 'none', mouth: 'none' });
      box(0, 1.84, 0.22, 0.52, 0.22, 0.14, '#27408b');               // mask band
      cone(-0.2, 2.1, -0.06, 0.16, 0.44, 0.16, '#27408b', -0.45, 0, 0.45);  // swept mask ears
      cone(0.2, 2.1, -0.06, 0.16, 0.44, 0.16, '#27408b', -0.45, 0, -0.45);
      box(-0.13, 1.85, 0.3, 0.13, 0.05, 0.03, '#f5f7fa');            // eyes on band
      box(0.13, 1.85, 0.3, 0.13, 0.05, 0.03, '#f5f7fa');
      box(0, 1.56, 0.27, 0.18, 0.04, 0.04, '#7a4a2b');               // mouth
      for (var s2 = -1; s2 <= 1; s2 += 2) {
        for (var ci = 0; ci < 3; ci++) {
          box(s2 * 0.44 + (ci - 1) * 0.07, 0.58, 0.26, 0.035, 0.3, 0.035, '#d8dee6', 1.15, 0, 0); // claws
        }
      }
    };

    R.deadpool = function () {
      R.humanoid({ skin: '#a81f24', shirt: '#a81f24', pants: '#23232c', shoes: '#5d4630',
                   hair: 'none', eyes: 'none', mouth: 'none', bulk: 1.05, belt: '#5d4630' });
      box(-0.14, 1.79, 0.27, 0.19, 0.19, 0.05, '#141414');           // black eye patches
      box(0.14, 1.79, 0.27, 0.19, 0.19, 0.05, '#141414');
      box(-0.14, 1.79, 0.3, 0.11, 0.11, 0.03, '#f5f7fa');            // white eyes
      box(0.14, 1.79, 0.3, 0.11, 0.11, 0.03, '#f5f7fa');
      box(0, 1.56, 0.27, 0.2, 0.09, 0.04, '#f5f0e6');                // mouth patch
      box(-0.17, 1.28, -0.28, 0.07, 0.85, 0.05, '#8a8f98', 0, 0, 0.55);  // katanas on back
      box(0.17, 1.28, -0.28, 0.07, 0.85, 0.05, '#8a8f98', 0, 0, -0.55);
      box(-0.33, 1.64, -0.28, 0.1, 0.24, 0.06, '#4a3626', 0, 0, 0.55);
      box(0.33, 1.64, -0.28, 0.1, 0.24, 0.06, '#4a3626', 0, 0, -0.55);
    };

    R.joker = function () {
      R.humanoid({ skin: '#f5f1e8', shirt: '#5b2a86', pants: '#5b2a86', shoes: '#2b2b2b',
                   hair: 'flat', hairC: '#2e8b47', mouth: 'none' });
      ball(0, 1.68, 0.31, 0.13, 0.13, 0.1, '#c1272d');               // red nose
      box(0, 1.56, 0.28, 0.36, 0.09, 0.04, '#c1272d');               // grin
      box(0, 0.6, -0.26, 0.58, 0.55, 0.07, '#4a2270');               // coattail
      box(0, 1.43, 0.24, 0.14, 0.08, 0.05, '#2e8b47');               // bowtie
      ball(-0.2, 1.3, 0.24, 0.1, 0.1, 0.06, '#f2c230');              // lapel flower
      ball(-0.2, 1.3, 0.27, 0.05, 0.05, 0.04, '#c1272d');
    };

    R.wonderwoman = function () {
      R.humanoid({ skin: '#f2c9a0', shirt: '#c1272d', pants: '#f2c9a0', shoes: '#c1272d',
                   hair: 'long', hairC: '#4a2f1d', skirt: '#27408b', mouth: 'smile' });
      box(0, 1.32, 0.22, 0.2, 0.14, 0.05, '#e8b93b', 0, 0, PI / 4);  // W emblem
      box(0, 1.95, 0.16, 0.42, 0.1, 0.36, '#e8b93b');                // tiara
      box(0, 1.94, 0.35, 0.09, 0.09, 0.04, '#c1272d');               // tiara gem
      box(0, 0.99, 0.2, 0.5, 0.12, 0.06, '#e8b93b');                 // belt
      cyl(-0.44, 0.82, 0.04, 0.26, 0.14, 0.26, '#e8b93b');           // bracelets
      cyl(0.44, 0.82, 0.04, 0.26, 0.14, 0.26, '#e8b93b');
      var swb = moving ? Math.sin(gait) * 0.45 : 0;
      box(-0.17, 0.2, 0.03 + swb * 0.15, 0.28, 0.42, 0.32, '#c1272d', swb, 0, 0);   // tall boots
      box(0.17, 0.2, 0.03 - swb * 0.15, 0.28, 0.42, 0.32, '#c1272d', -swb, 0, 0);
    };

    R.harrypotter = function () {
      R.humanoid({ skin: '#f2c9a0', shirt: '#23232c', pants: '#23232c', shoes: '#141414',
                   hair: 'spiky', hairC: '#141414', robe: '#23232c', mouth: 'smile', bulk: 0.95 });
      box(-0.13, 1.79, 0.29, 0.2, 0.2, 0.03, '#3a3f4a', 0, 0, 0, 0.35);  // round glasses
      box(0.13, 1.79, 0.29, 0.2, 0.2, 0.03, '#3a3f4a', 0, 0, 0, 0.35);
      box(0, 1.82, 0.29, 0.09, 0.035, 0.03, '#141414');              // bridge
      box(0.17, 1.93, 0.26, 0.05, 0.15, 0.03, '#c8543a', 0, 0, 0.5); // lightning scar
      box(0, 1.47, 0.1, 0.48, 0.15, 0.46, '#a81f24');                // Gryffindor scarf
      box(0.15, 1.16, 0.27, 0.15, 0.5, 0.06, '#a81f24');
      box(0.15, 1.03, 0.28, 0.15, 0.1, 0.06, '#e8b93b');
      cyl(0.5, 0.62, 0.32, 0.045, 0.42, 0.045, '#7a4a2b', 1.15, 0, 0);  // wand
    };

    R.hermione = function () {
      R.humanoid({ skin: '#f2c9a0', shirt: '#23232c', pants: '#23232c', shoes: '#141414',
                   hair: 'long', hairC: '#6e4a2f', robe: '#23232c', mouth: 'smile', bulk: 0.92 });
      ball(0, 2.0, -0.06, 0.62, 0.32, 0.56, '#6e4a2f');               // bushy hair volume
      box(0, 1.47, 0.1, 0.48, 0.15, 0.46, '#a81f24');
      box(-0.15, 1.16, 0.27, 0.15, 0.5, 0.06, '#a81f24');
      box(-0.15, 1.03, 0.28, 0.15, 0.1, 0.06, '#e8b93b');
      cyl(0.48, 0.62, 0.32, 0.045, 0.42, 0.045, '#7a4a2b', 1.15, 0, 0);  // wand
    };

    function plumber(capC, bulk) {
      R.humanoid({ skin: '#f2c9a0', shirt: capC, pants: '#2456c8', shoes: '#7a4a2b',
                   hair: 'flat', hairC: '#5d3a1e', bulk: bulk, mouth: 'smile', gloves: '#f5f7fa' });
      box(0, 2.0, -0.02, 0.58, 0.2, 0.56, capC);                     // cap
      box(0, 1.92, 0.34, 0.46, 0.06, 0.26, capC);                    // brim
      box(0, 2.01, 0.27, 0.17, 0.15, 0.04, '#f5f7fa');               // badge
      ball(0, 1.7, 0.29, 0.18, 0.17, 0.17, '#e8a878');               // nose
      box(0, 1.6, 0.28, 0.32, 0.09, 0.07, '#3a2415');                // mustache
      box(0, 1.14, 0.19, 0.4, 0.4, 0.06, '#2456c8');                 // overalls bib
      box(-0.14, 1.34, 0.19, 0.1, 0.26, 0.05, '#2456c8');            // straps
      box(0.14, 1.34, 0.19, 0.1, 0.26, 0.05, '#2456c8');
      ball(-0.14, 1.26, 0.23, 0.06, 0.06, 0.04, '#f2c230');          // buttons
      ball(0.14, 1.26, 0.23, 0.06, 0.06, 0.04, '#f2c230');
    }
    R.mario = function () { plumber('#c1272d', 0.88); };
    R.luigi = function () { plumber('#2e9e4f', 0.94); };


    R.mickey = function () {
      R.humanoid({ skin: '#232323', shirt: '#232323', pants: '#232323', shoes: '#f2c230',
                   hair: 'none', eyes: 'none', mouth: 'none', bulk: 0.85 });
      ball(-0.28, 2.06, 0, 0.4, 0.4, 0.16, '#141414');               // round ears
      ball(0.28, 2.06, 0, 0.4, 0.4, 0.16, '#141414');
      ball(0, 1.67, 0.17, 0.44, 0.42, 0.3, '#e8b48c');               // tan face
      ball(0, 1.7, 0.35, 0.13, 0.11, 0.1, '#141414');                // nose
      box(-0.11, 1.8, 0.31, 0.07, 0.14, 0.04, '#141414');            // eyes
      box(0.11, 1.8, 0.31, 0.07, 0.14, 0.04, '#141414');
      box(0, 1.56, 0.31, 0.15, 0.03, 0.03, '#141414');               // smile
      box(0, 0.82, 0, 0.6, 0.3, 0.42, '#c1272d');                    // red shorts
      ball(-0.12, 0.84, 0.22, 0.06, 0.06, 0.03, '#f2c230');          // buttons
      ball(0.12, 0.84, 0.22, 0.06, 0.06, 0.03, '#f2c230');
      ball(-0.39, 0.66, 0.08, 0.21, 0.21, 0.21, '#f5f7fa');          // white gloves
      ball(0.39, 0.66, 0.08, 0.21, 0.21, 0.21, '#f5f7fa');
    };

    R.spongebob = function () {
      var sw = moving ? Math.sin(gait) * 0.5 : 0;
      cyl(-0.22, 0.3, 0, 0.11, 0.5, 0.11, '#ffcf3d', sw, 0, 0);      // legs
      cyl(0.22, 0.3, 0, 0.11, 0.5, 0.11, '#ffcf3d', -sw, 0, 0);
      box(-0.22, 0.14, 0.02 + sw * 0.2, 0.22, 0.2, 0.3, '#f5f5f0', sw, 0, 0);   // socks
      box(0.22, 0.14, 0.02 - sw * 0.2, 0.22, 0.2, 0.3, '#f5f5f0', -sw, 0, 0);
      box(-0.22, 0.05, 0.08 + sw * 0.25, 0.26, 0.11, 0.44, '#141414', sw, 0, 0); // shoes
      box(0.22, 0.05, 0.08 - sw * 0.25, 0.26, 0.11, 0.44, '#141414', -sw, 0, 0);
      box(0, 1.2, 0, 1.08, 1.3, 0.54, '#ffcf3d');                    // sponge body
      box(0, 0.68, 0, 1.1, 0.16, 0.56, '#f5f5f0');                   // shirt strip
      box(0, 0.5, 0, 1.12, 0.36, 0.58, '#8a5a34');                   // brown pants
      box(0, 0.65, 0.29, 0.72, 0.07, 0.04, '#141414');               // belt
      box(-0.2, 0.65, 0.3, 0.08, 0.1, 0.03, '#141414');
      box(0.2, 0.65, 0.3, 0.08, 0.1, 0.03, '#141414');
      box(0, 0.78, 0.28, 0.13, 0.34, 0.04, '#c1272d');               // tie
      cyl(-0.62, 1.12, 0, 0.09, 0.55, 0.09, '#ffcf3d', -sw, 0, 0.5); // arms
      cyl(0.62, 1.12, 0, 0.09, 0.55, 0.09, '#ffcf3d', sw, 0, -0.5);
      ball(-0.72, 0.86, 0, 0.15, 0.15, 0.15, '#ffcf3d');
      ball(0.72, 0.86, 0, 0.15, 0.15, 0.15, '#ffcf3d');
      ball(-0.2, 1.56, 0.25, 0.32, 0.36, 0.14, '#f5f7fa');           // big eyes
      ball(0.2, 1.56, 0.25, 0.32, 0.36, 0.14, '#f5f7fa');
      ball(-0.2, 1.55, 0.33, 0.16, 0.21, 0.07, '#6db3e8');           // irises
      ball(0.2, 1.55, 0.33, 0.16, 0.21, 0.07, '#6db3e8');
      ball(-0.2, 1.56, 0.37, 0.08, 0.11, 0.04, '#141414');           // pupils
      ball(0.2, 1.56, 0.37, 0.08, 0.11, 0.04, '#141414');
      box(0, 1.42, 0.42, 0.09, 0.09, 0.32, '#ffcf3d');               // long nose
      box(0, 1.2, 0.28, 0.52, 0.1, 0.04, '#8a5a34');                 // smile
      box(-0.09, 1.1, 0.29, 0.12, 0.15, 0.04, '#f5f7fa');            // buck teeth
      box(0.09, 1.1, 0.29, 0.12, 0.15, 0.04, '#f5f7fa');
      box(-0.38, 1.34, 0.28, 0.05, 0.05, 0.03, '#c98a3a');           // freckles
      box(-0.32, 1.29, 0.28, 0.05, 0.05, 0.03, '#c98a3a');
      box(0.38, 1.34, 0.28, 0.05, 0.05, 0.03, '#c98a3a');
      box(0.32, 1.29, 0.28, 0.05, 0.05, 0.03, '#c98a3a');
      box(-0.45, 1.05, 0.28, 0.09, 0.12, 0.03, '#e8b93b');           // pores
      box(0.42, 0.95, 0.28, 0.09, 0.12, 0.03, '#e8b93b');
      box(-0.3, 1.72, 0.28, 0.09, 0.12, 0.03, '#e8b93b');
    };

    R.bugsbunny = function () {
      R.humanoid({ skin: '#b9c0c9', shirt: '#c6cdd6', pants: '#b9c0c9', shoes: '#f5f5f0',
                   hair: 'none', mouth: 'none', bulk: 0.95 });
      var swb2 = moving ? Math.sin(gait) * 0.45 : 0;
      box(-0.13, 2.48, -0.04, 0.17, 1.05, 0.1, '#b9c0c9', 0, 0, 0.1);   // long ears
      box(0.13, 2.48, -0.04, 0.17, 1.05, 0.1, '#b9c0c9', 0, 0, -0.1);
      box(-0.15, 2.48, 0.02, 0.09, 0.88, 0.05, '#f2a7b8', 0, 0, 0.1);  // pink inners
      box(0.15, 2.48, 0.02, 0.09, 0.88, 0.05, '#f2a7b8', 0, 0, -0.1);
      box(0, 1.05, 0.2, 0.4, 0.62, 0.07, '#f5f7fa');                   // white belly
      box(0, 1.57, 0.24, 0.34, 0.26, 0.14, '#f5f7fa');                 // muzzle
      box(0, 1.67, 0.32, 0.1, 0.07, 0.05, '#e87a9a');                  // nose
      box(0, 1.51, 0.31, 0.13, 0.17, 0.04, '#ffffff');                 // teeth
      ball(0, 0.78, -0.27, 0.26, 0.26, 0.26, '#f5f7fa');               // tail
      box(-0.16, 0.07, 0.14 + swb2 * 0.22, 0.27, 0.14, 0.58, '#f5f7fa', swb2, 0, 0);  // big feet
      box(0.16, 0.07, 0.14 - swb2 * 0.22, 0.27, 0.14, 0.58, '#f5f7fa', -swb2, 0, 0);
      cone(0.48, 0.6, 0.26, 0.2, 0.45, 0.2, '#e8762b', PI - 0.5, 0, 0);  // carrot in hand
      box(0.48, 0.9, 0.34, 0.07, 0.2, 0.07, '#3fa362', 0, 0, 0.3);
      box(0.48, 0.9, 0.34, 0.07, 0.2, 0.07, '#3fa362', 0, 0, -0.3);
    };

    R.donaldduck = function () {
      var start = P.length;
      R.duck();
      for (var i = start; i < P.length; i++) {
        if (P[i].c === '#ffd83d') P[i].c = '#f7f7f2';
        else if (P[i].c === '#f0b41f') P[i].c = '#dfe8f2';
      }
      cyl(0, 2.5, 0.78, 0.66, 0.16, 0.66, '#f5f7fa', 0.15, 0, 0.08);   // sailor hat
      ball(0, 2.62, 0.78, 0.42, 0.22, 0.42, '#f5f7fa');
      box(0, 1.08, 0.92, 1.25, 0.75, 0.3, '#2b5fc7');                 // sailor shirt front
      box(0, 1.18, -0.72, 1.15, 0.85, 0.32, '#2b5fc7', -0.35, 0, 0);  // collar flap
      box(0, 1.52, 1.3, 0.34, 0.15, 0.12, '#c1272d');                 // red bowtie
    };

    R.naruto = function () {
      R.humanoid({ skin: '#f2c9a0', shirt: '#e8762b', pants: '#2456c8', shoes: '#2b6cb0',
                   hair: 'spiky', hairC: '#f7d154', mouth: 'grin' });
      box(0, 1.88, 0.24, 0.54, 0.17, 0.08, '#27408b');               // headband
      box(0, 1.88, 0.29, 0.27, 0.13, 0.04, '#c9ced6');               // metal plate
      for (var s = -1; s <= 1; s += 2) {
        for (var j = 0; j < 3; j++) {
          box(s * 0.2, 1.62 + j * 0.07, 0.28, 0.13, 0.03, 0.03, '#8a5a34', 0, 0, s * (0.2 - j * 0.15)); // whiskers
        }
      }
      box(0, 1.44, 0.08, 0.5, 0.15, 0.44, '#3f7a3a');                // green collar
    };

    R.goku = function () {
      R.humanoid({ skin: '#f2c9a0', shirt: '#e8762b', pants: '#e8762b', shoes: '#2456c8',
                   hair: 'none', mouth: 'grin' });
      cone(0, 2.32, -0.05, 0.55, 1.0, 0.55, '#141414', -0.15, 0, 0);     // huge spiky hair
      cone(-0.34, 2.16, -0.05, 0.38, 0.78, 0.38, '#141414', 0, 0, 0.5);
      cone(0.34, 2.16, -0.05, 0.38, 0.78, 0.38, '#141414', 0, 0, -0.5);
      cone(-0.16, 2.06, -0.3, 0.32, 0.66, 0.32, '#141414', -0.6, 0, 0.2);
      cone(0.2, 2.09, -0.28, 0.3, 0.62, 0.3, '#141414', -0.55, 0, -0.25);
      box(0, 0.9, 0, 0.68, 0.18, 0.46, '#2456c8');                        // belt
      cyl(-0.44, 0.82, 0.04, 0.25, 0.15, 0.25, '#2456c8');               // wristbands
      cyl(0.44, 0.82, 0.04, 0.25, 0.15, 0.25, '#2456c8');
      box(0, 1.31, 0.22, 0.2, 0.24, 0.05, '#f2c9a0');                    // gi V opening
    };

    R.luffy = function () {
      R.humanoid({ skin: '#f2c9a0', shirt: '#f2c9a0', pants: '#f2c9a0', shoes: '#8a5a34',
                   hair: 'none', mouth: 'grin' });
      box(-0.28, 1.12, 0, 0.18, 0.62, 0.4, '#c1272d');                   // open vest sides
      box(0.28, 1.12, 0, 0.18, 0.62, 0.4, '#c1272d');
      box(0, 0.74, 0, 0.64, 0.34, 0.46, '#3a6bc8');                      // blue shorts
      box(-0.15, 1.64, 0.28, 0.05, 0.13, 0.03, '#8a5a34', 0, 0, 0.4);   // scar under eye
      cyl(0, 2.04, 0, 1.02, 0.05, 1.02, '#e8c85a');                      // straw hat
      ball(0, 2.14, 0, 0.58, 0.32, 0.58, '#e8c85a');
      cyl(0, 2.08, 0, 0.62, 0.09, 0.62, '#c1272d');                      // red band
    };

    R.elsa = function () {
      R.humanoid({ skin: '#ffe3d0', shirt: '#a8d8f0', pants: '#cfeafb', shoes: '#cfeafb',
                   hair: 'long', hairC: '#f5eeda', skirt: '#cfeafb', skirtScale: 0.35,
                   bulk: 0.9, mouth: 'smile' });
      box(0, 1.02, -0.3, 0.72, 1.35, 0.06, '#bfe3f7', 0.06, 0, 0, 0.55);  // sheer cape
      box(0, 1.28, 0.2, 0.05, 0.16, 0.04, '#ffffff');                     // snowflake bodice
      box(0, 1.28, 0.2, 0.16, 0.05, 0.04, '#ffffff');
      box(-0.3, 0.72, 0.36, 0.07, 0.07, 0.04, '#ffffff', 0, 0, 0.7);      // skirt sparkles
      box(0.25, 0.88, 0.34, 0.06, 0.06, 0.04, '#ffffff', 0, 0, 0.3);
      box(0.05, 0.62, 0.38, 0.06, 0.06, 0.04, '#ffffff', 0, 0, 1.1);
      box(-0.12, 0.95, 0.33, 0.05, 0.05, 0.04, '#ffffff', 0, 0, 0.5);
    };

    R.jacksparrow = function () {
      R.humanoid({ skin: '#e8b48c', shirt: '#e8e0c8', pants: '#4a3b2c', shoes: '#3a2c1c',
                   hair: 'long', hairC: '#2b2018', mouth: 'grin' });
      box(0, 1.97, -0.02, 0.6, 0.16, 0.58, '#a81f24');                    // bandana
      box(0, 2.09, 0, 0.92, 0.09, 0.74, '#141414');                       // tricorn brim
      box(0, 2.21, 0, 0.54, 0.2, 0.46, '#141414');                        // crown
      box(0, 2.07, 0.35, 0.54, 0.24, 0.08, '#141414', -0.35, 0, 0);       // front fold
      ball(-0.31, 1.74, 0.12, 0.06, 0.06, 0.06, '#c9a227');               // hair beads
      ball(0.31, 1.74, 0.12, 0.06, 0.06, 0.06, '#c9a227');
      ball(-0.32, 1.62, 0.14, 0.06, 0.06, 0.06, '#8a5a34');
      ball(0.32, 1.62, 0.14, 0.06, 0.06, 0.06, '#a81f24');
      box(0, 1.52, 0.25, 0.15, 0.2, 0.08, '#2b2018');                     // goatee
      box(0, 0.95, -0.26, 0.72, 1.15, 0.08, '#6e4a2f');                   // coat back
      box(-0.44, 0.72, 0.18, 0.08, 0.52, 0.04, '#c9ced6', 0, 0, 0.5);     // sword at hip
      box(-0.58, 0.93, 0.2, 0.17, 0.06, 0.06, '#c9a227');
      box(0, 0.8, 0.22, 0.16, 0.14, 0.05, '#c9a227');                     // belt buckle
    };

    R.terminator = function () {
      R.humanoid({ skin: '#e8b48c', shirt: '#1c1c1e', pants: '#23232c', shoes: '#141414',
                   hair: 'flat', hairC: '#2b2b2b', eyes: 'none', mouth: 'none', bulk: 1.15 });
      box(0, 1.79, 0.28, 0.46, 0.13, 0.06, '#0a0a0c');                    // sunglasses
      box(0, 1.56, 0.27, 0.16, 0.035, 0.04, '#5d3a26');                  // stern mouth
      box(-0.3, 1.42, 0.16, 0.18, 0.22, 0.3, '#141414', 0, 0, 0.4);      // jacket collar
      box(0.3, 1.42, 0.16, 0.18, 0.22, 0.3, '#141414', 0, 0, -0.4);
      ball(0.49, 0.66, 0.08, 0.19, 0.19, 0.19, '#b9c0c9');               // metal hand
    };

    R.heatblast = function () {
      R.humanoid({ skin: '#7a4630', shirt: '#6e3a26', pants: '#54362a', shoes: '#3a2a20',
                   hair: 'none', eyes: 'none', mouth: 'none', bulk: 1.18 });
      cone(-0.16, 2.12, -0.02, 0.24, 0.6, 0.24, '#ff8c1a', 0, 0, 0.25);  // flame head
      cone(0.16, 2.12, -0.02, 0.24, 0.6, 0.24, '#ff8c1a', 0, 0, -0.25);
      cone(0, 2.26, -0.04, 0.3, 0.8, 0.3, '#ff6a1a');
      cone(0, 2.2, -0.04, 0.15, 0.5, 0.15, '#ffb03a');
      box(-0.13, 1.79, 0.28, 0.14, 0.06, 0.04, '#ffd83d');               // glowing eyes
      box(0.13, 1.79, 0.28, 0.14, 0.06, 0.04, '#ffd83d');
      box(-0.5, 1.44, 0, 0.36, 0.2, 0.36, '#8a7a68');                    // rock shoulders
      box(0.5, 1.44, 0, 0.36, 0.2, 0.36, '#8a7a68');
      box(0, 1.18, 0.26, 0.05, 0.3, 0.03, '#ff8c1a', 0, 0, 0.6);         // glowing cracks
      box(-0.12, 1.0, 0.26, 0.05, 0.26, 0.03, '#ff8c1a', 0, 0, -0.5);
      box(0.14, 0.98, 0.27, 0.05, 0.24, 0.03, '#ffb03a', 0, 0, 0.4);
      box(-0.52, 1.0, 0.05, 0.2, 0.3, 0.24, '#7a6a5f');                   // rocky arms
      box(0.52, 1.0, 0.05, 0.2, 0.3, 0.24, '#7a6a5f');
    };

    R.fourarms = function () {
      R.humanoid({ skin: '#c84a3a', shirt: '#c84a3a', pants: '#d8c9a8', shoes: '#8a3b2e',
                   hair: 'none', eyes: 'none', mouth: 'none', bulk: 1.32, arms: 4, belt: '#2b2b2b' });
      box(-0.13, 1.86, 0.3, 0.13, 0.09, 0.04, '#f5f7fa');                 // four eyes
      box(0.13, 1.86, 0.3, 0.13, 0.09, 0.04, '#f5f7fa');
      box(-0.13, 1.73, 0.31, 0.12, 0.08, 0.04, '#f5f7fa');
      box(0.13, 1.73, 0.31, 0.12, 0.08, 0.04, '#f5f7fa');
      box(0, 2.0, -0.1, 0.34, 0.3, 0.55, '#a83a2c', -0.35, 0, 0);         // swept head fin
      box(0, 1.57, 0.3, 0.3, 0.05, 0.04, '#5d1f16');                     // mouth
      box(0, 0.8, 0.3, 0.2, 0.16, 0.06, '#c9ced6');                      // buckle
    };

    R.xlr8 = function () {
      R.humanoid({ skin: '#3a6bd8', shirt: '#23232c', pants: '#23232c', shoes: '#3a6bd8',
                   hair: 'none', eyes: 'none', mouth: 'none', bulk: 0.95 });
      wedge(0, 1.94, -0.24, 0.3, 0.36, 0.55, '#3a6bd8', -0.7, 0, 0);      // head fin back
      box(-0.13, 1.79, 0.27, 0.14, 0.05, 0.04, '#f5f7fa');               // eyes
      box(0.13, 1.79, 0.27, 0.14, 0.05, 0.04, '#f5f7fa');
      box(0, 1.3, 0.2, 0.34, 0.14, 0.05, '#f5f7fa');                     // chest stripe
      cyl(0, 0.72, -0.42, 0.11, 0.85, 0.11, '#23232c', 1.15, 0, 0);      // tail
    };

    R.ghostfreak = function () {
      R.humanoid({ skin: '#e8ecf2', shirt: '#e8ecf2', pants: '#d3dbe6', shoes: '#d3dbe6',
                   hair: 'none', eyes: 'none', mouth: 'none', bulk: 1.05 });
      ball(0, 1.8, 0.25, 0.25, 0.25, 0.12, '#f5f7fa');                   // one big eye
      ball(0, 1.8, 0.32, 0.14, 0.14, 0.06, '#39b54a');
      ball(0, 1.8, 0.36, 0.06, 0.06, 0.04, '#141414');
      box(0, 1.57, 0.27, 0.3, 0.09, 0.04, '#3a3f4a');                    // grin
      cone(0, 0.3, -0.02, 0.44, 0.68, 0.44, '#d3dbe6', PI, 0, 0);        // ghost tail tip
      for (var s = -1; s <= 1; s += 2) {
        for (var ci = 0; ci < 3; ci++) {
          cone(s * 0.46 + (ci - 1) * 0.09, 0.52, 0.18, 0.07, 0.3, 0.07, '#9aa3ad', 2.6, 0, 0); // claws
        }
      }
    };

    R.diamondhead = function () {
      R.humanoid({ skin: '#7fd4c9', shirt: '#bfe8e2', pants: '#5db8ac', shoes: '#4a9a90',
                   hair: 'none', mouth: 'none', bulk: 1.05 });
      cone(0, 2.2, -0.08, 0.26, 0.64, 0.26, '#bfe8e2', -0.3, 0, 0);       // head crystals
      cone(-0.2, 2.1, -0.06, 0.2, 0.5, 0.2, '#7fd4c9', -0.2, 0, 0.45);
      cone(0.2, 2.1, -0.06, 0.2, 0.5, 0.2, '#7fd4c9', -0.2, 0, -0.45);
      for (var bi = 0; bi < 3; bi++) cone(0, 1.52 - bi * 0.35, -0.3, 0.16, 0.42, 0.16, '#bfe8e2', -0.7, 0, 0); // back spikes
      cone(0, 1.22, 0.3, 0.2, 0.42, 0.2, '#7fd4c9', PI / 2, 0, 0);        // chest crystal point
      for (var s = -1; s <= 1; s += 2) {
        for (var fi = 0; fi < 3; fi++) {
          cone(s * 0.46 + (fi - 1) * 0.08, 0.58, 0.2, 0.06, 0.26, 0.06, '#bfe8e2', 2.4, 0, 0); // finger crystals
        }
      }
    };

    R.pikachu = function () {
      var bob = moving ? Math.abs(Math.sin(gait * 1.4)) * 0.12 : Math.sin(t * 3) * 0.03;
      ball(0, 0.62 + bob, -0.05, 1.0, 0.95, 1.15, '#ffd83d');            // body
      ball(0, 1.25 + bob, 0.3, 0.92, 0.88, 0.88, '#ffd83d');             // head
      box(-0.34, 1.95 + bob, 0.25, 0.16, 0.85, 0.2, '#ffd83d', 0, 0, 0.35);  // ears
      box(0.34, 1.95 + bob, 0.25, 0.16, 0.85, 0.2, '#ffd83d', 0, 0, -0.35);
      box(-0.53, 2.32 + bob, 0.25, 0.17, 0.3, 0.21, '#23232c', 0, 0, 0.35);  // black tips
      box(0.53, 2.32 + bob, 0.25, 0.17, 0.3, 0.21, '#23232c', 0, 0, -0.35);
      ball(-0.37, 1.12 + bob, 0.64, 0.22, 0.22, 0.12, '#e5342b');          // red cheeks
      ball(0.37, 1.12 + bob, 0.64, 0.22, 0.22, 0.12, '#e5342b');
      ball(-0.18, 1.37 + bob, 0.7, 0.13, 0.17, 0.1, '#181818');            // eyes
      ball(0.18, 1.37 + bob, 0.7, 0.13, 0.17, 0.1, '#181818');
      box(0, 1.13 + bob, 0.74, 0.2, 0.05, 0.04, '#8a5a34', 0, 0, 0.15);    // smile
      box(-0.48, 0.72 + bob, 0.25, 0.14, 0.45, 0.18, '#ffd83d', 0.3, 0, 0.3);  // arms
      box(0.48, 0.72 + bob, 0.25, 0.14, 0.45, 0.18, '#ffd83d', 0.3, 0, -0.3);
      box(-0.3, 0.08, 0.3, 0.3, 0.14, 0.55, '#ffd83d');                     // feet
      box(0.3, 0.08, 0.3, 0.3, 0.14, 0.55, '#ffd83d');
      box(0, 0.95, -0.85, 0.4, 0.7, 0.16, '#ffd83d', -0.5, 0, 0);          // lightning tail
      box(0.1, 1.45, -1.05, 0.38, 0.65, 0.16, '#ffd83d', 0.35, 0, 0.2);
      box(-0.05, 1.95, -1.15, 0.34, 0.6, 0.16, '#ffd83d', -0.3, 0, -0.15);
    };

    R.sonic = function () {
      var sw = moving ? Math.sin(gait * 1.9) * 0.55 : 0;
      var bob = moving ? Math.abs(Math.sin(gait * 1.9)) * 0.08 : Math.sin(t * 3) * 0.03;
      box(-0.16, 0.34, 0, 0.16, 0.55, 0.2, '#2456c8', sw, 0, 0);          // legs
      box(0.16, 0.34, 0, 0.16, 0.55, 0.2, '#2456c8', -sw, 0, 0);
      box(-0.16, 0.1, 0.14 + sw * 0.35, 0.24, 0.18, 0.55, '#d42a20', sw, 0, 0);   // red shoes
      box(0.16, 0.1, 0.14 - sw * 0.35, 0.24, 0.18, 0.55, '#d42a20', -sw, 0, 0);
      box(-0.16, 0.21, 0.2 + sw * 0.35, 0.26, 0.08, 0.3, '#f5f7fa', sw, 0, 0);    // shoe stripes
      box(0.16, 0.21, 0.2 - sw * 0.35, 0.26, 0.08, 0.3, '#f5f7fa', -sw, 0, 0);
      ball(0, 0.95 + bob, 0, 0.8, 0.9, 0.68, '#2456c8');                  // body
      ball(0, 0.92 + bob, 0.22, 0.52, 0.62, 0.4, '#e8c39a');              // tan belly
      cyl(-0.47, 0.95 + bob, 0, 0.11, 0.5, 0.11, '#e8c39a', -sw * 0.7, 0, 0.15);  // arms
      cyl(0.47, 0.95 + bob, 0, 0.11, 0.5, 0.11, '#e8c39a', sw * 0.7, 0, -0.15);
      ball(-0.49, 0.68 + bob, sw * 0.2, 0.21, 0.21, 0.21, '#f5f7fa');     // gloves
      ball(0.49, 0.68 + bob, -sw * 0.2, 0.21, 0.21, 0.21, '#f5f7fa');
      ball(0, 1.62 + bob, 0.05, 0.78, 0.74, 0.74, '#2456c8');             // head
      cone(-0.24, 2.16 + bob, -0.1, 0.2, 0.5, 0.2, '#2456c8', -0.3, 0, 0.25);  // ears
      cone(0.24, 2.16 + bob, -0.1, 0.2, 0.5, 0.2, '#2456c8', -0.3, 0, -0.25);
      ball(-0.24, 2.13 + bob, -0.02, 0.11, 0.24, 0.08, '#e8c39a');
      ball(0.24, 2.13 + bob, -0.02, 0.11, 0.24, 0.08, '#e8c39a');
      cone(0, 1.98 + bob, -0.38, 0.2, 0.78, 0.2, '#2456c8', -1.0, 0, 0);      // quills swept back
      cone(-0.29, 1.82 + bob, -0.32, 0.18, 0.7, 0.18, '#2456c8', -1.1, 0, 0.35);
      cone(0.29, 1.82 + bob, -0.32, 0.18, 0.7, 0.18, '#2456c8', -1.1, 0, -0.35);
      cone(-0.31, 1.56 + bob, -0.3, 0.16, 0.6, 0.16, '#2456c8', -1.2, 0, 0.5);
      cone(0.31, 1.56 + bob, -0.3, 0.16, 0.6, 0.16, '#2456c8', -1.2, 0, -0.5);
      ball(0, 1.48 + bob, 0.42, 0.44, 0.34, 0.3, '#e8c39a');               // muzzle
      ball(0, 1.67 + bob, 0.54, 0.15, 0.11, 0.12, '#141414');             // nose
      box(0, 1.8 + bob, 0.4, 0.44, 0.3, 0.1, '#f5f7fa');                   // joined eyes
      ball(-0.09, 1.8 + bob, 0.46, 0.09, 0.15, 0.06, '#2b2b2b');
      ball(0.09, 1.8 + bob, 0.46, 0.09, 0.15, 0.06, '#2b2b2b');
      box(0, 1.41 + bob, 0.5, 0.17, 0.04, 0.04, '#8a5a34');                // smile
    };

    R.godzilla = function () {
      var sw = moving ? Math.sin(gait) * 0.35 : 0;
      box(0, 1.75, -0.1, 1.3, 2.1, 1.5, '#4a7a3d', -0.05, 0, 0);          // torso
      box(0, 1.65, 0.52, 0.95, 1.7, 0.35, '#9ab87a');                     // pale belly
      cyl(0, 2.55, 0.3, 0.95, 0.85, 0.95, '#4a7a3d', 0.35, 0, 0);         // neck
      box(0, 2.95, 0.5, 0.9, 0.78, 1.1, '#4a7a3d');                       // head
      box(0, 2.78, 1.15, 0.68, 0.42, 0.55, '#527f42');                    // snout
      box(0, 2.52, 1.0, 0.62, 0.16, 0.75, '#3f6b34');                     // jaw
      for (var ti = -1; ti <= 1; ti++) box(ti * 0.18, 2.62, 1.38, 0.09, 0.16, 0.05, '#f5f7fa'); // teeth
      ball(-0.32, 3.12, 0.95, 0.15, 0.15, 0.1, '#ffd83d');               // eyes
      ball(0.32, 3.12, 0.95, 0.15, 0.15, 0.1, '#ffd83d');
      box(-0.32, 3.3, 0.92, 0.32, 0.12, 0.1, '#2e4a26', 0, 0, 0.3);       // brows
      box(0.32, 3.3, 0.92, 0.32, 0.12, 0.1, '#2e4a26', 0, 0, -0.3);
      box(-0.78, 1.9, 0.3, 0.34, 0.9, 0.34, '#4a7a3d', sw, 0, 0);         // arms
      box(0.78, 1.9, 0.3, 0.34, 0.9, 0.34, '#4a7a3d', -sw, 0, 0);
      for (var s = -1; s <= 1; s += 2) {
        for (var ci = 0; ci < 3; ci++) {
          cone(s * 0.78 + (ci - 1) * 0.12, 1.38, 0.45, 0.07, 0.24, 0.07, '#f5f7fa', 2.8, 0, 0); // claws
        }
      }
      box(-0.38, 0.55, -0.05, 0.52, 1.1, 0.6, '#426e37', sw, 0, 0);       // legs
      box(0.38, 0.55, -0.05, 0.52, 1.1, 0.6, '#426e37', -sw, 0, 0);
      box(-0.38, 0.09, 0.25 + sw * 0.3, 0.55, 0.18, 0.95, '#426e37', sw, 0, 0);  // feet
      box(0.38, 0.09, 0.25 - sw * 0.3, 0.55, 0.18, 0.95, '#426e37', -sw, 0, 0);
      for (var s2 = -1; s2 <= 1; s2 += 2) {
        for (var toi = 0; toi < 3; toi++) {
          cone(s2 * 0.38 + (toi - 1) * 0.16, 0.1, 0.78 - (s2 < 0 ? -sw * 0.3 : sw * 0.3), 0.09, 0.3, 0.09, '#f5f7fa', PI / 2, 0, 0);
        }
      }
      for (var pi = 0; pi < 6; pi++) {                                    // dorsal plates
        var f = pi / 5;
        wedge(0, 3.08 - f * 1.85, -0.05 - f * 1.45, 0.52 * (1 - f * 0.35), 0.68 * (1 - f * 0.4), 0.3, '#2e4a26', -0.3 - f * 0.45, 0, 0);
      }
      var wag = Math.sin(t * 2) * 0.08;
      cyl(0, 1.15, -1.2, 0.78, 1.35, 0.78, '#4a7a3d', 1.25, wag, 0);      // tail segments
      cyl(0, 0.85, -2.25, 0.52, 1.3, 0.52, '#527f42', 1.1, wag * 1.4, 0);
      cyl(0, 0.62, -3.15, 0.3, 1.1, 0.3, '#527f42', 0.95, wag * 1.8, 0);
      cone(0, 0.45, -3.85, 0.22, 0.6, 0.22, '#3f6b34', 1.4, wag * 2, 0);
    };


    // ---- universal creature assembler (builds ANY described creature) -------
    // Base body per plan (quadruped/bird/fish/serpent/insect/humanoid/blob),
    // recolored from the spec palette, then dressed with spec extras:
    // horns, antlers, wings, crests, spikes, extra heads/eyes, fangs, tusks,
    // trunk, beak, antennae, tails, accessories and elemental effects.
    function recolorRange(a, b, pal) {
      for (var i = a; i < b; i++) {
        var c = P[i].c;
        if (c === '#181818' || c === '#e5342b' || c === '#ff8c1a') continue;
        var rgb = hexRgb(c), lum = (rgb[0] + rgb[1] + rgb[2]) / 765;
        P[i].c = lum > 0.72 ? pal.belly : (lum < 0.3 ? pal.dark : pal.main);
      }
    }

    R.creature = function (spec, ent) {
      var C = spec.colors;
      var plan = spec.plan;
      var start = P.length;
      var lm = { headTop: [0, 1.6, 0.3], headHalf: 0.25, wingAnchor: [0, 1.2, -0.2, 0.5], spine: [], back: [0, 1.4, -0.3], headFront: [0, 1.2, 0.9] };
      var info = null;

      if (plan === 'quadruped') {
        info = quadruped({
          body: C.main, belly: C.belly, legs: C.dark, head: C.main,
          snout: !spec.beak, snoutC: C.main, nose: C.dark,
          ears: spec.ears || 'point', earC: C.main,
          tail: spec.tail === 'sting' ? 'long' : (spec.tail || 'down'), tailC: C.main,
          mane: spec.mane ? C.accent : null,
          stripes: spec.stripes ? { count: 5, color: C.accent } : null,
          spots: spec.scales ? [[0.35, 0.15, 0.45, 0.4], [-0.35, -0.05, 0.5, 0.45], [0, -0.3, 0.4, 0.4]] : null,
          spotColor: C.dark,
          neckLen: spec.neck ? 1.15 : undefined,
          whiskers: spec.whiskers
        });
        lm.headTop = [0, info.headY + 0.34, info.headZ];
        lm.headHalf = 0.26;
        lm.headFront = [0, info.headY, info.headZ + 0.36];
        lm.wingAnchor = [0, info.bodyY + 0.5, -0.1, info.bodyW / 2];
        lm.back = [0, info.bodyY + info.bodyH / 2, -0.2];
        for (var si = 0; si < 5; si++) {
          var fz = info.headZ - 0.35 - si * ((info.headZ + info.bodyL / 2 - 0.1) / 4);
          lm.spine.push([0, info.bodyY + info.bodyH / 2 + 0.08, fz, 0.2 - si * 0.015]);
        }
      } else if (plan === 'bird') {
        bird({ body: C.main, belly: C.belly, wings: C.accent, head: C.main, beak: C.accent,
               crest: spec.crest ? C.accent : null, tailFan: spec.tail === 'fan' ? 3 : 1, tail: C.accent });
        lm.headTop = [0, 2.18, 0.62]; lm.headHalf = 0.3;
        lm.headFront = [0, 1.86, 1.02];
        lm.wingAnchor = [0, 1.35, -0.05, 0.55];
        lm.back = [0, 1.55, -0.3];
        lm.spine = [[0, 1.95, 0.3, 0.16], [0, 1.78, -0.15, 0.15], [0, 1.6, -0.55, 0.13]];
      } else if (plan === 'fish') {
        R.fishLike({ body: C.main, belly: C.belly, fin: C.accent });
        lm.headTop = [0, 1.42, 0.55]; lm.headHalf = 0.3;
        lm.headFront = [0, 1.05, 1.02];
        lm.wingAnchor = [0, 0.95, 0.2, 0.55];
        lm.back = [0, 1.35, -0.4];
        lm.spine = [[0, 1.72, 0.35, 0.2], [0, 1.75, -0.2, 0.2], [0, 1.66, -0.75, 0.16]];
      } else if (plan === 'serpent') {
        R.snake();
        recolorRange(start, P.length, C);
        lm.headTop = [0, 0.88, 1.5]; lm.headHalf = 0.18;
        lm.headFront = [0, 0.55, 2.0];
        lm.wingAnchor = [0, 0.95, 0.7, 0.3];
        lm.back = [0, 0.85, 0.2];
        lm.spine = [[0, 0.82, 1.05, 0.15], [0, 0.8, 0.45, 0.17], [0, 0.78, -0.15, 0.17], [0, 0.72, -0.8, 0.15], [0, 0.64, -1.4, 0.12]];
      } else if (plan === 'insect') {
        R.bug();
        recolorRange(start, P.length, C);
        lm.headTop = [0, 0.7, 0.95]; lm.headHalf = 0.12;
        lm.headFront = [0, 0.45, 1.05];
        lm.wingAnchor = [0, 0.85, -0.25, 0.3];
        lm.back = [0, 0.95, -0.45];
        lm.spine = [[0, 0.92, -0.3, 0.12], [0, 0.98, -0.6, 0.13], [0, 0.92, -0.9, 0.11]];
      } else if (plan === 'humanoid') {
        R.humanoid({
          skin: C.main, head: C.main, shirt: C.belly, sleeves: C.belly,
          pants: C.dark, shoes: C.dark,
          hair: spec.hair || 'flat', hairC: C.accent,
          eyes: spec.eyes === 2 ? undefined : 'none',
          mouth: spec.predator ? 'grin' : 'smile',
          bulk: spec.bulk || 1.1, gloves: C.main
        });
        lm.headTop = [0, 2.0, 0]; lm.headHalf = 0.2;
        lm.headFront = [0, 1.72, 0.27];
        lm.wingAnchor = [0, 1.32, -0.24, 0.42];
        lm.back = [0, 1.5, -0.24];
        lm.spine = [[0, 2.12, 0.1, 0.13], [0, 2.16, -0.05, 0.14], [0, 2.1, -0.2, 0.12]];
      } else { // blob
        var bob = moving ? Math.abs(Math.sin(gait * 1.6)) * 0.08 : Math.sin(t * 2.4) * 0.03;
        ball(0, 0.72 + bob, 0, 1.35, 1.15, 1.35, C.main);
        ball(0, 0.55 + bob, 0.3, 1.0, 0.8, 0.95, C.belly);
        var ey = 0.92 + bob;
        if (spec.eyes === 1) {
          ball(0, ey, 0.68, 0.3, 0.3, 0.14, '#f5f7fa'); ball(0, ey, 0.76, 0.15, 0.15, 0.08, '#181818');
        } else {
          var en = Math.max(2, spec.eyes || 2);
          for (var ei = 0; ei < en; ei++) {
            var exo = (ei - (en - 1) / 2) * 0.34;
            ball(exo, ey, 0.66 - Math.abs(exo) * 0.18, 0.24, 0.26, 0.12, '#f5f7fa');
            ball(exo, ey, 0.74 - Math.abs(exo) * 0.18, 0.12, 0.14, 0.08, '#181818');
          }
        }
        box(0, 0.62 + bob, 0.68, 0.3, 0.07, 0.06, C.dark);
        var fsw = moving ? Math.sin(gait * 1.6) * 0.25 : 0;
        box(-0.35, 0.08, 0.15 + fsw * 0.3, 0.34, 0.16, 0.5, C.dark, fsw, 0, 0);
        box(0.35, 0.08, 0.15 - fsw * 0.3, 0.34, 0.16, 0.5, C.dark, -fsw, 0, 0);
        lm.headTop = [0, 1.3 + bob, 0.1]; lm.headHalf = 0.35;
        lm.headFront = [0, 0.9, 0.7];
        lm.wingAnchor = [0, 0.95, -0.3, 0.6];
        lm.back = [0, 1.28, -0.25];
        lm.spine = [[0, 1.34, -0.1, 0.18], [-0.3, 1.22, -0.3, 0.15], [0.3, 1.22, -0.3, 0.15]];
      }

      // ---------- shared extras ----------
      function hideEyes() {
        for (var i = start; i < P.length; i++) if (P[i].c === '#181818' && P[i].d[0] < 0.3) P[i].c = C.main;
      }
      function addEyeBall(x, y, z, r) {
        ball(x, y, z, r, r, r * 0.6, '#f5f7fa');
        ball(x, y, z + r * 0.45, r * 0.5, r * 0.55, r * 0.4, '#181818');
      }
      function addHorns(n, col) {
        col = col || '#e8e2d2';
        var ht = lm.headTop;
        if (plan === 'fish') { cone(0, ht[1] - 0.05, ht[2] + 0.4, 0.13, 0.8, 0.13, col, -1.25, 0, 0); return; }
        if (n === 1) cone(ht[0], ht[1] + 0.3, ht[2], 0.2, 0.8, 0.2, col, -0.3, 0, 0);
        else {
          cone(ht[0] - lm.headHalf, ht[1] + 0.22, ht[2], 0.17, 0.62, 0.17, col, -0.15, 0, 0.32);
          cone(ht[0] + lm.headHalf, ht[1] + 0.22, ht[2], 0.17, 0.62, 0.17, col, -0.15, 0, -0.32);
        }
      }
      function addAntlers(col) {
        col = col || '#b09a7a';
        var ht = lm.headTop;
        for (var s = -1; s <= 1; s += 2) {
          cyl(ht[0] + s * lm.headHalf, ht[1] + 0.35, ht[2] - 0.05, 0.09, 0.8, 0.09, col, -0.35, 0, s * 0.35);
          cyl(ht[0] + s * (lm.headHalf + 0.16), ht[1] + 0.55, ht[2] - 0.1, 0.07, 0.45, 0.07, col, -0.8, 0, s * 0.7);
        }
      }
      function addAntennae() {
        var ht = lm.headTop;
        for (var s = -1; s <= 1; s += 2) {
          cyl(ht[0] + s * 0.14, ht[1] + 0.3, ht[2] + 0.05, 0.05, 0.55, 0.05, C.dark, 0.4, 0, s * 0.45);
          ball(ht[0] + s * 0.28, ht[1] + 0.55, ht[2] + 0.18, 0.13, 0.13, 0.13, C.accent);
        }
      }
      function addWings(kind) {
        var a = lm.wingAnchor;
        var flap = Math.sin(t * 13) * 0.6 + 0.15;
        for (var s = -1; s <= 1; s += 2) {
          if (kind === 'feather') {
            box(a[0] + s * (a[3] + 0.5), a[1], a[2], 1.7, 0.1, 0.95, C.accent, 0, -s * 0.25, s * flap);
            box(a[0] + s * (a[3] + 0.45), a[1] - 0.13, a[2] - 0.28, 1.25, 0.09, 0.6, C.main, 0, -s * 0.25, s * flap * 0.8);
          } else if (kind === 'membrane') {
            box(a[0] + s * (a[3] + 0.55), a[1] + 0.08, a[2] - 0.08, 1.8, 0.07, 0.85, C.dark, 0, -s * 0.2, s * (flap * 0.75 + 0.3));
          } else {
            var ff = Math.sin(t * 40) * 0.5;
            ball(a[0] + s * (a[3] + 0.35), a[1] + 0.16, a[2] - 0.12, 0.75, 0.08, 1.05, '#dff4ff', 0, -s * 0.5, s * (0.35 + ff), 0.55);
          }
        }
      }
      function addSpine(kind, col) {
        for (var i = 0; i < lm.spine.length; i++) {
          var p = lm.spine[i];
          cone(p[0] + (kind === 'spike' ? 0.13 : -0.13) * (i % 2 ? 1 : 0), p[1], p[2], p[3], p[3] * 2.1, p[3], col, -0.35, 0, 0);
        }
      }
      function addEars(kind) {
        var ht = lm.headTop;
        if (kind === 'long') {
          box(ht[0] - lm.headHalf - 0.02, ht[1] + 0.4, ht[2], 0.15, 0.85, 0.09, C.main, 0, 0, 0.14);
          box(ht[0] + lm.headHalf + 0.02, ht[1] + 0.4, ht[2], 0.15, 0.85, 0.09, C.main, 0, 0, -0.14);
        } else if (kind === 'round') {
          ball(ht[0] - lm.headHalf - 0.05, ht[1] + 0.05, ht[2], 0.3, 0.3, 0.14, C.main);
          ball(ht[0] + lm.headHalf + 0.05, ht[1] + 0.05, ht[2], 0.3, 0.3, 0.14, C.main);
        } else if (kind === 'point') {
          cone(ht[0] - lm.headHalf, ht[1] + 0.16, ht[2], 0.26, 0.45, 0.26, C.main, 0, 0, 0.2);
          cone(ht[0] + lm.headHalf, ht[1] + 0.16, ht[2], 0.26, 0.45, 0.26, C.main, 0, 0, -0.2);
        }
      }

      // eyes count adjustments (base plans draw 2 by default)
      if (spec.eyes !== 2 && plan !== 'humanoid' && plan !== 'blob') {
        hideEyes();
        var hf = lm.headFront;
        if (spec.eyes === 1) addEyeBall(hf[0], hf[1] + 0.08, hf[2] + 0.04, 0.17);
        else if (spec.eyes >= 3) {
          addEyeBall(hf[0] - lm.headHalf * 0.8, hf[1] + 0.08, hf[2], 0.13);
          addEyeBall(hf[0] + lm.headHalf * 0.8, hf[1] + 0.08, hf[2], 0.13);
          addEyeBall(hf[0], hf[1] + 0.26, hf[2] - 0.06, 0.12);
          if (spec.eyes > 3) addEyeBall(hf[0], hf[1] - 0.12, hf[2] + 0.02, 0.11);
        }
      }
      if (plan === 'humanoid' && spec.eyes !== 2) {
        if (spec.eyes === 1) addEyeBall(0, 1.78, 0.28, 0.17);
        else { addEyeBall(-0.14, 1.84, 0.26, 0.11); addEyeBall(0.14, 1.84, 0.26, 0.11); addEyeBall(0, 1.66, 0.28, 0.1); }
      }

      // extra heads
      if (spec.heads > 1) {
        var hy2 = [], hxi;
        if (spec.heads === 2) hy2 = [0.55]; else hy2 = [-0.55, 0.55];
        if (plan === 'quadruped' && info) {
          for (var hi = 0; hi < hy2.length; hi++) {
            hxi = hy2[hi];
            box(hxi, info.headY - 0.06, info.headZ - 0.14, 0.6, 0.58, 0.64, C.main);
            box(hxi, info.headY - 0.16, info.headZ + 0.3, 0.42, 0.34, 0.42, C.belly);
            ball(hxi - 0.14, info.headY + 0.06, info.headZ + 0.2, 0.12, 0.13, 0.1, '#181818');
            ball(hxi + 0.14, info.headY + 0.06, info.headZ + 0.2, 0.12, 0.13, 0.1, '#181818');
          }
        } else if (plan === 'serpent') {
          ball(-0.4, 0.52, 1.42, 0.52, 0.44, 0.62, C.main); ball(0.4, 0.52, 1.42, 0.52, 0.44, 0.62, C.main);
          ball(-0.5, 0.62, 1.66, 0.1, 0.11, 0.09, '#181818'); ball(0.5, 0.62, 1.66, 0.1, 0.11, 0.09, '#181818');
          box(-0.4, 0.42, 1.85, 0.06, 0.04, 0.3, '#e5342b'); box(0.4, 0.42, 1.85, 0.06, 0.04, 0.3, '#e5342b');
        } else if (plan === 'humanoid') {
          for (var hj = 0; hj < hy2.length; hj++) {
            hxi = hy2[hj] * 0.8;
            box(hxi, 1.76, -0.02, 0.42, 0.42, 0.42, C.main);
            ball(hxi - 0.1, 1.8, 0.2, 0.08, 0.1, 0.06, '#181818');
            ball(hxi + 0.1, 1.8, 0.2, 0.08, 0.1, 0.06, '#181818');
            box(hxi, 1.99, -0.02, 0.46, 0.12, 0.46, C.accent);
          }
        } else if (plan === 'bird') {
          ball(-0.44, 1.82, 0.48, 0.56, 0.54, 0.56, C.main); ball(0.44, 1.82, 0.48, 0.56, 0.54, 0.56, C.main);
          cone(-0.44, 1.8, 0.82, 0.24, 0.45, 0.24, C.accent, PI / 2, 0, 0);
          cone(0.44, 1.8, 0.82, 0.24, 0.45, 0.24, C.accent, PI / 2, 0, 0);
        } else if (plan === 'blob') {
          ball(0.62, 1.0, 0.05, 0.8, 0.72, 0.8, C.main);
          ball(0.5, 1.08, 0.42, 0.14, 0.15, 0.1, '#f5f7fa'); ball(0.74, 1.08, 0.42, 0.14, 0.15, 0.1, '#f5f7fa');
          ball(0.5, 1.08, 0.48, 0.07, 0.08, 0.05, '#181818'); ball(0.74, 1.08, 0.48, 0.07, 0.08, 0.05, '#181818');
        }
      }

      if (spec.horns > 0) addHorns(spec.horns);
      if (spec.antlers) addAntlers();
      if (spec.antennae && plan !== 'insect') addAntennae();
      if (spec.wings && plan !== 'blob') addWings(spec.wings);
      if (spec.crest && plan !== 'bird') addSpine('crest', C.accent);
      if (spec.spikes) addSpine('spike', '#e8e2d2');
      if (spec.ears && spec.ears !== 'none' && plan !== 'quadruped') addEars(spec.ears);
      if (spec.beard) {
        if (plan === 'humanoid') box(0, 1.5, 0.24, 0.34, 0.3, 0.12, C.accent);
        else if (info) cone(0, info.headY - 0.48, info.headZ + 0.3, 0.2, 0.5, 0.2, C.accent, 0.5, 0, 0);
        else if (plan === 'blob') box(0, 0.45, 0.6, 0.4, 0.3, 0.14, C.accent);
      }
      if (spec.mustache && plan === 'humanoid') box(0, 1.62, 0.28, 0.28, 0.08, 0.05, C.dark);
      if (spec.fangs) {
        if (info) {
          cone(-0.16, info.headY - 0.34, info.headZ + 0.55, 0.09, 0.26, 0.09, '#ffffff', PI, 0, 0);
          cone(0.16, info.headY - 0.34, info.headZ + 0.55, 0.09, 0.26, 0.09, '#ffffff', PI, 0, 0);
        } else if (plan === 'serpent') {
          cone(-0.1, 0.42, 2.02, 0.07, 0.22, 0.07, '#ffffff', PI, 0, 0);
          cone(0.1, 0.42, 2.02, 0.07, 0.22, 0.07, '#ffffff', PI, 0, 0);
        } else if (plan === 'humanoid') {
          cone(-0.07, 1.53, 0.28, 0.045, 0.13, 0.045, '#ffffff', PI, 0, 0);
          cone(0.07, 1.53, 0.28, 0.045, 0.13, 0.045, '#ffffff', PI, 0, 0);
        }
      }
      if (spec.tusks && info) {
        cone(-0.3, info.headY - 0.26, info.headZ + 0.5, 0.11, 0.45, 0.11, '#e8e2d2', -0.8, 0, 0.25);
        cone(0.3, info.headY - 0.26, info.headZ + 0.5, 0.11, 0.45, 0.11, '#e8e2d2', -0.8, 0, -0.25);
      }
      if (spec.trunk && info) {
        cyl(0, info.headY - 0.5, info.headZ + 0.55, 0.2, 0.9, 0.2, C.main, 0.55, 0, 0);
        ball(0, info.headY - 0.92, info.headZ + 0.82, 0.24, 0.22, 0.24, C.dark);
      }
      if (spec.beak && info) cone(0, info.headY - 0.02, info.headZ + 0.62, 0.4, 0.72, 0.4, C.accent, PI / 2, 0, 0);
      if (spec.tongue && info) {
        box(0, info.headY - 0.32, info.headZ + 0.66, 0.09, 0.04, 0.5, '#e5342b', 0.15, 0, 0);
        box(-0.08, info.headY - 0.36, info.headZ + 0.9, 0.05, 0.035, 0.22, '#e5342b', 0.15, 0.4, 0);
        box(0.08, info.headY - 0.36, info.headZ + 0.9, 0.05, 0.035, 0.22, '#e5342b', 0.15, -0.4, 0);
      }
      if (spec.whiskers && plan !== 'quadruped') {
        var hf2 = lm.headFront;
        for (var wi = -1; wi <= 1; wi += 2) {
          for (var wj = 0; wj < 3; wj++) {
            box(wi * 0.42, hf2[1] - 0.12 + (wj - 1) * 0.07, hf2[2] + 0.05, 0.5, 0.03, 0.03, '#e9e4d0', 0, wi * (0.5 - wj * 0.12), 0);
          }
        }
      }
      if (spec.shell) {
        if (info) ball(0, info.bodyY + info.bodyH / 2 + 0.08, -0.15, info.bodyW + 0.18, 0.6, info.bodyL * 0.82, C.accent);
        else if (plan === 'blob') ball(0, 1.15, -0.1, 1.2, 0.7, 1.2, C.accent);
      }
      if (spec.claws) {
        if (info) {
          for (var cs = -1; cs <= 1; cs += 2) for (var cj = 0; cj < 3; cj++) {
            cone(cs * (info.bodyW / 2 - 0.16) + (cj - 1) * 0.16, 0.1, info.bodyL / 2 - 0.02, 0.07, 0.24, 0.07, '#e8e2d2', PI / 2, 0, 0);
          }
        } else if (plan === 'humanoid') {
          for (var hs = -1; hs <= 1; hs += 2) for (var hj2 = 0; hj2 < 3; hj2++) {
            box(hs * 0.44 + (hj2 - 1) * 0.07, 0.56, 0.22, 0.035, 0.28, 0.035, '#d8dee6', 1.1, 0, 0);
          }
        }
      }
      if (plan === 'insect' && spec.stripes) {
        ball(0, 0.58, -0.42, 0.72, 0.66, 0.16, C.dark);
        ball(0, 0.6, -0.72, 0.68, 0.62, 0.15, C.dark);
      }
      if (plan === 'insect' && spec.legs && spec.legs > 6) {
        cyl(-0.44, 0.3, 0.05, 0.06, 0.7, 0.06, C.dark, 0, 0, 0.8);
        cyl(0.44, 0.3, 0.05, 0.06, 0.7, 0.06, C.dark, 0, 0, -0.8);
      }
      if (spec.tail === 'sting') {
        if (plan === 'insect') cone(0, 0.52, -1.15, 0.12, 0.4, 0.12, C.dark, -1.2, 0, 0);
        else if (plan === 'serpent') ball(0, 0.42, -1.98, 0.26, 0.26, 0.3, C.accent);
        else if (info) cone(0, info.bodyY - 0.3, -info.bodyL / 2 - 1.55, 0.16, 0.5, 0.16, C.accent, -2.1, 0, 0);
        else if (plan === 'humanoid') cone(0, 0.5, -0.62, 0.13, 0.42, 0.13, C.dark, -2.0, 0, 0);
      } else if (plan === 'humanoid' && spec.tail && spec.tail !== 'none') {
        if (spec.tail === 'long') cyl(0, 0.55, -0.3, 0.12, 0.95, 0.12, C.main, -0.65, 0, 0);
        else if (spec.tail === 'bushy') ball(0, 0.85, -0.42, 0.5, 0.55, 0.6, C.accent);
        else if (spec.tail === 'up') cyl(0, 1.0, -0.35, 0.12, 0.7, 0.12, C.main, -0.5, 0, 0);
      }

      // accessories
      var accs = spec.accessories || [];
      for (var ai = 0; ai < accs.length; ai++) {
        var acc = accs[ai], ht2 = lm.headTop;
        if (acc === 'crown') {
          cyl(ht2[0], ht2[1] + 0.1, ht2[2], 0.52, 0.2, 0.52, '#f2c230');
          cone(ht2[0] - 0.18, ht2[1] + 0.28, ht2[2], 0.12, 0.26, 0.12, '#f2c230');
          cone(ht2[0] + 0.18, ht2[1] + 0.28, ht2[2], 0.12, 0.26, 0.12, '#f2c230');
          cone(ht2[0], ht2[1] + 0.3, ht2[2], 0.12, 0.3, 0.12, '#f2c230');
        } else if (acc === 'hat') {
          cyl(ht2[0], ht2[1] + 0.06, ht2[2], 0.72, 0.07, 0.72, C.dark);
          cone(ht2[0], ht2[1] + 0.38, ht2[2], 0.5, 0.62, 0.5, C.dark, 0, 0, 0.1);
        } else if (acc === 'cape') {
          if (plan === 'humanoid') box(0, 1.05, -0.28, 0.78, 1.3, 0.06, C.accent, 0.1, 0, 0);
          else if (info) box(0, info.bodyY + info.bodyH / 2 + 0.05, 0.1, info.bodyW + 0.05, 0.14, 1.0, C.accent);
        } else if (acc === 'sword' && plan === 'humanoid') {
          box(0.52, 0.88, 0.16, 0.07, 0.55, 0.04, '#c9ced6', 0, 0, 0.45);
          box(0.63, 1.12, 0.18, 0.18, 0.06, 0.07, '#c9a227');
        } else if (acc === 'gem') {
          cone(lm.headFront[0], lm.headFront[1] + 0.34, lm.headFront[2] - 0.08, 0.17, 0.4, 0.17, C.accent, -0.5, 0, 0);
        } else if (acc === 'scarf') {
          if (plan === 'humanoid') box(0, 1.47, 0.05, 0.46, 0.16, 0.44, C.accent);
          else if (info) box(0, info.headY - 0.3, info.headZ - 0.3, 0.52, 0.3, 0.5, C.accent, 0.4, 0, 0);
        }
      }

      // glow sparkles
      if (spec.glow) {
        var ht3 = lm.headTop;
        for (var gi = 0; gi < 3; gi++) {
          ball(ht3[0] + (gi - 1) * 0.45, ht3[1] + 0.3 + Math.sin(t * 3 + gi * 2) * 0.07, ht3[2] + 0.15, 0.13, 0.13, 0.13, '#ffe9a8', 0, 0, 0, 0.75);
        }
      }

      // elemental dressing from the fused/described traits
      var els = (ent && ent.elements) || [];
      var bk = lm.back;
      var ei;
      if (els.indexOf('fire') >= 0) {
        cone(bk[0], bk[1] + 0.4, bk[2], 0.34, 0.9, 0.34, '#ff8c1a', -0.3, 0, 0);
        cone(bk[0], bk[1] + 0.48, bk[2], 0.17, 0.55, 0.17, '#ffb03a', -0.3, 0, 0);
        cone(bk[0] - 0.32, bk[1] + 0.24, bk[2] + 0.15, 0.25, 0.62, 0.25, '#ff8c1a', -0.2, 0, 0.25);
        cone(bk[0] + 0.32, bk[1] + 0.24, bk[2] + 0.15, 0.25, 0.62, 0.25, '#ff8c1a', -0.2, 0, -0.25);
      }
      if (els.indexOf('water') >= 0) {
        for (ei = 0; ei < 3; ei++) {
          ball(bk[0] + (ei - 1) * 0.35, bk[1] + 0.3 + Math.sin(t * 2 + ei * 1.7) * 0.06, bk[2] + 0.2, 0.2, 0.2, 0.2, '#bfe9ff', 0, 0, 0, 0.65);
        }
      }
      if (els.indexOf('earth') >= 0) {
        ball(bk[0] - 0.25, bk[1] + 0.08, bk[2], 0.42, 0.34, 0.42, '#8d97a1');
        ball(bk[0] + 0.28, bk[1] + 0.05, bk[2] - 0.2, 0.34, 0.28, 0.34, '#7d8595');
      }
    };


    // ---- generic objects (described things: vehicles, furniture, buildings,
    // tools, weapons, containers, instruments, props, food...) --------------
    R.objectSpec = function (spec, ent) {
      var C = spec.colors || { main: '#c9ced6', belly: '#e8edf2', dark: '#6b7a8a', accent: '#e8542e' };
      var arch = spec.arch, sub = spec.sub || '';
      var P = spec.parts || {};
      var GA = spec.material === 'glass' ? 0.55 : undefined;
      var STEEL = '#cfd8e3', GLASS = '#bfe4ff', TIRE = '#232329', HUB = '#b8c4d4';
      var WOODD = '#5d4630', GOLD = '#ffb03a', RED = '#c23b2e', WHITE = '#f5f7fa', LEAF = '#3fa362';

      function wheel(x, y, z, r) {
        cyl(x, y, z, r * 2, r * 0.55, r * 2, TIRE, 0, 0, PI / 2);
        ball(x + (x < 0 ? -r * 0.5 : r * 0.5), y, z, r * 0.75, r * 0.75, r * 0.75, HUB);
      }
      function legs(w, d, h, c) {
        box(-w / 2 + 0.16, h / 2, -d / 2 + 0.16, 0.16, h, 0.16, c);
        box(w / 2 - 0.16, h / 2, -d / 2 + 0.16, 0.16, h, 0.16, c);
        box(-w / 2 + 0.16, h / 2, d / 2 - 0.16, 0.16, h, 0.16, c);
        box(w / 2 - 0.16, h / 2, d / 2 - 0.16, 0.16, h, 0.16, c);
      }
      function flameCones(x, y, z, s) {
        var fl = 1 + Math.sin(t * 13 + x) * 0.16;
        cone(x, y, z, 0.5 * s * fl, 1.05 * s * fl, 0.5 * s * fl, '#ff8c1a', PI, 0, 0);
        cone(x, y - 0.12 * s, z, 0.3 * s * fl, 0.7 * s * fl, 0.3 * s * fl, '#ffd83d', PI, 0, 0);
      }

      if (arch === 'vehicle') {
        if (sub === 'bicycle' || sub === 'motorcycle' || sub === 'scooter' || sub === 'tricycle' || sub === 'unicycle') {
          var moto = sub === 'motorcycle';
          var wr = moto ? 0.48 : 0.42;
          if (sub !== 'unicycle') wheel(0, wr, 1.0, wr); else wheel(0, wr, 0, wr);
          if (sub !== 'unicycle') wheel(0, wr, -1.0, wr);
          if (sub === 'tricycle') { wheel(-0.55, wr, -1.0, wr * 0.8); wheel(0.55, wr, -1.0, wr * 0.8); }
          cyl(0, wr + 0.35, 0.45, 0.14, 1.15, 0.14, C.dark, 0.9, 0, 0);        // down tube
          cyl(0, wr + 0.3, -0.4, 0.14, 1.0, 0.14, C.dark, -0.55, 0, 0);       // seat tube
          if (moto) {
            ball(0, wr + 0.62, 0.28, 0.55, 0.45, 0.95, C.main);               // tank
            box(0, wr + 0.55, -0.62, 0.5, 0.18, 0.95, C.dark);                // seat
            cyl(0.3, wr + 0.25, -0.85, 0.12, 0.8, 0.12, STEEL, PI / 2, 0, 0); // exhaust
          } else if (sub === 'scooter') {
            box(0, wr + 0.18, 0.1, 0.55, 0.16, 1.3, C.main);                  // deck
            box(0, wr + 0.75, 0.82, 0.62, 1.05, 0.18, C.main, -0.35, 0, 0);   // shield
            box(0, wr + 0.6, -0.55, 0.55, 0.2, 0.7, C.dark);                  // seat
          } else {
            box(0, wr + 0.78, -0.62, 0.42, 0.14, 0.7, C.dark);                // saddle
          }
          cyl(0, wr + 0.85, (sub === 'unicycle' ? 0.25 : 0.95), 0.12, 0.7, 0.12, STEEL, 0.5, 0, 0);
          box(0, wr + 1.18, (sub === 'unicycle' ? 0.42 : 1.05), 0.85, 0.12, 0.14, C.dark);
          if (sub === 'wheelchair') { /* drawn below by falling through vehicle default */ }
        }
        if (sub === 'wheelchair') {
          box(0, 0.95, 0, 1.15, 0.16, 1.0, C.dark);
          box(0, 1.55, -0.48, 1.15, 1.25, 0.14, C.main, -0.12, 0, 0);
          box(-0.62, 1.25, 0, 0.14, 0.12, 0.9, C.main); box(0.62, 1.25, 0, 0.14, 0.12, 0.9, C.main);
          wheel(-0.72, 0.62, -0.1, 0.62); wheel(0.72, 0.62, -0.1, 0.62);
          wheel(-0.4, 0.3, 0.62, 0.3); wheel(0.4, 0.3, 0.62, 0.3);
          box(0, 0.35, 0.75, 0.9, 0.1, 0.4, STEEL);
        } else if (sub === 'tractor') {
          box(0, 1.05, 0.55, 1.3, 0.85, 1.7, C.main);
          box(0, 1.5, 1.45, 1.1, 0.55, 0.5, C.main);
          box(0, 1.95, -0.85, 1.55, 1.5, 1.5, C.belly); box(0, 2.15, -0.82, 1.6, 0.8, 1.55, GLASS);
          cyl(0.5, 2.2, 1.35, 0.16, 1.1, 0.16, C.dark);
          wheel(-0.85, 0.62, -0.95, 0.62); wheel(0.85, 0.62, -0.95, 0.62);
          wheel(-0.7, 0.38, 1.35, 0.38); wheel(0.7, 0.38, 1.35, 0.38);
        } else if (sub === 'trailer') {
          box(0, 1.35, -0.3, 1.9, 1.7, 2.8, C.belly);
          box(0, 1.0, 1.45, 0.3, 0.3, 0.9, C.dark);
          wheel(-0.95, 0.5, -0.9, 0.5); wheel(0.95, 0.5, -0.9, 0.5);
        } else if (sub === 'bus') {
          box(0, 1.25, 0, 1.9, 1.7, 4.6, C.main);
          box(-0.97, 1.5, 0, 0.08, 0.62, 3.9, GLASS); box(0.97, 1.5, 0, 0.08, 0.62, 3.9, GLASS);
          box(0, 1.45, 2.32, 1.55, 0.75, 0.1, GLASS);
          box(0, 2.18, 0, 1.95, 0.18, 4.65, C.dark);
          wheel(-0.95, 0.45, 1.55, 0.45); wheel(0.95, 0.45, 1.55, 0.45);
          wheel(-0.95, 0.45, -1.55, 0.45); wheel(0.95, 0.45, -1.55, 0.45);
          ball(-0.6, 0.95, 2.33, 0.3, 0.26, 0.16, '#ffe08a'); ball(0.6, 0.95, 2.33, 0.3, 0.26, 0.16, '#ffe08a');
        } else if (sub === 'truck') {
          box(0, 1.45, -0.95, 1.95, 1.9, 2.6, C.belly);
          box(0, 1.05, 1.45, 1.8, 1.15, 1.35, C.main);
          box(0, 1.35, 2.14, 1.5, 0.55, 0.1, GLASS);
          wheel(-0.95, 0.48, 1.45, 0.48); wheel(0.95, 0.48, 1.45, 0.48);
          wheel(-0.95, 0.48, -1.5, 0.48); wheel(0.95, 0.48, -1.5, 0.48);
          ball(-0.6, 0.85, 2.14, 0.28, 0.24, 0.14, '#ffe08a'); ball(0.6, 0.85, 2.14, 0.28, 0.24, 0.14, '#ffe08a');
        } else if (sub === 'bicycle' || sub === 'motorcycle' || sub === 'scooter' || sub === 'tricycle' || sub === 'unicycle' || sub === 'wheelchair') {
          // drawn above
        } else {
          var len = sub === 'van' ? 3.9 : 3.2;
          box(0, 0.95, 0, 1.85, 0.85, len, C.main, 0, 0, 0, GA);
          box(0, 1.58, -0.15, 1.55, 0.68, len * 0.48, GLASS);
          box(0, 1.98, -0.15, 1.65, 0.14, len * 0.52, C.main, 0, 0, 0, GA);
          if (sub === 'ambulance') {
            box(-0.94, 1.1, -0.4, 0.06, 0.8, 0.26, '#e5342b'); box(-0.94, 1.1, -0.4, 0.06, 0.26, 0.8, '#e5342b');
          }
          if (sub === 'taxi') box(0, 2.2, -0.15, 0.8, 0.3, 0.45, '#ffd83d');
          wheel(-0.9, 0.42, len / 2 - 0.7, 0.42); wheel(0.9, 0.42, len / 2 - 0.7, 0.42);
          wheel(-0.9, 0.42, -(len / 2 - 0.7), 0.42); wheel(0.9, 0.42, -(len / 2 - 0.7), 0.42);
          ball(-0.58, 0.95, len / 2 + 0.02, 0.28, 0.24, 0.16, '#ffe08a'); ball(0.58, 0.95, len / 2 + 0.02, 0.28, 0.24, 0.16, '#ffe08a');
          box(0, 0.62, len / 2 + 0.06, 1.9, 0.3, 0.18, '#8d97a1'); box(0, 0.62, -len / 2 - 0.06, 1.9, 0.3, 0.18, '#8d97a1');
        }
      } else if (arch === 'train') {
        if (sub === 'tram') {
          box(0, 1.5, 0, 2.0, 1.9, 4.4, C.main);
          box(-1.02, 1.75, 0, 0.08, 0.8, 3.9, GLASS); box(1.02, 1.75, 0, 0.08, 0.8, 3.9, GLASS);
          box(0, 1.65, 2.22, 1.6, 0.9, 0.1, GLASS);
          box(0, 2.75, 0.4, 0.14, 1.1, 0.14, C.dark, 0.5, 0, 0); box(0, 2.75, -0.3, 0.14, 1.1, 0.14, C.dark, -0.5, 0, 0);
          wheel(-0.95, 0.45, 1.5, 0.45); wheel(0.95, 0.45, 1.5, 0.45);
          wheel(-0.95, 0.45, -1.5, 0.45); wheel(0.95, 0.45, -1.5, 0.45);
        } else {
          cyl(0, 1.55, 1.0, 1.05, 2.6, 1.05, C.main, PI / 2, 0, 0);
          cone(0, 1.55, 2.5, 0.95, 1.0, 0.95, C.dark, PI / 2, 0, 0);
          box(0, 1.8, -1.55, 1.95, 2.0, 1.5, C.accent);
          box(0, 2.9, -1.55, 2.15, 0.22, 1.7, '#2b2320');
          box(-1.0, 2.15, -1.55, 0.08, 0.6, 0.8, '#ffe08a'); box(1.0, 2.15, -1.55, 0.08, 0.6, 0.8, '#ffe08a');
          cyl(0, 2.65, 1.85, 0.42, 0.95, 0.42, '#2b2320');
          cone(0, 3.25, 1.85, 0.62, 0.5, 0.62, '#2b2320');
          ball(0, 2.25, 1.0, 0.45, 0.45, 0.45, GOLD);
          wedge(0, 0.55, 2.55, 1.8, 1.0, 0.9, WOODD, 0.15, 0, 0);
          ball(0, 1.55, 2.85, 0.32, 0.32, 0.2, '#ffe08a');
          var tw = [[1.3, 0.62], [0.1, 0.62], [-1.35, 0.5]], wi2;
          for (wi2 = 0; wi2 < 3; wi2++) { wheel(-1.0, tw[wi2][1], tw[wi2][0], tw[wi2][1]); wheel(1.0, tw[wi2][1], tw[wi2][0], tw[wi2][1]); }
        }
      } else if (arch === 'aircraft') {
        if (sub === 'helicopter') {
          ball(0, 1.35, 0, 1.9, 1.6, 2.8, C.main);
          ball(0, 1.5, 1.15, 1.45, 1.2, 1.25, GLASS);
          cyl(0, 1.6, -2.45, 0.5, 2.7, 0.5, C.accent, PI / 2, 0, 0);
          box(0, 2.15, -3.7, 0.12, 1.1, 0.7, C.accent);
          box(0, 1.7, -3.82, 0.1, 1.5, 0.08, '#3a3330', 0, 0, t * 30);
          cyl(0, 2.5, -0.1, 0.24, 0.75, 0.24, '#3a3330');
          box(0, 2.92, -0.1, 5.8, 0.09, 0.5, '#3a3330', 0, t * 22, 0);
          box(0, 2.92, -0.1, 5.8, 0.09, 0.5, '#3a3330', 0, t * 22 + PI / 2, 0);
          cyl(-0.85, 0.28, 0.3, 0.14, 2.6, 0.14, '#3a3330', PI / 2, 0, 0);
          cyl(0.85, 0.28, 0.3, 0.14, 2.6, 0.14, '#3a3330', PI / 2, 0, 0);
          cyl(-0.7, 0.62, 0.9, 0.1, 0.7, 0.1, '#3a3330', 0, 0, 0.4); cyl(0.7, 0.62, 0.9, 0.1, 0.7, 0.1, '#3a3330', 0, 0, -0.4);
          cyl(-0.7, 0.62, -0.5, 0.1, 0.7, 0.1, '#3a3330', 0, 0, 0.4); cyl(0.7, 0.62, -0.5, 0.1, 0.7, 0.1, '#3a3330', 0, 0, -0.4);
        } else if (sub === 'rocket') {
          cyl(0, 1.9, 0, 1.1, 3.4, 1.1, C.main);
          cone(0, 4.15, 0, 1.05, 1.25, 1.05, C.accent);
          ball(0, 2.65, 0.52, 0.46, 0.46, 0.28, GLASS);
          cyl(0, 1.15, 0, 1.14, 0.35, 1.14, C.accent);
          for (var ri = 0; ri < 3; ri++) {
            var ra = (ri / 3) * PI * 2 + 0.5;
            box(Math.cos(ra) * 0.72, 0.72, Math.sin(ra) * 0.72, 0.14, 1.35, 0.85, C.accent, 0, -ra, 0);
          }
          flameCones(0, 0.85, 0, 1.15);
        } else if (sub === 'balloon') {
          ball(0, 3.1, 0, 2.7, 3.1, 2.7, C.accent);
          ball(0, 3.1, 0, 2.75, 1.1, 2.75, C.main);
          cyl(-0.9, 1.9, 0.9, 0.08, 1.1, 0.08, '#3a3330', 0.35, 0, 0.35); cyl(0.9, 1.9, 0.9, 0.08, 1.1, 0.08, '#3a3330', 0.35, 0, -0.35);
          cyl(-0.9, 1.9, -0.9, 0.08, 1.1, 0.08, '#3a3330', -0.35, 0, 0.35); cyl(0.9, 1.9, -0.9, 0.08, 1.1, 0.08, '#3a3330', -0.35, 0, -0.35);
          box(0, 1.15, 0, 1.3, 0.85, 1.3, WOODD);
          cyl(0, 1.75, 0, 0.3, 0.35, 0.3, C.dark);
          flameCones(0, 1.7, 0, 0.55);
        } else if (sub === 'blimp') {
          ball(0, 2.2, 0, 1.9, 1.8, 4.8, C.main);
          box(0, 1.25, 0.5, 1.2, 0.75, 2.2, C.accent);
          box(0, 2.2, -2.35, 2.4, 0.12, 0.9, C.accent);
          box(0, 2.65, -2.35, 0.12, 1.3, 0.9, C.accent);
        } else if (sub === 'drone') {
          box(0, 1.1, 0, 1.1, 0.4, 1.1, C.dark);
          ball(0, 0.85, 0.3, 0.4, 0.35, 0.4, C.accent);
          for (var di = 0; di < 4; di++) {
            var dx = (di % 2 ? 0.85 : -0.85), dz = (di < 2 ? 0.85 : -0.85);
            box(dx * 0.55, 1.28, dz * 0.55, 0.8, 0.1, 0.16, C.dark, 0, (di % 2 ? 0.7 : -0.7), 0);
            box(dx, 1.42, dz, 1.0, 0.06, 0.18, '#3a3330', 0, t * 40 + di, 0);
            box(dx, 1.42, dz, 0.18, 0.06, 1.0, '#3a3330', 0, t * 40 + di, 0);
          }
        } else if (sub === 'ufo') {
          cyl(0, 1.35, 0, 2.9, 0.75, 2.9, C.main);
          ball(0, 1.95, 0, 1.5, 1.05, 1.5, GLASS);
          cone(0, 0.75, 0, 1.5, 0.8, 1.5, C.dark, PI, 0, 0);
          for (var ui = 0; ui < 6; ui++) {
            var ua = (ui / 6) * PI * 2;
            ball(Math.cos(ua) * 1.42, 1.3, Math.sin(ua) * 1.42, 0.26, 0.26, 0.26, ui % 2 ? '#ffd83d' : '#7fd4ff', 0, 0, 0, 0.65 + 0.35 * Math.sin(t * 6 + ui * 1.7));
          }
        } else { // plane / jet / glider
          cyl(0, 1.3, 0, 1.1, 4.2, 1.1, C.main, PI / 2, 0, 0);
          cone(0, 1.3, 2.5, 0.95, 1.15, 0.95, C.accent, PI / 2, 0, 0);
          ball(0, 1.95, 0.95, 0.85, 0.6, 1.15, GLASS);
          box(0, 1.12, 0.15, 4.8, 0.14, 1.15, C.accent, 0, 0, 0.03);
          box(0, 1.6, -2.1, 2.1, 0.12, 0.75, C.accent);
          box(0, 2.05, -2.1, 0.12, 1.15, 0.85, C.accent);
          box(-0.58, 1.5, 0.6, 0.06, 0.3, 1.6, GLASS); box(0.58, 1.5, 0.6, 0.06, 0.3, 1.6, GLASS);
          if (sub === 'jet') {
            box(-0.75, 1.15, 1.2, 0.5, 0.5, 1.1, C.dark); box(0.75, 1.15, 1.2, 0.5, 0.5, 1.1, C.dark);
            cone(0, 1.3, -2.35, 0.55, 0.7, 0.55, '#2b2320', -PI / 2, 0, 0);
          } else {
            var pa2 = t * 32;
            box(0, 1.3, 3.12, 0.2, 2.3, 0.08, '#3a3330', 0, 0, pa2);
            box(0, 1.3, 3.12, 2.3, 0.2, 0.08, '#3a3330', 0, 0, pa2);
            ball(0, 1.3, 3.12, 0.3, 0.3, 0.3, '#8d97a1');
          }
        }
      } else if (arch === 'boat') {
        if (sub === 'submarine') {
          cyl(0, 1.45, 0, 1.5, 4.4, 1.5, C.main, PI / 2, 0, 0);
          ball(0, 1.45, 2.25, 1.35, 1.35, 0.9, C.main);
          box(0, 2.45, 0.7, 1.0, 0.9, 1.6, C.dark);
          cyl(0, 3.25, 0.95, 0.18, 0.85, 0.18, C.dark);
          box(0, 1.45, -2.5, 2.3, 0.14, 0.8, C.accent);
          box(0, 1.9, -2.4, 0.14, 1.2, 0.7, C.accent);
          box(0, 1.45, -2.75, 0.16, 1.5, 0.1, '#3a3330', 0, 0, t * 18);
          box(0, 1.45, -2.75, 1.5, 0.16, 0.1, '#3a3330', 0, 0, t * 18);
        } else if (sub === 'raft') {
          for (var li3 = -2; li3 <= 2; li3++) cyl(li3 * 0.42, 0.5, 0, 0.4, 3.0, 0.4, li3 % 2 ? '#a8763e' : '#8a5f38', PI / 2, 0, 0);
          box(0, 0.95, -0.6, 1.1, 0.7, 1.1, C.belly);
          cyl(0.9, 1.3, 0.8, 0.12, 1.6, 0.12, WOODD, 0, 0, 0.4);
        } else if (sub === 'canoe') {
          box(0, 0.55, 0, 1.05, 0.7, 3.0, C.main);
          wedge(0, 0.55, 1.85, 1.05, 0.7, 0.9, C.main, PI, 0, 0);
          wedge(0, 0.55, -1.85, 1.05, 0.7, 0.9, C.main, 0, PI, 0);
          box(0, 0.95, 0.5, 0.85, 0.14, 0.5, WOODD); box(0, 0.95, -0.6, 0.85, 0.14, 0.5, WOODD);
        } else {
          box(0, 0.55, 0, 1.8, 0.8, 3.2, C.main, 0, 0, 0, GA);
          wedge(0, 0.55, 1.95, 1.8, 0.8, 1.1, C.dark, PI, 0, 0);
          box(0, 0.98, 0, 2.0, 0.25, 3.4, C.belly);
          if (sub === 'ship' || sub === 'sailboat' || P.sail) {
            cyl(0, 2.0, 0.2, 0.16, 2.4, 0.16, WOODD);
            box(0.08, 2.25, 0.2, 0.08, 1.7, 1.5, WHITE, 0, 0, 0.06);
            if (sub === 'ship') box(-0.08, 1.95, 0.2, 0.08, 1.15, 1.15, '#f0e3c8', 0, 0, -0.06);
          }
          if (sub === 'ship') {
            box(0, 1.55, -1.0, 1.5, 0.95, 1.3, C.belly);
            box(0, 1.95, -0.38, 1.3, 0.5, 0.1, GLASS);
            cyl(0, 2.3, -1.6, 0.16, 1.2, 0.16, C.dark);
          }
        }
      } else if (arch === 'furniture') {
        if (sub === 'chair' || sub === 'armchair' || sub === 'throne') {
          var tall = sub !== 'chair';
          box(0, 0.85, 0, 1.15, 0.16, 1.05, C.main);
          box(0, tall ? 1.85 : 1.45, -0.5, 1.15, tall ? 2.0 : 1.25, 0.16, C.main, -0.12, 0, 0);
          legs(1.0, 0.9, 0.85, C.dark);
          if (tall) {
            box(-0.62, 1.2, 0, 0.18, 0.5, 0.95, C.main); box(0.62, 1.2, 0, 0.18, 0.5, 0.95, C.main);
            box(0, 0.98, 0.05, 0.95, 0.14, 0.85, C.accent);
          }
          if (sub === 'throne') {
            cone(-0.45, 3.05, -0.55, 0.3, 0.65, 0.3, GOLD); cone(0, 3.25, -0.55, 0.34, 0.8, 0.34, GOLD); cone(0.45, 3.05, -0.55, 0.3, 0.65, 0.3, GOLD);
            ball(0, 2.75, -0.45, 0.3, 0.3, 0.3, '#e5342b');
          }
        } else if (sub === 'stool') {
          cyl(0, 0.78, 0, 1.15, 0.18, 1.15, C.main);
          legs(0.85, 0.85, 0.78, C.dark);
        } else if (sub === 'bench') {
          box(0, 0.8, 0, 2.1, 0.16, 0.7, C.main);
          box(-0.85, 0.4, 0, 0.18, 0.8, 0.6, C.dark); box(0.85, 0.4, 0, 0.18, 0.8, 0.6, C.dark);
        } else if (sub === 'table') {
          box(0, 1.05, 0, 2.3, 0.18, 1.45, C.main);
          legs(2.0, 1.2, 1.05, C.dark);
          if (P.drawer) { box(0, 0.82, 0.6, 1.2, 0.3, 0.12, C.belly); ball(0, 0.82, 0.7, 0.14, 0.14, 0.14, GOLD); }
        } else if (sub === 'desk') {
          box(0, 1.08, 0, 2.3, 0.16, 1.3, C.main);
          box(-0.95, 0.55, 0, 0.35, 1.1, 1.15, C.dark);
          box(0.95, 0.55, 0, 0.65, 1.1, 1.15, C.dark);
          box(0.95, 0.85, 0.6, 0.55, 0.06, 0.08, GOLD); box(0.95, 0.5, 0.6, 0.55, 0.06, 0.08, GOLD);
          box(0, 0.35, -0.45, 1.3, 0.7, 0.1, C.dark);
        } else if (sub === 'bed') {
          box(0, 0.45, 0, 2.2, 0.5, 3.3, C.dark);
          box(0, 1.15, -1.62, 2.2, 1.6, 0.18, C.main);
          box(0, 0.78, 0, 2.0, 0.35, 3.1, WHITE);
          box(0, 1.0, 0.55, 2.05, 0.18, 1.9, C.accent);
          ball(-0.5, 1.02, -1.25, 0.75, 0.35, 0.55, WHITE); ball(0.5, 1.02, -1.25, 0.75, 0.35, 0.55, WHITE);
        } else if (sub === 'crib') {
          box(0, 0.45, 0, 2.0, 0.5, 1.25, C.main);
          box(0, 0.78, 0, 1.85, 0.22, 1.1, WHITE);
          for (var bi = 0; bi < 8; bi++) {
            var bx = -0.9 + bi * (1.8 / 7);
            cyl(bx, 1.15, 0.58, 0.09, 0.75, 0.09, C.belly); cyl(bx, 1.15, -0.58, 0.09, 0.75, 0.09, C.belly);
          }
          box(0, 1.55, 0.58, 1.95, 0.12, 0.12, C.main); box(0, 1.55, -0.58, 1.95, 0.12, 0.12, C.main);
        } else if (sub === 'sofa') {
          box(0, 0.68, 0, 2.7, 0.85, 1.25, C.main);
          box(0, 1.35, -0.52, 2.7, 1.25, 0.28, C.main, -0.1, 0, 0);
          box(-1.22, 1.05, 0, 0.34, 0.75, 1.25, C.main); box(1.22, 1.05, 0, 0.34, 0.75, 1.25, C.main);
          box(-0.58, 0.95, 0.18, 1.05, 0.28, 0.85, C.belly); box(0.58, 0.95, 0.18, 1.05, 0.28, 0.85, C.belly);
          box(-0.58, 1.45, -0.3, 1.05, 0.7, 0.22, C.belly, -0.15, 0, 0); box(0.58, 1.45, -0.3, 1.05, 0.7, 0.22, C.belly, -0.15, 0, 0);
          legs(2.3, 0.95, 0.3, C.dark);
        } else if (sub === 'shelf') {
          box(-1.05, 1.2, 0, 0.14, 2.4, 0.9, C.main); box(1.05, 1.2, 0, 0.14, 2.4, 0.9, C.main);
          box(0, 1.2, -0.42, 2.1, 2.4, 0.1, C.dark);
          var bookCols = ['#c1272d', '#2456c8', '#3fa362', '#f2c230', '#7a3fd4', '#e87a2a'];
          for (var sh = 0; sh < 4; sh++) {
            var sy2 = 0.28 + sh * 0.62;
            box(0, sy2, 0, 2.2, 0.12, 0.92, C.main);
            for (var bk = 0; bk < 5; bk++) {
              box(-0.85 + bk * 0.42, sy2 + 0.3, 0.05, 0.3, 0.48, 0.62, bookCols[(bk + sh * 2) % 6]);
            }
          }
          box(0, 2.46, 0, 2.3, 0.14, 0.98, C.main);
        } else if (sub === 'wardrobe') {
          box(0, 1.35, 0, 2.0, 2.5, 1.0, C.main);
          box(0, 2.68, 0, 2.2, 0.18, 1.15, C.dark);
          box(-0.5, 1.35, 0.52, 0.92, 2.25, 0.08, C.belly); box(0.5, 1.35, 0.52, 0.92, 2.25, 0.08, C.belly);
          ball(-0.12, 1.3, 0.6, 0.13, 0.13, 0.13, GOLD); ball(0.12, 1.3, 0.6, 0.13, 0.13, 0.13, GOLD);
          legs(1.8, 0.85, 0.22, C.dark);
        } else if (sub === 'hammock') {
          cyl(-1.8, 0.85, 0, 0.16, 1.7, 0.16, WOODD, 0, 0, 0.3); cyl(1.8, 0.85, 0, 0.16, 1.7, 0.16, WOODD, 0, 0, -0.3);
          box(0, 1.12 + Math.sin(t * 1.6) * 0.05, 0, 3.1, 0.13, 1.1, C.accent, 0, 0, Math.sin(t * 1.6) * 0.04);
          ball(0, 1.3, 0, 0.7, 0.3, 0.5, C.belly);
        } else {
          box(0, 0.85, 0, 1.4, 0.18, 1.1, C.main);
          box(0, 1.4, -0.5, 1.4, 1.1, 0.15, C.main, -0.12, 0, 0);
          legs(1.2, 0.9, 0.85, C.dark);
        }
      } else if (arch === 'building') {
        if (sub === 'castle') {
          var wallC = spec.material === 'stone' || !spec.colors ? '#9aa3ad' : C.main;
          box(0, 1.5, 0, 3.8, 3.0, 3.2, wallC);
          cyl(-1.75, 2.1, -1.35, 1.15, 4.2, 1.15, '#8d97a1'); cyl(1.75, 2.1, -1.35, 1.15, 4.2, 1.15, '#8d97a1');
          cone(-1.75, 4.7, -1.35, 1.55, 1.3, 1.55, '#5b7fd4'); cone(1.75, 4.7, -1.35, 1.55, 1.3, 1.55, '#5b7fd4');
          for (var ci2 = 0; ci2 < 6; ci2++) box(-1.6 + ci2 * 0.64, 3.25, 1.6, 0.45, 0.55, 0.3, '#8d97a1');
          box(0, 1.1, 1.62, 1.25, 2.2, 0.14, WOODD);
          box(-0.95, 2.3, 1.62, 0.55, 0.85, 0.12, '#ffd83d'); box(0.95, 2.3, 1.62, 0.55, 0.85, 0.12, '#ffd83d');
        } else if (sub === 'tower' || sub === 'silo') {
          cyl(0, 1.9, 0, 1.9, 3.8, 1.9, C.main, 0, 0, 0, GA);
          if (sub === 'silo') { ball(0, 3.85, 0, 1.85, 1.1, 1.85, C.belly); }
          else { cone(0, 4.45, 0, 2.35, 1.4, 2.35, C.accent); }
          for (var ti3 = 0; ti3 < 6; ti3++) {
            var ta3 = (ti3 / 6) * PI * 2;
            box(Math.cos(ta3) * 0.85, 3.95, Math.sin(ta3) * 0.85, 0.5, 0.5, 0.5, C.dark);
          }
          box(0, 1.0, 0.97, 0.65, 1.5, 0.12, WOODD);
          box(0, 2.9, 0.97, 0.55, 0.75, 0.12, '#ffd83d');
        } else if (sub === 'tent') {
          box(0, 0.95, 0, 2.3, 2.3, 3.4, C.main, PI / 4, 0, 0);
          box(0, 0.72, 1.73, 0.95, 0.95, 0.1, C.dark, PI / 4, 0, 0);
          cyl(0, 1.7, 1.75, 0.09, 1.6, 0.09, WOODD);
          cone(0, 2.55, 1.75, 0.3, 0.4, 0.3, C.accent);
        } else if (sub === 'hut') {
          box(0, 0.85, 0, 2.4, 1.7, 2.2, C.belly);
          cone(0, 2.6, 0, 3.3, 1.9, 3.1, '#a8763e');
          box(0, 0.85, 1.12, 0.85, 1.6, 0.12, WOODD);
          box(-0.75, 1.15, 1.12, 0.5, 0.6, 0.12, '#ffd83d');
        } else if (sub === 'church') {
          box(0, 1.3, -0.5, 2.6, 2.6, 4.4, C.main);
          box(0, 3.05, -0.5, 3.1, 1.9, 2.1, C.accent, PI / 4, 0, 0);
          box(0, 1.9, 2.0, 1.25, 3.8, 1.25, C.main);
          cone(0, 4.6, 2.0, 1.7, 1.9, 1.7, C.accent);
          box(0, 5.8, 2.0, 0.14, 0.85, 0.14, GOLD); box(0, 5.95, 2.0, 0.55, 0.14, 0.14, GOLD);
          box(0, 1.0, 2.65, 0.95, 1.9, 0.12, WOODD);
          for (var wi3 = 0; wi3 < 3; wi3++) {
            box(-1.32, 1.7, -1.9 + wi3 * 1.4, 0.1, 1.3, 0.55, '#ffe08a');
            box(1.32, 1.7, -1.9 + wi3 * 1.4, 0.1, 1.3, 0.55, '#ffe08a');
          }
        } else if (sub === 'mosque') {
          box(0, 1.25, 0, 3.2, 2.5, 3.2, C.main);
          ball(0, 2.85, 0, 2.7, 2.2, 2.7, C.accent);
          cone(0, 4.35, 0, 0.3, 0.9, 0.3, GOLD);
          cyl(-2.0, 2.6, -1.2, 0.55, 5.2, 0.55, C.main);
          cone(-2.0, 5.6, -1.2, 0.95, 1.3, 0.95, C.accent);
          cyl(-2.0, 4.1, -1.2, 0.95, 0.22, 0.95, C.belly);
          box(0, 0.95, 1.62, 1.1, 1.9, 0.12, WOODD);
          box(0, 1.9, 1.62, 0.6, 1.1, 0.12, '#ffe08a');
        } else if (sub === 'temple' || sub === 'pagoda') {
          if (sub === 'pagoda') {
            var py = 0.75, pw = 3.4;
            for (var pi2 = 0; pi2 < 3; pi2++) {
              box(0, py, 0, pw, 1.5, pw * 0.9, C.main);
              cone(0, py + 1.35, 0, pw * 1.35, 1.0, pw * 1.22, C.accent);
              py += 2.0; pw *= 0.68;
            }
            box(0, 0.8, 1.62, 1.0, 1.6, 0.12, WOODD);
          } else {
            box(0, 0.35, 0.6, 3.8, 0.7, 3.4, C.belly);
            for (var co = 0; co < 4; co++) cyl(-1.5 + co * 1.0, 1.9, 1.55, 0.42, 2.4, 0.42, C.main);
            box(0, 3.25, 0.4, 3.9, 0.35, 3.3, C.main);
            box(0, 3.85, 0.4, 3.4, 1.1, 1.6, C.accent, PI / 4, 0, 0);
            box(0, 1.7, -0.4, 2.8, 2.4, 2.2, C.belly);
            box(0, 1.65, 0.75, 1.1, 1.9, 0.12, WOODD);
          }
        } else if (sub === 'barn') {
          box(0, 1.25, 0, 3.4, 2.5, 2.8, '#b0552f');
          box(0, 2.95, 0, 4.0, 1.7, 2.2, '#8a3b26', PI / 4, 0, 0);
          box(0, 3.6, 0, 2.6, 1.1, 1.8, '#8a3b26', PI / 4, 0, 0);
          box(0, 1.35, 1.42, 2.0, 2.4, 0.14, '#7a3b22');
          box(0, 1.35, 1.52, 2.5, 0.22, 0.1, WHITE, 0, 0, 0.62); box(0, 1.35, 1.52, 2.5, 0.22, 0.1, WHITE, 0, 0, -0.62);
        } else if (sub === 'bridge') {
          box(0, 1.35, 0, 1.9, 0.4, 5.4, C.main);
          box(-0.85, 1.95, 0, 0.16, 0.5, 5.4, C.belly); box(0.85, 1.95, 0, 0.16, 0.5, 5.4, C.belly);
          box(-0.6, 0.65, -2.2, 1.5, 1.3, 0.8, C.dark); box(-0.6, 0.65, 2.2, 1.5, 1.3, 0.8, C.dark);
          box(0, 0.7, 0, 1.7, 1.4, 0.9, C.dark);
          for (var bi4 = -2; bi4 <= 2; bi4++) { box(-0.85, 1.75, bi4 * 1.2, 0.2, 0.9, 0.2, C.dark); box(0.85, 1.75, bi4 * 1.2, 0.2, 0.9, 0.2, C.dark); }
        } else if (sub === 'dam') {
          box(0, 1.15, 0, 5.6, 2.3, 1.1, '#9aa3ad');
          box(0, 2.45, 0, 5.8, 0.3, 1.5, '#8d97a1');
          box(-1.8, 0.8, -0.85, 0.8, 1.6, 0.8, '#8d97a1'); box(0, 0.8, -0.85, 0.8, 1.6, 0.8, '#8d97a1'); box(1.8, 0.8, -0.85, 0.8, 1.6, 0.8, '#8d97a1');
          box(0, 2.05, 0.6, 5.6, 0.5, 0.12, '#7fd4ff');
        } else if (sub === 'lighthouse') {
          cyl(0, 1.1, 0, 2.0, 2.2, 2.0, WHITE);
          cyl(0, 2.75, 0, 1.7, 1.1, 1.7, RED);
          cyl(0, 3.95, 0, 1.45, 1.3, 1.45, WHITE);
          cyl(0, 4.85, 0, 1.5, 0.75, 1.5, GLASS);
          cone(0, 5.55, 0, 1.7, 0.9, 1.7, '#2b2320');
          ball(0, 4.85, 0, 0.5, 0.5, 0.5, '#ffe9a8', 0, 0, 0, 0.85);
          box(0, 0.8, 1.0, 0.65, 1.5, 0.12, WOODD);
        } else if (sub === 'treehouse') {
          cyl(0, 1.6, 0, 1.1, 3.2, 1.1, WOODD);
          ball(-0.9, 3.6, 0.3, 1.9, 1.5, 1.9, LEAF); ball(0.9, 3.8, -0.3, 1.7, 1.4, 1.7, LEAF); ball(0, 4.3, 0.5, 1.6, 1.3, 1.6, '#46ad6d');
          box(0, 1.7, 0.9, 2.3, 0.2, 1.6, '#a8763e');
          box(0, 2.4, 1.15, 1.7, 1.4, 1.4, C.main);
          cone(0, 3.55, 1.15, 2.2, 1.1, 1.9, C.accent);
          box(0, 2.3, 1.88, 0.7, 1.2, 0.1, WOODD);
          box(-0.3, 0.85, 1.75, 0.12, 1.7, 0.12, WOODD, 0.2, 0, 0); box(0.3, 0.85, 1.75, 0.12, 1.7, 0.12, WOODD, 0.2, 0, 0);
          for (var ri2 = 0; ri2 < 4; ri2++) box(0, 0.4 + ri2 * 0.42, 1.72 + ri2 * 0.09, 0.6, 0.09, 0.09, WOODD);
        } else if (sub === 'windmill') {
          cyl(0, 1.7, 0, 2.2, 3.4, 2.2, C.main);
          cone(0, 3.9, 0, 2.7, 1.3, 2.7, C.accent);
          var wa = t * 1.4;
          for (var wi4 = 0; wi4 < 4; wi4++) {
            var bang = wa + wi4 * PI / 2;
            box(Math.cos(bang) * 1.05, 2.9 + Math.sin(bang) * 1.05, 1.25, 0.5, 1.9, 0.08, C.belly, 0, 0, bang - PI / 2);
          }
          cyl(0, 2.9, 1.15, 0.4, 0.5, 0.4, C.dark, PI / 2, 0, 0);
          box(0, 0.85, 1.1, 0.8, 1.6, 0.12, WOODD);
        } else { // house & generic buildings
          var bh = sub === 'building' ? 3.4 : 2.0;
          box(0, bh / 2, 0, 3.2, bh, 2.8, C.main, 0, 0, 0, GA);
          if (sub === 'building') {
            box(0, bh + 0.12, 0, 3.5, 0.24, 3.1, C.dark);
            for (var f1 = 0; f1 < 3; f1++) for (var f2 = 0; f2 < 4; f2++)
              box(-1.05 + f1 * 1.05, 0.75 + f2 * (bh - 1.1) / 3, 1.45, 0.62, 0.62, 0.1, '#ffe08a');
            box(0, 0.75, 1.45, 0.95, 1.5, 0.12, WOODD);
            box(0, 1.85, 1.48, 1.6, 0.4, 0.1, C.accent);
          } else {
            box(0, bh + 0.62, 0, 3.7, 1.7, 1.7, C.accent, PI / 4, 0, 0);
            if (P.chimney || sub === 'house' || sub === 'cottage') box(1.0, bh / 2 + 1.15, -0.9, 0.55, 1.9, 0.55, '#8d97a1');
            box(0, 0.95, 1.42, 1.0, 1.9, 0.12, WOODD);
            ball(0.32, 0.95, 1.52, 0.14, 0.14, 0.14, GOLD);
            box(-1.05, 1.35, 1.42, 0.65, 0.7, 0.1, '#ffe08a'); box(1.05, 1.35, 1.42, 0.65, 0.7, 0.1, '#ffe08a');
          }
        }
      } else if (arch === 'tool') {
        if (sub === 'hammer') {
          cyl(0, 0.95, 0, 0.2, 1.75, 0.2, C.accent);
          box(0.12, 1.85, 0, 1.2, 0.42, 0.42, C.dark);
          cone(-0.62, 1.98, 0, 0.3, 0.75, 0.3, C.dark, 0, 0, 2.35);
        } else if (sub === 'axe') {
          cyl(0, 0.95, 0, 0.2, 1.9, 0.2, C.accent, 0, 0, 0.18);
          box(0.48, 1.82, 0, 0.85, 0.72, 0.16, C.belly, 0, 0, 0.18);
          box(0.88, 1.82, 0, 0.16, 0.78, 0.2, C.dark, 0, 0, 0.18);
        } else if (sub === 'shovel') {
          cyl(0, 1.45, 0, 0.17, 2.2, 0.17, C.accent);
          box(0, 2.62, 0, 0.55, 0.14, 0.14, C.accent);
          box(0.6, 0.42, 0, 0.62, 0.85, 0.13, C.belly, 0, 0, 0.06);
        } else if (sub === 'pickaxe') {
          cyl(0, 0.95, 0, 0.19, 1.9, 0.19, C.accent);
          box(0, 1.95, 0, 0.4, 0.35, 0.4, C.dark);
          cone(-0.62, 1.8, 0, 0.26, 1.15, 0.26, C.belly, 0, 0, 2.5);
          cone(0.62, 1.8, 0, 0.26, 1.15, 0.26, C.belly, 0, 0, -2.5);
        } else if (sub === 'saw') {
          box(0, 1.1, 0, 0.15, 2.1, 0.6, C.belly);
          box(-0.28, 0.35, 0, 0.45, 0.75, 0.7, C.accent, 0, 0, 0.25);
          cyl(0, 1.1, 0, 0.1, 2.1, 0.1, C.dark);
        } else if (sub === 'wrench') {
          box(0, 0.95, 0, 0.3, 1.8, 0.3, C.belly);
          cyl(0, 2.05, 0, 0.62, 0.5, 0.62, C.belly, PI / 2, 0, 0);
          box(0.18, 2.2, 0.2, 0.3, 0.35, 0.3, C.dark);
        } else if (sub === 'screwdriver') {
          cyl(0, 1.5, 0, 0.11, 1.5, 0.11, C.belly);
          cyl(0, 0.55, 0, 0.34, 0.85, 0.34, C.accent);
        } else if (sub === 'drill') {
          box(0, 1.35, -0.1, 0.55, 0.6, 1.35, C.main);
          box(0, 0.85, -0.45, 0.4, 0.85, 0.45, C.dark, 0.3, 0, 0);
          cone(0, 1.35, 0.85, 0.3, 0.65, 0.3, C.belly, PI / 2, 0, 0);
          cyl(0, 1.35, 0.72, 0.14, 0.4, 0.14, C.dark, PI / 2, 0, 0);
        } else if (sub === 'rake') {
          cyl(0, 1.2, 0, 0.16, 2.3, 0.16, C.accent);
          box(0, 2.25, 0, 1.25, 0.14, 0.14, C.dark);
          for (var rki = 0; rki < 5; rki++) box(-0.5 + rki * 0.25, 1.95, 0, 0.09, 0.55, 0.09, C.dark, 0, 0, (rki - 2) * 0.12);
        } else if (sub === 'hoe') {
          cyl(0, 1.2, 0, 0.16, 2.3, 0.16, C.accent, 0, 0, 0.15);
          box(0, 0.35, 0.45, 0.85, 0.14, 0.55, C.belly, 0.9, 0, 0);
        } else if (sub === 'broom') {
          cyl(0.1, 1.5, 0, 0.15, 2.2, 0.15, C.accent, 0, 0, 0.12);
          cone(-0.05, 0.45, 0, 0.85, 1.1, 0.85, '#d8b45a', PI + 0.1, 0, 0);
          cyl(-0.02, 0.92, 0, 0.4, 0.22, 0.4, '#7a4a2b');
        } else if (sub === 'brush') {
          cyl(0, 1.35, 0, 0.15, 1.9, 0.15, C.accent);
          cyl(0, 0.42, 0, 0.3, 0.35, 0.3, C.belly);
          box(0, 0.16, 0, 0.34, 0.3, 0.34, C.main);
        } else if (sub === 'scissors' || sub === 'pliers') {
          var sm = sub === 'scissors' ? 1 : 0.8;
          box(-0.16 * sm, 1.55, 0, 0.14 * sm, 1.5 * sm, 0.06, C.belly, 0, 0, 0.3);
          box(0.16 * sm, 1.55, 0.06, 0.14 * sm, 1.5 * sm, 0.06, C.belly, 0, 0, -0.3);
          ball(0, 1.15, 0.03, 0.2, 0.2, 0.14, C.dark);
          cyl(-0.42 * sm, 0.55, 0, 0.34 * sm, 0.14, 0.34 * sm, C.accent, PI / 2, 0, 0);
          cyl(0.42 * sm, 0.55, 0.06, 0.34 * sm, 0.14, 0.34 * sm, C.accent, PI / 2, 0, 0);
          if (sub === 'pliers') { cone(-0.2, 2.35, 0, 0.18, 0.7, 0.18, C.belly, 0, 0, 0.15); cone(0.2, 2.35, 0.06, 0.18, 0.7, 0.18, C.belly, 0, 0, -0.15); }
        } else if (sub === 'pitchfork') {
          cyl(0, 1.05, 0, 0.17, 2.1, 0.17, C.accent);
          for (var pfi = -1; pfi <= 1; pfi++) cyl(pfi * 0.28, 2.25, 0, 0.09, 0.95, 0.09, C.belly, 0, 0, pfi * 0.06);
          box(0, 1.85, 0, 0.8, 0.16, 0.16, C.dark);
        } else if (sub === 'scythe') {
          cyl(0.15, 1.15, 0, 0.16, 2.3, 0.16, C.accent, 0, 0, 0.35);
          box(-0.55, 2.4, 0, 1.5, 0.14, 0.4, C.belly, 0, 0, -0.35);
          cone(-1.25, 2.15, 0, 0.3, 0.85, 0.3, C.belly, 0, 0, 2.2);
        } else {
          cyl(0, 0.95, 0, 0.2, 1.75, 0.2, C.accent);
          box(0.12, 1.85, 0, 1.2, 0.42, 0.42, C.dark);
        }
      } else if (arch === 'weapon') {
        if (sub === 'sword' || sub === 'dagger') {
          var dl = sub === 'dagger' ? 0.65 : 1;
          box(0, 1.5 * dl + 0.1, 0, 0.22, 2.4 * dl, 0.5, C.belly, 0, 0, 0.38);
          cone(0.42 * dl, (1.5 * dl + 0.1) + 1.35 * dl, 0, 0.5, 0.7 * dl, 0.22, C.belly, 0, 0, 0.38);
          box(-0.28, 0.85, 0, 1.15, 0.22, 0.34, C.accent, 0, 0, 0.38);
          cyl(-0.55, 0.35, 0, 0.2, 0.85, 0.2, WOODD, 0, 0, 0.38);
          ball(-0.72, 0.02, 0, 0.3, 0.3, 0.3, C.accent);
        } else if (sub === 'shield') {
          cyl(0, 1.4, 0, 2.1, 0.28, 2.1, C.main, PI / 2, 0, 0, GA);
          ball(0, 1.4, 0.32, 0.55, 0.55, 0.4, C.accent);
          box(0, 1.4, 0.18, 0.3, 1.9, 0.1, C.accent); box(0, 1.4, 0.18, 1.9, 0.3, 0.1, C.accent);
        } else if (sub === 'spear') {
          cyl(0, 1.6, 0, 0.16, 3.2, 0.16, WOODD, 0, 0, 0.12);
          cone(0.19, 3.45, 0, 0.42, 0.95, 0.42, C.belly, 0, 0, 0.12);
          ball(-0.08, 0.08, 0, 0.26, 0.26, 0.26, C.accent);
        } else if (sub === 'trident') {
          cyl(0, 1.3, 0, 0.17, 2.6, 0.17, WOODD);
          box(0, 2.65, 0, 1.05, 0.16, 0.16, C.belly);
          cone(-0.45, 3.15, 0, 0.26, 0.9, 0.26, C.belly); cone(0, 3.3, 0, 0.3, 1.1, 0.3, C.belly); cone(0.45, 3.15, 0, 0.26, 0.9, 0.26, C.belly);
        } else if (sub === 'mace') {
          cyl(0, 1.0, 0, 0.18, 2.0, 0.18, WOODD, 0, 0, 0.2);
          ball(0.22, 2.3, 0, 0.85, 0.85, 0.85, C.dark);
          for (var mi3 = 0; mi3 < 6; mi3++) {
            var ma = mi3 * PI / 3;
            cone(0.22 + Math.cos(ma) * 0.45, 2.3 + Math.sin(ma) * 0.45, 0, 0.22, 0.55, 0.22, C.belly, 0, 0, ma - PI / 2);
          }
        } else if (sub === 'whip') {
          cyl(-0.5, 1.9, 0, 0.16, 0.9, 0.16, WOODD, 0, 0, 0.7);
          box(-0.15, 1.45, 0, 0.14, 1.1, 0.14, '#7a4a2b', 0, 0, 0.5);
          box(0.25, 0.95, 0, 0.12, 1.0, 0.12, '#7a4a2b', 0, 0, 0.15);
          box(0.55, 0.5, 0, 0.1, 0.9, 0.1, '#7a4a2b', 0, 0, -0.3);
        } else if (sub === 'bow') {
          for (var boi = -2; boi <= 2; boi++) {
            var ba = boi * 0.42;
            box(-0.25 + Math.cos(ba) * 1.15, 1.55 + Math.sin(ba) * 1.15, 0, 0.16, 0.95, 0.16, WOODD, 0, 0, ba - PI / 2);
          }
          box(0.55, 1.55, 0, 0.05, 1.95, 0.05, WHITE);
          cyl(0.55, 1.55, 0, 0.09, 1.9, 0.09, WOODD, PI / 2, 0, 0);
          cone(0.55, 1.55, 1.15, 0.22, 0.7, 0.22, C.belly, PI / 2, 0, 0);
        } else if (sub === 'arrow') {
          cyl(0, 1.4, 0, 0.11, 2.6, 0.11, WOODD, 0, 0, 0.45);
          cone(0.55, 2.55, 0, 0.3, 0.75, 0.3, C.belly, 0, 0, 0.45);
          box(-0.35, 0.45, 0.15, 0.5, 0.4, 0.05, C.accent, 0, 0, 0.45); box(-0.35, 0.45, -0.15, 0.5, 0.4, 0.05, C.accent, 0, 0, 0.45);
        } else if (sub === 'pistol') {
          box(0, 1.35, 0.15, 0.36, 0.42, 1.35, C.dark);
          box(0, 1.18, -0.55, 0.32, 0.95, 0.4, WOODD, 0.45, 0, 0);
          cyl(0, 1.32, 0.25, 0.34, 0.5, 0.34, C.belly, PI / 2, 0, 0);
          box(0, 1.62, 0.7, 0.3, 0.18, 0.4, C.dark);
        } else if (sub === 'rifle') {
          box(0, 1.15, -0.3, 0.34, 0.55, 2.4, WOODD, 0.06, 0, 0);
          cyl(0, 1.42, 0.9, 0.16, 1.9, 0.16, C.dark, PI / 2, 0, 0);
          box(0, 0.85, 0.3, 0.26, 0.5, 0.5, C.dark);
          box(0, 1.35, -0.9, 0.3, 0.3, 0.7, C.dark);
        } else if (sub === 'cannon') {
          cyl(0, 1.65, 0.35, 1.05, 2.5, 1.05, C.dark, 1.15, 0, 0);
          cyl(0, 2.15, 1.45, 1.2, 0.4, 1.2, C.belly, 1.15, 0, 0);
          box(-0.5, 0.85, -0.2, 0.3, 1.1, 1.6, WOODD, 0.3, 0, 0); box(0.5, 0.85, -0.2, 0.3, 1.1, 1.6, WOODD, 0.3, 0, 0);
          wheel(-1.05, 0.75, 0.1, 0.75); wheel(1.05, 0.75, 0.1, 0.75);
        } else if (sub === 'bomb') {
          ball(0, 1.0, 0, 1.5, 1.5, 1.5, C.dark);
          cyl(0, 1.85, 0, 0.45, 0.35, 0.45, C.belly);
          cyl(0.15, 2.2, 0, 0.1, 0.6, 0.1, '#d8b45a', 0, 0, -0.4);
          flameCones(0.3, 2.55, 0, 0.4);
        } else if (sub === 'grenade') {
          ball(0, 1.05, 0, 1.0, 1.25, 1.0, '#5d6b34');
          cyl(0, 1.8, 0, 0.4, 0.4, 0.4, C.dark);
          box(0.3, 1.6, 0, 0.1, 0.7, 0.1, C.belly, 0, 0, -0.5);
          ball(0, 1.05, 0.52, 0.3, 0.3, 0.1, '#3a4423');
        } else if (sub === 'missile') {
          cyl(0, 1.35, 0, 0.85, 3.0, 0.85, C.belly, PI / 2, 0, 0);
          cone(0, 1.35, 1.95, 0.82, 1.0, 0.82, RED, PI / 2, 0, 0);
          box(0, 1.35, -1.45, 1.9, 0.12, 0.8, RED); box(0, 1.35, -1.45, 0.12, 1.9, 0.8, RED);
          cone(0, 1.35, -1.8, 0.5, 0.7, 0.5, C.dark, -PI / 2, 0, 0);
        } else {
          box(0, 1.5, 0, 0.22, 2.4, 0.5, C.belly, 0, 0, 0.38);
          cone(0.42, 2.85, 0, 0.5, 0.7, 0.22, C.belly, 0, 0, 0.38);
          box(-0.28, 0.85, 0, 1.15, 0.22, 0.34, C.accent, 0, 0, 0.38);
          cyl(-0.55, 0.35, 0, 0.2, 0.85, 0.2, WOODD, 0, 0, 0.38);
          ball(-0.72, 0.02, 0, 0.3, 0.3, 0.3, C.accent);
        }
      } else if (arch === 'container') {
        if (sub === 'chest') {
          box(0, 0.65, 0, 1.9, 1.3, 1.25, C.main);
          cyl(0, 1.3, 0, 1.3, 1.9, 1.3, C.main, 0, 0, PI / 2);
          box(-0.55, 0.95, 0.64, 0.16, 1.9, 0.08, C.dark); box(0.55, 0.95, 0.64, 0.16, 1.9, 0.08, C.dark);
          box(0, 1.15, 0.66, 0.45, 0.55, 0.12, GOLD);
        } else if (sub === 'barrel') {
          cyl(0, 0.8, 0, 1.35, 0.55, 1.35, C.main);
          cyl(0, 0.8, 0, 1.58, 0.75, 1.58, C.main);
          cyl(0, 0.8, 0, 1.35, 0.55, 1.35, C.main);
          cyl(0, 0.32, 0, 1.42, 0.1, 1.42, C.dark); cyl(0, 1.28, 0, 1.42, 0.1, 1.42, C.dark);
          cyl(0, 1.62, 0, 1.3, 0.1, 1.3, C.belly);
        } else if (sub === 'bottle') {
          cyl(0, 0.95, 0, 1.15, 1.6, 1.15, C.main, 0, 0, 0, GA);
          cone(0, 2.0, 0, 1.0, 0.55, 1.0, C.main, 0, 0, 0, GA);
          cyl(0, 2.45, 0, 0.42, 0.55, 0.42, C.main, 0, 0, 0, GA);
          cyl(0, 2.78, 0, 0.48, 0.28, 0.48, C.accent);
          box(0, 0.95, 0.58, 0.7, 0.8, 0.06, C.belly);
        } else if (sub === 'jar' || sub === 'pot') {
          cyl(0, 0.85, 0, 1.35, 1.5, 1.35, C.main, 0, 0, 0, GA);
          cyl(0, 1.75, 0, 1.0, 0.5, 1.0, C.main, 0, 0, 0, GA);
          cyl(0, 2.08, 0, 1.2, 0.22, 1.2, C.accent, 0, 0, 0, GA);
          ball(-0.85, 1.45, 0, 0.3, 0.3, 0.3, C.dark); ball(0.85, 1.45, 0, 0.3, 0.3, 0.3, C.dark);
        } else if (sub === 'kettle') {
          ball(0, 0.9, 0, 1.6, 1.3, 1.6, C.belly);
          cyl(0, 1.62, 0, 0.8, 0.3, 0.8, C.dark);
          ball(0, 1.85, 0, 0.3, 0.3, 0.3, C.accent);
          cone(0.95, 1.25, 0, 0.45, 1.0, 0.45, C.belly, 0, 0, -0.9);
          box(-0.45, 2.0, 0, 0.12, 0.8, 0.12, C.dark, 0, 0, 0.5); box(0, 2.35, 0, 0.12, 0.9, 0.12, C.dark, 0, 0, PI / 2); box(0.45, 2.0, 0, 0.12, 0.8, 0.12, C.dark, 0, 0, -0.5);
        } else if (sub === 'bucket') {
          cone(0, 0.65, 0, 1.45, 1.25, 1.45, C.main, PI, 0, 0, GA);
          cyl(0, 1.3, 0, 1.42, 0.14, 1.42, C.dark);
          box(-0.5, 1.75, 0, 0.1, 0.8, 0.1, C.dark, 0, 0, 0.55); box(0, 2.05, 0, 0.1, 1.15, 0.1, C.dark, 0, 0, PI / 2); box(0.5, 1.75, 0, 0.1, 0.8, 0.1, C.dark, 0, 0, -0.55);
        } else if (sub === 'basket') {
          cone(0, 0.6, 0, 1.8, 1.15, 1.8, '#c9a876', PI, 0, 0);
          cyl(0, 1.2, 0, 1.82, 0.16, 1.82, '#a8763e');
          ball(-0.35, 1.35, 0.2, 0.5, 0.5, 0.5, '#e5342b'); ball(0.3, 1.4, -0.15, 0.5, 0.5, 0.5, '#ffd83d'); ball(0.05, 1.6, 0.15, 0.45, 0.45, 0.45, '#ff8c1a');
          box(-0.6, 1.95, 0, 0.1, 1.1, 0.1, '#a8763e', 0, 0, 0.5); box(0, 2.3, 0, 0.1, 1.35, 0.1, '#a8763e', 0, 0, PI / 2); box(0.6, 1.95, 0, 0.1, 1.1, 0.1, '#a8763e', 0, 0, -0.5);
        } else if (sub === 'bag') {
          ball(0, 0.9, 0, 1.35, 1.55, 1.15, C.main);
          cone(0, 1.85, 0, 0.6, 0.55, 0.6, C.dark);
          cyl(0, 1.72, 0, 0.68, 0.16, 0.68, '#7a4a2b');
        } else if (sub === 'backpack') {
          ball(0, 1.0, 0, 1.2, 1.55, 0.8, C.main);
          box(0, 0.75, 0.42, 0.8, 0.85, 0.25, C.belly);
          box(0, 1.7, 0.05, 1.05, 0.35, 0.85, C.accent);
          box(-0.32, 1.05, 0.42, 0.14, 1.15, 0.08, C.dark); box(0.32, 1.05, 0.42, 0.14, 1.15, 0.08, C.dark);
          cyl(0.72, 0.8, 0, 0.3, 0.85, 0.3, '#7fd4ff');
        } else if (sub === 'suitcase') {
          box(0, 0.8, 0, 2.0, 1.3, 0.55, C.main);
          box(-0.55, 0.8, 0.3, 0.18, 1.32, 0.06, C.dark); box(0.55, 0.8, 0.3, 0.18, 1.32, 0.06, C.dark);
          box(0, 1.72, 0, 0.85, 0.18, 0.2, C.dark);
          box(-0.3, 1.58, 0, 0.12, 0.35, 0.12, C.dark); box(0.3, 1.58, 0, 0.12, 0.35, 0.12, C.dark);
        } else if (sub === 'cage') {
          box(0, 0.18, 0, 1.8, 0.35, 1.8, C.dark);
          for (var cgi = 0; cgi < 12; cgi++) {
            var cga = cgi * PI / 4;
            cyl(Math.cos(cga) * 0.82, 1.1, Math.sin(cga) * 0.82, 0.09, 1.55, 0.09, C.belly);
          }
          box(0, 1.92, 0, 1.75, 0.12, 1.75, C.dark);
          cone(0, 2.35, 0, 1.5, 0.8, 1.5, C.accent);
          ball(0, 0.85, 0, 0.45, 0.38, 0.45, '#ffd83d');
        } else if (sub === 'tank') {
          cyl(0, 1.45, 0, 1.75, 2.7, 1.75, C.main, 0, 0, PI / 2, GA);
          ball(-1.38, 1.45, 0, 0.7, 1.7, 1.7, C.main); ball(1.38, 1.45, 0, 0.7, 1.7, 1.7, C.main);
          cyl(0, 2.45, 0, 0.7, 0.5, 0.7, C.dark);
          box(-0.9, 0.38, 0, 0.35, 0.75, 1.4, C.dark); box(0.9, 0.38, 0, 0.35, 0.75, 1.4, C.dark);
          cyl(0, 1.0, 1.15, 0.3, 0.9, 0.3, C.accent);
        } else if (sub === 'safe') {
          box(0, 1.05, 0, 1.85, 1.95, 1.5, C.dark);
          box(0, 1.05, 0.78, 1.5, 1.6, 0.1, C.belly);
          cyl(0, 1.25, 0.9, 0.62, 0.2, 0.62, GOLD, PI / 2, 0, 0);
          box(0, 0.65, 0.9, 0.5, 0.14, 0.14, C.dark);
          box(-0.65, 0.06, 0.5, 0.4, 0.14, 0.4, C.dark); box(0.65, 0.06, 0.5, 0.4, 0.14, 0.4, C.dark);
          box(-0.65, 0.06, -0.5, 0.4, 0.14, 0.4, C.dark); box(0.65, 0.06, -0.5, 0.4, 0.14, 0.4, C.dark);
        } else {
          box(0, 0.65, 0, 1.5, 1.1, 1.1, C.main, 0, 0, 0, GA);
          box(0, 1.32, 0, 1.65, 0.28, 1.25, C.dark);
          ball(0, 1.05, 0.58, 0.3, 0.3, 0.16, GOLD);
        }
      } else if (arch === 'instrument') {
        if (sub === 'guitar' || sub === 'violin') {
          var gs = sub === 'violin' ? 0.68 : 1;
          ball(0, 1.05 * gs + 0.2, 0, 1.5 * gs, 1.65 * gs, 0.55 * gs, C.main);
          cyl(0, 1.25 * gs + 0.2, 0.3 * gs, 0.55 * gs, 0.1, 0.55 * gs, '#2b2018', PI / 2, 0, 0);
          box(0, 0.75 * gs + 0.2, 0.3 * gs, 0.7 * gs, 0.18, 0.08, C.dark);
          box(0.62 * gs, (1.05 + 0.95) * gs, 0.05, 0.32 * gs, 1.65 * gs, 0.18, WOODD, 0, 0, -0.5);
          box(1.05 * gs, (1.05 + 1.75) * gs, 0.05, 0.42 * gs, 0.6 * gs, 0.2, C.dark, 0, 0, -0.5);
          if (sub === 'violin') cyl(0.7, 1.6, 0.45, 0.07, 1.7, 0.07, '#5d4630', 0, 0, 1.1);
        } else if (sub === 'piano') {
          box(0, 1.55, 0, 2.6, 2.3, 0.95, C.dark);
          box(0, 2.78, 0, 2.75, 0.18, 1.05, C.dark);
          box(0, 1.05, 0.72, 2.7, 0.28, 0.75, C.dark);
          box(0, 1.22, 0.78, 2.45, 0.09, 0.45, WHITE);
          for (var pki = 0; pki < 9; pki++) box(-1.0 + pki * 0.25, 1.28, 0.68, 0.13, 0.06, 0.26, '#232323');
          box(-1.15, 0.45, 0.55, 0.25, 0.9, 0.25, C.dark); box(1.15, 0.45, 0.55, 0.25, 0.9, 0.25, C.dark);
          box(0, 2.1, 0.55, 1.3, 0.85, 0.08, C.belly, -0.5, 0, 0);
        } else if (sub === 'accordion') {
          box(-0.62, 1.25, 0, 0.6, 1.5, 0.8, C.main);
          box(0.62, 1.25, 0, 0.6, 1.5, 0.8, C.main);
          box(0, 1.25, 0, 0.62, 1.3, 0.65, '#2b2018');
          box(-0.2, 1.25, 0, 0.1, 1.3, 0.68, C.belly); box(0.2, 1.25, 0, 0.1, 1.3, 0.68, C.belly);
          box(0.62, 1.35, 0.42, 0.45, 1.2, 0.06, WHITE);
          legs(1.6, 0.6, 0.5, C.dark);
        } else if (sub === 'drum') {
          cyl(0, 0.8, 0, 1.55, 1.25, 1.55, C.main);
          cyl(0, 1.46, 0, 1.6, 0.14, 1.6, WHITE);
          cyl(0, 0.2, 0, 1.6, 0.14, 1.6, C.dark);
          cyl(-0.45, 1.75, 0.15, 0.09, 1.4, 0.09, '#d8b45a', 0, 0, 1.05);
          cyl(0.45, 1.75, -0.1, 0.09, 1.4, 0.09, '#d8b45a', 0, 0, -1.05);
        } else if (sub === 'trumpet') {
          cyl(0, 1.3, 0.1, 0.36, 2.0, 0.36, C.accent, PI / 2, 0, 0);
          cone(0, 1.3, 1.45, 1.05, 0.95, 1.05, GOLD, PI / 2, 0, 0);
          for (var tvi = 0; tvi < 3; tvi++) {
            cyl(-0.3 + tvi * 0.3, 1.6, 0.25, 0.16, 0.55, 0.16, C.belly);
            ball(-0.3 + tvi * 0.3, 1.9, 0.25, 0.2, 0.16, 0.2, WHITE);
          }
          cyl(0, 1.3, -1.05, 0.14, 0.4, 0.14, C.belly, PI / 2, 0, 0);
        } else if (sub === 'flute') {
          cyl(0, 1.35, 0, 0.17, 2.1, 0.17, C.belly, PI / 2, 0, 0.4);
          box(-0.85, 1.5, 0.35, 0.5, 0.3, 0.2, C.accent, 0, 0.4, 0);
          for (var fli = 0; fli < 4; fli++) ball(-0.4 + fli * 0.32, 1.38, 0.35 - fli * 0.14, 0.1, 0.1, 0.1, C.dark);
        } else if (sub === 'harp') {
          cyl(-0.75, 1.35, 0, 0.24, 2.5, 0.24, GOLD);
          box(0.72, 1.05, 0, 0.55, 2.1, 0.75, C.main);
          box(0.05, 2.45, 0, 1.9, 0.28, 0.3, GOLD, 0, 0, -0.42);
          for (var hai = 0; hai < 5; hai++) {
            var hx = -0.55 + hai * 0.32, hh = 1.5 + hai * 0.16;
            box(hx, 0.75 + hh / 2, 0, 0.05, hh, 0.05, WHITE);
          }
          ball(-0.75, 2.7, 0, 0.3, 0.3, 0.3, GOLD);
        } else if (sub === 'xylophone') {
          box(0, 0.85, 0, 2.3, 0.14, 1.05, C.dark);
          legs(2.0, 0.85, 0.85, C.dark);
          var xyCols = ['#e8542e', '#ff8c1a', '#ffd83d', '#3fa362', '#3ec6e0', '#7a3fd4', '#ff8fc0'];
          for (var xyi = 0; xyi < 7; xyi++) box(-0.95 + xyi * 0.32, 1.0, 0, 0.26, 0.12, 1.0 - xyi * 0.08, xyCols[xyi]);
          cyl(-0.4, 1.25, 0.3, 0.08, 0.9, 0.08, WOODD, 0, 0, 1.0); ball(-0.75, 1.45, 0.3, 0.2, 0.2, 0.2, WOODD);
          cyl(0.4, 1.25, -0.2, 0.08, 0.9, 0.08, WOODD, 0, 0, -1.0); ball(0.75, 1.45, -0.2, 0.2, 0.2, 0.2, WOODD);
        } else if (sub === 'bagpipes') {
          ball(0, 1.15, 0, 1.3, 1.5, 0.9, C.accent);
          cyl(-0.35, 2.3, 0.15, 0.14, 1.4, 0.14, WOODD, 0, 0, 0.25);
          cyl(0, 2.45, -0.1, 0.14, 1.6, 0.14, WOODD);
          cyl(0.35, 2.3, 0.1, 0.14, 1.4, 0.14, WOODD, 0, 0, -0.25);
          cyl(0.1, 0.75, 0.5, 0.15, 1.3, 0.15, C.dark, 0.5, 0, 0);
        } else {
          cyl(0, 0.8, 0, 1.55, 1.25, 1.55, C.main);
          cyl(0, 1.46, 0, 1.6, 0.14, 1.6, WHITE);
        }
      } else if (arch === 'prop') {
        if (sub === 'umbrella') {
          cyl(0, 1.05, 0, 0.12, 2.1, 0.12, C.dark);
          cone(0, 2.15, 0, 2.6, 0.9, 2.6, C.main);
          cone(0, 2.72, 0, 0.22, 0.4, 0.22, C.dark);
          cyl(0.22, 0.12, 0, 0.1, 0.45, 0.1, C.dark, 0, 0, PI / 2);
        } else if (sub === 'ladder') {
          box(-0.45, 1.6, 0, 0.15, 3.2, 0.15, C.main, 0.12, 0, 0); box(0.45, 1.6, 0, 0.15, 3.2, 0.15, C.main, 0.12, 0, 0);
          for (var lai = 0; lai < 7; lai++) {
            var ly = 0.45 + lai * 0.42;
            box((-0.12) * (ly - 1.6) * 0.4, ly, 0, 0.95, 0.12, 0.12, C.belly, 0.12, 0, 0);
          }
        } else if (sub === 'stairs') {
          for (var sti = 0; sti < 6; sti++) box(0, 0.22 + sti * 0.26, -sti * 0.45, 1.7, 0.26, 0.55, C.main);
        } else if (sub === 'slide') {
          box(-0.5, 2.2, -1.1, 0.14, 0.9, 0.14, C.dark); box(0.5, 2.2, -1.1, 0.14, 0.9, 0.14, C.dark);
          box(0, 2.35, -1.1, 1.2, 0.14, 0.9, C.dark);
          box(-0.55, 1.8, -0.5, 0.12, 0.8, 0.5, C.dark); box(0.55, 1.8, -0.5, 0.12, 0.8, 0.5, C.dark);
          box(0, 1.15, 0.55, 1.15, 0.14, 3.0, C.accent, -0.52, 0, 0);
          box(-0.55, 1.25, 0.55, 0.12, 0.3, 3.0, C.main, -0.52, 0, 0); box(0.55, 1.25, 0.55, 0.12, 0.3, 3.0, C.main, -0.52, 0, 0);
        } else if (sub === 'swing') {
          cyl(-0.95, 1.3, 0.9, 0.13, 2.7, 0.13, C.dark, 0, 0, 0.32); cyl(0.95, 1.3, 0.9, 0.13, 2.7, 0.13, C.dark, 0, 0, -0.32);
          cyl(-0.95, 1.3, -0.9, 0.13, 2.7, 0.13, C.dark, 0, 0, 0.32); cyl(0.95, 1.3, -0.9, 0.13, 2.7, 0.13, C.dark, 0, 0, -0.32);
          cyl(0, 2.55, 0, 0.13, 2.3, 0.13, C.dark, 0, 0, PI / 2);
          var swa = Math.sin(t * 1.7) * 0.16, swx = Math.sin(t * 1.7) * 0.5;
          box(-0.5 + swx * 0.4, 1.8, 0, 0.07, 1.5, 0.07, C.belly, 0, 0, swa);
          box(0.5 + swx * 0.4, 1.8, 0, 0.07, 1.5, 0.07, C.belly, 0, 0, swa);
          box(swx, 1.02, 0, 1.25, 0.14, 0.55, C.accent, 0, 0, swa * 0.6);
        } else if (sub === 'seesaw') {
          cone(0, 0.5, 0, 1.1, 1.0, 0.9, C.dark);
          var ssa = Math.sin(t * 1.3) * 0.17;
          box(0, 1.12, 0, 3.7, 0.16, 0.55, C.main, 0, 0, ssa);
          box(-1.65, 1.3 + Math.sin(ssa) * -1.65, 0, 0.55, 0.14, 0.5, C.accent, 0, 0, ssa);
          box(1.65, 1.3 + Math.sin(ssa) * 1.65, 0, 0.55, 0.14, 0.5, C.accent, 0, 0, ssa);
        } else if (sub === 'fence') {
          for (var fei = 0; fei < 4; fei++) box(-1.65 + fei * 1.1, 0.65, 0, 0.2, 1.3, 0.2, C.main);
          box(0, 1.0, 0, 3.9, 0.16, 0.1, C.belly); box(0, 0.55, 0, 3.9, 0.16, 0.1, C.belly);
        } else if (sub === 'gate') {
          box(-1.3, 1.15, 0, 0.45, 2.3, 0.45, C.belly); box(1.3, 1.15, 0, 0.45, 2.3, 0.45, C.belly);
          ball(-1.3, 2.45, 0, 0.55, 0.55, 0.55, C.main); ball(1.3, 2.45, 0, 0.55, 0.55, 0.55, C.main);
          for (var gi3 = 0; gi3 < 5; gi3++) cyl(-0.85 + gi3 * 0.42, 1.05, 0, 0.11, 2.1, 0.11, C.dark);
          box(0, 1.75, 0, 2.1, 0.16, 0.1, C.dark); box(0, 0.5, 0, 2.1, 0.16, 0.1, C.dark);
        } else if (sub === 'sign') {
          cyl(0, 1.15, 0, 0.16, 2.3, 0.16, WOODD);
          box(0, 2.05, 0, 1.8, 0.75, 0.12, C.main);
          wedge(1.05, 2.05, 0, 0.5, 0.75, 0.12, C.main, 0, 0, -PI / 2);
        } else if (sub === 'statue') {
          box(0, 0.55, 0, 1.5, 1.1, 1.5, '#9aa3ad');
          box(0, 1.1, 0, 1.7, 0.22, 1.7, '#8d97a1');
          box(0, 2.05, 0, 0.95, 1.7, 0.7, '#b9c0c9');
          ball(0, 3.2, 0, 0.62, 0.68, 0.62, '#b9c0c9');
          box(0.75, 2.45, 0.1, 0.3, 1.15, 0.3, '#b9c0c9', 0, 0, -0.65);
          cyl(-0.62, 1.7, 0, 0.24, 1.15, 0.24, '#b9c0c9', 0, 0, 0.25);
          cone(0, 3.75, 0, 0.5, 0.55, 0.5, '#9aa3ad');
        } else if (sub === 'fountain') {
          cyl(0, 0.4, 0, 2.7, 0.8, 2.7, '#9aa3ad');
          cyl(0, 0.82, 0, 2.35, 0.18, 2.35, '#7fd4ff', 0, 0, 0, 0.85);
          cyl(0, 1.5, 0, 0.42, 1.4, 0.42, '#8d97a1');
          cyl(0, 2.3, 0, 1.1, 0.3, 1.1, '#8d97a1');
          cyl(0, 2.48, 0, 0.95, 0.14, 0.95, '#7fd4ff', 0, 0, 0, 0.85);
          for (var foi = 0; foi < 4; foi++) {
            var foa = foi * PI / 2 + 0.4;
            box(Math.cos(foa) * 0.55, 2.0, Math.sin(foa) * 0.55, 0.14, 0.95, 0.14, '#bfe9ff', Math.sin(foa) * 0.5, 0, -Math.cos(foa) * 0.5, 0.6);
          }
          ball(0, 2.75, 0, 0.35, 0.35, 0.35, '#7fd4ff', 0, 0, 0, 0.8);
        } else if (sub === 'gazebo') {
          cyl(0, 0.18, 0, 3.0, 0.36, 3.0, C.belly);
          for (var gzi = 0; gzi < 6; gzi++) {
            var gza = gzi * PI / 3;
            cyl(Math.cos(gza) * 1.3, 1.4, Math.sin(gza) * 1.3, 0.15, 2.4, 0.15, C.main);
          }
          cone(0, 3.2, 0, 3.6, 1.5, 3.6, C.accent);
          ball(0, 4.1, 0, 0.3, 0.3, 0.3, GOLD);
        } else if (sub === 'lamp') {
          cyl(0, 1.0, 0, 0.16, 2.0, 0.16, C.dark);
          cyl(0, 0.14, 0, 0.7, 0.28, 0.7, C.dark);
          cone(0, 2.25, 0, 1.35, 0.9, 1.35, C.main);
          ball(0, 1.95, 0, 0.55, 0.55, 0.55, '#ffe9a8', 0, 0, 0, 0.9);
        } else if (sub === 'candle') {
          cyl(0, 0.12, 0, 0.9, 0.24, 0.9, GOLD);
          cyl(0, 0.75, 0, 0.52, 1.05, 0.52, WHITE);
          ball(0.1, 1.32, 0, 0.4, 0.3, 0.4, '#f0e6d2');
          flameCones(0, 1.75, 0, 0.5);
        } else if (sub === 'clock') {
          cyl(0, 1.55, 0, 1.75, 0.5, 1.75, C.main, PI / 2, 0, 0);
          cyl(0, 1.55, 0.28, 1.5, 0.14, 1.5, WHITE, PI / 2, 0, 0);
          var ha2 = t * 0.4, ma2 = t * 4.8;
          box(Math.sin(ha2) * 0.22, 1.55 + Math.cos(ha2) * 0.22, 0.38, 0.13, 0.55, 0.06, '#232323', 0, 0, -ha2);
          box(Math.sin(ma2) * 0.32, 1.55 + Math.cos(ma2) * 0.32, 0.38, 0.09, 0.8, 0.06, '#232323', 0, 0, -ma2);
          ball(-0.75, 2.55, 0, 0.45, 0.45, 0.45, GOLD); ball(0.75, 2.55, 0, 0.45, 0.45, 0.45, GOLD);
          cyl(0, 2.62, 0, 0.14, 0.4, 0.14, C.dark);
          box(-0.45, 0.35, 0, 0.18, 0.75, 0.18, C.dark, 0, 0, 0.35); box(0.45, 0.35, 0, 0.18, 0.75, 0.18, C.dark, 0, 0, -0.35);
        } else if (sub === 'watch') {
          cyl(0, 1.35, 0, 1.15, 0.3, 1.15, C.accent, PI / 2, 0, 0);
          cyl(0, 1.35, 0.17, 0.95, 0.1, 0.95, WHITE, PI / 2, 0, 0);
          box(Math.sin(t * 5) * 0.16, 1.35 + Math.cos(t * 5) * 0.16, 0.26, 0.08, 0.5, 0.05, '#232323', 0, 0, -t * 5);
          box(0, 2.15, 0, 0.4, 0.9, 0.16, C.dark, 0.25, 0, 0); box(0, 0.55, 0, 0.4, 0.9, 0.16, C.dark, -0.25, 0, 0);
        } else if (sub === 'gear') {
          var ga2 = t * 0.8;
          cyl(0, 1.25, 0, 1.9, 0.38, 1.9, C.main, PI / 2, 0, 0, GA);
          for (var gei = 0; gei < 8; gei++) {
            var gea = ga2 + gei * PI / 4;
            box(Math.cos(gea) * 1.08, 1.25 + Math.sin(gea) * 1.08, 0, 0.42, 0.5, 0.38, C.main, 0, 0, gea);
          }
          cyl(0, 1.25, 0.12, 0.6, 0.5, 0.6, C.dark, PI / 2, 0, 0);
          box(-0.5, 0.35, 0, 0.35, 0.75, 0.35, C.dark); box(0.5, 0.35, 0, 0.35, 0.75, 0.35, C.dark);
        } else if (sub === 'wheel') {
          cyl(0, 1.1, 0, 2.1, 0.32, 2.1, C.dark, PI / 2, 0, 0);
          cyl(0, 1.1, 0, 1.55, 0.4, 1.55, C.belly, PI / 2, 0, 0);
          for (var whi = 0; whi < 4; whi++) box(0, 1.1, 0.1, 0.18, 1.9, 0.18, C.main, 0, 0, t * 0.7 + whi * PI / 4);
          cyl(0, 1.1, 0, 0.45, 0.55, 0.45, C.accent, PI / 2, 0, 0);
        } else if (sub === 'magnet') {
          box(-0.5, 1.05, 0, 0.42, 2.1, 0.55, '#d84a35');
          box(0.5, 1.05, 0, 0.42, 2.1, 0.55, '#d84a35');
          cyl(0, 2.1, 0, 1.42, 0.55, 0.42, '#d84a35', 0, 0, PI / 2);
          box(-0.5, 0.25, 0, 0.46, 0.5, 0.59, WHITE); box(0.5, 0.25, 0, 0.46, 0.5, 0.59, WHITE);
        } else if (sub === 'kite') {
          box(0, 1.7, 0, 1.15, 1.55, 0.08, C.main, 0, 0, PI / 4);
          box(0, 1.7, 0.06, 0.09, 1.9, 0.09, WOODD);
          box(0, 1.7, 0.06, 1.9, 0.09, 0.09, WOODD);
          for (var kti = 0; kti < 4; kti++) box(Math.sin(t * 2 + kti) * 0.15, 0.75 - kti * 0.42, -0.15 - kti * 0.1, 0.3, 0.3, 0.06, kti % 2 ? '#e5342b' : '#ffd83d', 0, 0, PI / 4);
          cyl(0.2, 0.7, 0, 0.05, 1.6, 0.05, WHITE, 0.5, 0, 0.2);
        } else if (sub === 'flag') {
          cyl(0, 1.9, 0, 0.13, 3.8, 0.13, WOODD);
          ball(0, 3.9, 0, 0.28, 0.28, 0.28, GOLD);
          box(1.05, 3.35 + Math.sin(t * 3) * 0.05, 0, 1.9, 1.05, 0.07, C.main, 0, Math.sin(t * 4) * 0.22, 0);
          box(1.05, 3.35 + Math.sin(t * 3) * 0.05, 0.05, 0.7, 0.7, 0.09, C.belly, 0, Math.sin(t * 4) * 0.22, 0);
          box(0, 0.25, 0, 1.1, 0.5, 1.1, '#8d97a1');
        } else if (sub === 'key') {
          cyl(0, 2.15, 0, 0.85, 0.2, 0.85, GOLD, PI / 2, 0, 0);
          cyl(0, 2.15, 0.12, 0.45, 0.22, 0.45, C.dark, PI / 2, 0, 0);
          box(0, 1.1, 0, 0.24, 1.6, 0.24, GOLD);
          cyl(0, 1.75, 0, 0.4, 0.3, 0.4, GOLD);
          box(0.32, 0.55, 0, 0.5, 0.18, 0.2, GOLD); box(0.32, 0.3, 0, 0.42, 0.18, 0.2, GOLD);
        } else if (sub === 'mirror') {
          box(0, 1.35, 0, 1.55, 2.2, 0.14, C.accent);
          box(0, 1.35, 0.09, 1.28, 1.92, 0.06, '#dfeef7');
          ball(0, 2.6, 0, 0.35, 0.35, 0.2, C.accent);
          box(-0.5, 0.18, 0, 0.16, 0.4, 0.16, C.accent, 0, 0, 0.3); box(0.5, 0.18, 0, 0.16, 0.4, 0.16, C.accent, 0, 0, -0.3);
        } else if (sub === 'book') {
          box(0, 1.05, 0, 1.3, 1.85, 0.28, C.main, 0, 0, 0.1);
          box(0.07, 1.05, 0.1, 1.14, 1.68, 0.18, '#f7f1dd', 0, 0, 0.1);
          box(-0.58, 1.05, 0, 0.16, 1.9, 0.3, C.dark, 0, 0, 0.1);
          box(0, 1.45, 0.22, 0.8, 0.3, 0.05, C.accent, 0, 0, 0.1);
        } else if (sub === 'carpet') {
          box(0, 0.08, 0, 2.7, 0.12, 1.9, C.main);
          box(0, 0.16, 0.85, 2.7, 0.08, 0.18, C.accent); box(0, 0.16, -0.85, 2.7, 0.08, 0.18, C.accent);
          box(-1.26, 0.16, 0, 0.18, 0.08, 1.9, C.accent); box(1.26, 0.16, 0, 0.18, 0.08, 1.9, C.accent);
          box(0, 0.17, 0, 1.1, 0.07, 1.1, C.belly, 0, PI / 4, 0);
        } else if (sub === 'sandbox') {
          box(0, 0.35, 0, 2.3, 0.7, 2.3, WOODD);
          box(0, 0.72, 0, 2.0, 0.18, 2.0, '#e8d8a8');
          cone(-0.5, 0.95, -0.4, 0.65, 0.6, 0.65, '#e8d8a8');
          cyl(0.6, 1.0, 0.5, 0.3, 0.6, 0.3, '#e5342b', 0, 0, 0.3);
        } else if (sub === 'planet') {
          ball(0, 1.6, 0, 1.7, 1.7, 1.7, C.main);
          cyl(0, 1.6, 0, 3.3, 0.18, 3.3, C.accent, 0.55, 0, 0.15, 0.85);
          ball(0, 1.6, 0, 1.75, 1.75, 1.75, C.belly, 0, 0, 0, 0.25);
          var poa = t * 0.6;
          ball(Math.cos(poa) * 2.3, 1.6 + Math.sin(t * 0.9) * 0.35, Math.sin(poa) * 1.5, 0.45, 0.45, 0.45, '#d8d8dc');
          cyl(0, 0.35, 0, 0.5, 0.7, 0.5, '#8d97a1');
        } else if (sub === 'star') {
          ball(0, 1.6, 0, 0.85, 0.85, 0.85, GOLD);
          for (var sti2 = 0; sti2 < 5; sti2++) {
            var sta = sti2 * PI * 2 / 5 + t * 0.3;
            cone(Math.cos(sta) * 0.85, 1.6 + Math.sin(sta) * 0.85, 0, 0.4, 1.1, 0.4, '#ffd83d', 0, 0, sta - PI / 2);
          }
          ball(0, 1.6, 0, 2.3, 2.3, 2.3, '#ffe9a8', 0, 0, 0, 0.18);
          cyl(0, 0.4, 0, 1.4, 0.8, 1.4, '#8d97a1');
        } else if (sub === 'moon') {
          ball(0, 1.7, 0, 1.55, 1.55, 1.55, '#e8e6da');
          ball(-0.4, 2.0, 0.65, 0.4, 0.4, 0.25, '#c9c6b8'); ball(0.45, 1.45, 0.68, 0.3, 0.3, 0.2, '#c9c6b8');
          ball(0.15, 1.95, 0.7, 0.24, 0.24, 0.18, '#c9c6b8'); ball(-0.15, 1.25, 0.72, 0.2, 0.2, 0.15, '#c9c6b8');
          ball(0, 1.7, 0, 2.5, 2.5, 2.5, '#f0ecd8', 0, 0, 0, 0.16);
          cyl(0, 0.35, 0, 0.5, 0.7, 0.5, '#8d97a1');
        } else { // generic prop: lidded box with finial
          box(0, 0.75, 0, 1.5, 1.1, 1.1, C.main, 0, 0, 0, GA);
          box(0, 1.42, 0, 1.65, 0.28, 1.25, C.dark);
          ball(0, 1.42, 0.6, 0.3, 0.3, 0.14, C.accent);
        }
      } else if (arch === 'food') {
        if (sub === 'banana') {
          box(-0.55, 1.15, 0, 0.55, 1.15, 0.5, '#ffd83d', 0, 0, 0.55);
          box(0, 0.95, 0, 0.58, 1.3, 0.52, '#ffe14a', 0, 0, 0.05);
          box(0.55, 1.15, 0, 0.55, 1.15, 0.5, '#ffd83d', 0, 0, -0.55);
          cyl(0, 1.75, 0, 0.14, 0.5, 0.14, '#6b8a3a', 0, 0, 0.3);
          box(0, 0.3, 0, 1.9, 0.35, 1.2, WOODD);
        } else if (sub === 'grapes') {
          var grc = '#7a3fd4';
          ball(0, 1.0, 0, 0.62, 0.62, 0.62, grc); ball(-0.42, 1.35, 0.1, 0.58, 0.58, 0.58, grc); ball(0.42, 1.35, -0.1, 0.58, 0.58, 0.58, grc);
          ball(-0.2, 1.7, -0.1, 0.55, 0.55, 0.55, grc); ball(0.25, 1.7, 0.12, 0.55, 0.55, 0.55, grc); ball(0, 2.0, 0, 0.55, 0.55, 0.55, grc);
          cyl(0.05, 2.45, 0, 0.12, 0.55, 0.12, WOODD, 0, 0, -0.3);
          box(0.45, 2.4, 0, 0.7, 0.1, 0.45, LEAF, 0, 0, 0.5);
        } else if (sub === 'strawberry') {
          cone(0, 1.05, 0, 1.25, 1.6, 1.25, '#e5342b', PI, 0, 0);
          cone(0, 1.85, 0, 0.95, 0.5, 0.95, LEAF);
          cyl(0, 2.25, 0, 0.12, 0.45, 0.12, '#2e7d46', 0, 0, 0.3);
          ball(-0.35, 1.2, 0.4, 0.16, 0.16, 0.1, '#ffd8d8'); ball(0.3, 0.9, 0.45, 0.16, 0.16, 0.1, '#ffd8d8'); ball(0.05, 1.45, 0.42, 0.14, 0.14, 0.1, '#ffd8d8');
        } else if (sub === 'cherry') {
          ball(-0.5, 1.0, 0, 0.85, 0.85, 0.85, '#d42a3a'); ball(0.55, 1.25, 0.2, 0.8, 0.8, 0.8, '#e5342b');
          cyl(-0.25, 1.75, 0.05, 0.09, 1.1, 0.09, '#2e7d46', 0, 0, 0.5);
          cyl(0.3, 1.85, 0.15, 0.09, 1.1, 0.09, '#2e7d46', 0, 0, -0.45);
          box(0.55, 2.25, 0.1, 0.75, 0.1, 0.5, LEAF, 0, 0, 0.4);
        } else if (sub === 'pineapple') {
          ball(0, 1.25, 0, 1.35, 1.75, 1.35, '#e0a83a');
          box(0, 1.25, 0.68, 1.1, 1.5, 0.08, '#c98d2e'); box(0, 1.25, -0.68, 1.1, 1.5, 0.08, '#c98d2e');
          box(0.68, 1.25, 0, 0.08, 1.5, 1.1, '#c98d2e'); box(-0.68, 1.25, 0, 0.08, 1.5, 1.1, '#c98d2e');
          for (var pli = -2; pli <= 2; pli++) cone(pli * 0.28, 2.55, 0, 0.3, 1.1, 0.3, LEAF, 0, 0, pli * -0.32);
        } else if (sub === 'kiwi') {
          ball(0, 0.95, 0, 1.25, 0.95, 0.95, '#7a5230');
          cyl(0, 0.95, 0.45, 0.8, 0.14, 0.8, '#8ac84a', PI / 2, 0, 0);
          cyl(0, 0.95, 0.52, 0.3, 0.1, 0.3, '#f5f7fa', PI / 2, 0, 0);
        } else if (sub === 'bread') {
          ball(0, 0.95, 0, 1.55, 1.0, 2.3, '#d8a860');
          box(-0.4, 1.42, 0.35, 0.7, 0.1, 0.24, '#f2ddba', 0, 0, 0.2); box(0.1, 1.48, -0.1, 0.7, 0.1, 0.24, '#f2ddba', 0, 0, 0.2); box(0.55, 1.4, -0.5, 0.7, 0.1, 0.24, '#f2ddba', 0, 0, 0.2);
          box(0, 0.22, 0, 2.0, 0.18, 2.6, WOODD);
        } else if (sub === 'cake') {
          cyl(0, 0.3, 0, 2.3, 0.16, 2.3, WHITE);
          cyl(0, 0.72, 0, 1.85, 0.7, 1.85, C.main);
          cyl(0, 1.15, 0, 1.92, 0.2, 1.92, WHITE);
          cyl(0, 1.55, 0, 1.35, 0.62, 1.35, '#ff8fc0');
          cyl(0, 1.92, 0, 1.42, 0.18, 1.42, WHITE);
          ball(-0.45, 2.12, 0.2, 0.26, 0.26, 0.26, '#e5342b'); ball(0.3, 2.15, -0.3, 0.26, 0.26, 0.26, '#e5342b'); ball(0.05, 2.1, 0.45, 0.24, 0.24, 0.24, '#e5342b');
          for (var cai = 0; cai < 3; cai++) {
            var cax = -0.4 + cai * 0.4;
            cyl(cax, 2.2, 0, 0.09, 0.5, 0.09, '#7fd4ff');
            flameCones(cax, 2.62, 0, 0.22);
          }
        } else if (sub === 'pizza') {
          cyl(0, 0.45, 0, 2.4, 0.22, 2.4, '#e8c98a');
          cyl(0, 0.62, 0, 2.1, 0.14, 2.1, '#ffd83d');
          cyl(-0.55, 0.72, 0.3, 0.45, 0.1, 0.45, '#b03a2a'); cyl(0.5, 0.72, -0.35, 0.45, 0.1, 0.45, '#b03a2a');
          cyl(0.15, 0.72, 0.55, 0.42, 0.1, 0.42, '#b03a2a'); cyl(-0.3, 0.72, -0.55, 0.42, 0.1, 0.42, '#b03a2a');
          box(0.4, 0.72, 0.1, 0.3, 0.08, 0.22, LEAF, 0, 0.5, 0); box(-0.5, 0.72, -0.2, 0.3, 0.08, 0.22, LEAF, 0, -0.4, 0);
        } else if (sub === 'donut') {
          cyl(0, 0.65, 0, 1.6, 0.55, 1.6, '#e8a860');
          cyl(0, 0.82, 0, 1.66, 0.28, 1.66, C.accent === '#3fa362' ? '#ff8fc0' : C.accent);
          cyl(0, 0.78, 0, 0.55, 0.62, 0.55, '#3a2c1c');
          var spc = ['#e5342b', '#2456c8', '#ffd83d', '#7a3fd4', '#f5f7fa', '#3fa362'];
          for (var spi3 = 0; spi3 < 8; spi3++) {
            var spa = spi3 * PI / 4;
            box(Math.cos(spa) * 0.62, 1.0, Math.sin(spa) * 0.62, 0.16, 0.08, 0.1, spc[spi3 % 6], 0, spa, 0);
          }
          cyl(0, 0.25, 0, 1.9, 0.14, 1.9, WHITE);
        } else if (sub === 'burger') {
          ball(0, 0.5, 0, 1.55, 0.55, 1.55, '#e8b45a');
          cyl(0, 0.82, 0, 1.5, 0.32, 1.5, '#7a4a2b');
          box(0, 1.02, 0, 1.55, 0.1, 1.55, '#ffb03a', 0, PI / 4, 0);
          cone(0, 1.08, 0, 1.85, 0.42, 1.85, '#6fc24a');
          cyl(0, 1.18, 0, 1.3, 0.14, 1.3, '#e5342b');
          ball(0, 1.38, 0, 1.5, 0.65, 1.5, '#f2c26a');
          ball(-0.35, 1.68, 0.2, 0.14, 0.1, 0.14, WHITE); ball(0.25, 1.7, -0.15, 0.14, 0.1, 0.14, WHITE); ball(0.05, 1.66, 0.45, 0.12, 0.09, 0.12, WHITE);
        } else if (sub === 'sushi') {
          box(0, 0.3, 0, 2.4, 0.18, 1.5, '#2b3440');
          for (var sui = 0; sui < 3; sui++) {
            var sx3 = -0.7 + sui * 0.7;
            cyl(sx3, 0.68, 0, 0.58, 0.55, 0.58, '#23301f');
            cyl(sx3, 0.98, 0, 0.5, 0.08, 0.5, WHITE);
            ball(sx3, 1.0, 0, 0.3, 0.18, 0.3, '#ff9a5a');
          }
        } else if (sub === 'pasta') {
          cyl(0, 0.35, 0, 2.3, 0.18, 2.3, WHITE);
          ball(0, 0.75, 0, 1.9, 0.8, 1.9, '#ffd83d');
          ball(-0.45, 1.15, 0.25, 0.42, 0.4, 0.42, '#8a5a34'); ball(0.4, 1.18, -0.2, 0.42, 0.4, 0.42, '#8a5a34'); ball(0.05, 1.22, 0.4, 0.4, 0.38, 0.4, '#8a5a34');
          box(0.7, 1.05, 0.5, 0.12, 0.9, 0.05, STEEL, 0, 0, -0.6);
        } else if (sub === 'cheese') {
          wedge(0, 0.95, 0, 2.1, 1.35, 1.4, '#ffcf3d');
          cyl(-0.45, 0.95, 0.72, 0.42, 0.1, 0.42, '#e0a81e', PI / 2, 0, 0);
          cyl(0.4, 1.2, 0.72, 0.3, 0.1, 0.3, '#e0a81e', PI / 2, 0, 0);
          cyl(0.1, 0.6, 0.72, 0.24, 0.1, 0.24, '#e0a81e', PI / 2, 0, 0);
        } else if (sub === 'egg') {
          cyl(0, 0.2, 0, 1.8, 0.4, 1.8, '#a8763e');
          for (var egi = 0; egi < 6; egi++) {
            var ega = egi * PI / 3;
            box(Math.cos(ega) * 0.75, 0.45, Math.sin(ega) * 0.75, 0.55, 0.1, 0.14, '#8a5f38', 0, -ega, 0.3);
          }
          ball(0, 0.95, 0, 1.15, 1.45, 1.15, WHITE);
        } else if (sub === 'carrot') {
          cone(0, 1.05, 0, 1.05, 1.9, 1.05, '#ff8c1a', PI, 0, 0);
          cone(-0.3, 2.3, 0, 0.3, 1.1, 0.3, LEAF, 0, 0, 0.35);
          cone(0, 2.45, 0.1, 0.32, 1.25, 0.32, '#46ad6d', 0, 0, 0.05);
          cone(0.3, 2.3, -0.1, 0.3, 1.1, 0.3, LEAF, 0, 0, -0.35);
        } else if (sub === 'pumpkin') {
          ball(0, 1.05, 0, 1.75, 1.4, 1.75, '#ff8c1a');
          ball(0, 1.05, 0, 1.82, 1.28, 1.15, '#f07d10');
          ball(0, 1.05, 0, 1.15, 1.3, 1.82, '#f07d10');
          cyl(0.15, 1.9, 0, 0.3, 0.6, 0.3, '#5d8a3a', 0, 0, -0.3);
        } else if (sub === 'melon') {
          ball(0, 1.05, 0, 1.6, 1.35, 1.6, C.main === '#e8542e' ? '#3fa362' : C.main);
          box(0, 1.05, 0.78, 0.4, 1.3, 0.08, '#2e7d46'); box(0, 1.05, -0.78, 0.4, 1.3, 0.08, '#2e7d46');
          box(0.78, 1.05, 0, 0.08, 1.3, 0.4, '#2e7d46'); box(-0.78, 1.05, 0, 0.08, 1.3, 0.4, '#2e7d46');
          cyl(0.1, 1.85, 0, 0.13, 0.5, 0.13, '#5d8a3a', 0, 0, -0.4);
        } else if (sub === 'potato') {
          ball(0, 1.0, 0, 1.45, 1.15, 1.2, C.main === '#e8542e' ? '#b08a5e' : C.main);
          ball(-0.35, 1.35, 0.5, 0.22, 0.18, 0.16, '#7a5a3d'); ball(0.4, 0.8, 0.55, 0.2, 0.16, 0.14, '#7a5a3d'); ball(0.1, 1.2, -0.55, 0.22, 0.18, 0.16, '#7a5a3d');
          cone(0, 1.85, 0, 0.3, 0.7, 0.3, '#8a6a45', 0, 0, 0.2);
        } else if (sub === 'tomato') {
          ball(0, 1.0, 0, 1.4, 1.25, 1.4, '#e5342b');
          cone(0, 1.75, 0, 1.0, 0.45, 1.0, LEAF);
          cyl(0, 2.05, 0, 0.14, 0.4, 0.14, '#2e7d46', 0, 0, -0.25);
        } else if (sub === 'candy') {
          cyl(0, 1.7, 0, 1.45, 0.32, 1.45, '#ff8fc0', PI / 2, 0, 0);
          cyl(0, 1.7, 0.14, 0.95, 0.3, 0.95, WHITE, PI / 2, 0, 0);
          cyl(0, 1.7, 0.2, 0.5, 0.28, 0.5, '#ff8fc0', PI / 2, 0, 0);
          cyl(0, 0.75, 0, 0.13, 1.5, 0.13, WHITE);
        } else if (sub === 'popcorn') {
          cone(0, 0.75, 0, 1.7, 1.5, 1.7, '#d84a35', PI, 0, 0);
          cyl(0, 1.5, 0, 1.68, 0.16, 1.68, WHITE);
          var popC = ['#fff6e0', '#ffe9a8', '#fff6e0', '#ffd83d'];
          for (var poi = 0; poi < 6; poi++) ball(-0.5 + (poi % 3) * 0.5, 1.65 + Math.floor(poi / 3) * 0.35, (poi % 2 ? 0.3 : -0.25), 0.5, 0.45, 0.5, popC[poi % 4]);
        } else if (sub === 'icecream') {
          cone(0, 0.95, 0, 1.35, 1.8, 1.35, '#e8b45a', PI, 0, 0);
          ball(0, 2.05, 0, 1.35, 1.15, 1.35, '#ff8fc0');
          ball(0.15, 2.75, 0.1, 0.85, 0.8, 0.85, WHITE);
          ball(-0.15, 3.3, 0, 0.3, 0.3, 0.3, '#e5342b');
          cyl(0.55, 2.6, -0.2, 0.14, 1.2, 0.14, '#c98d5a', 0, 0, -0.5);
        } else if (sub === 'apple') {
          ball(0, 1.05, 0, 1.3, 1.25, 1.3, C.main);
          ball(0, 1.0, 0, 1.36, 1.05, 0.95, C.main);
          cyl(0.08, 1.85, 0, 0.13, 0.55, 0.13, WOODD, 0, 0, -0.25);
          box(0.5, 1.95, 0, 0.65, 0.1, 0.4, LEAF, 0, 0, 0.5);
        } else { // generic food: fruit-like on a board
          ball(0, 1.0, 0, 1.35, 1.25, 1.35, C.main);
          cyl(0.08, 1.8, 0, 0.13, 0.5, 0.13, WOODD, 0, 0, -0.25);
          box(0, 0.28, 0, 2.1, 0.16, 1.6, WOODD);
        }
      }

      // playful trait extras shared by every object
      if (P.wings) {
        var wf3 = Math.sin(t * 8) * 0.35 + 0.15;
        box(-1.55, 1.35, -0.2, 2.4, 0.12, 1.0, C.accent, 0, 0.2, wf3);
        box(1.55, 1.35, -0.2, 2.4, 0.12, 1.0, C.accent, 0, -0.2, -wf3);
      }
      if (P.horns) {
        cone(-0.5, 2.35, 0.3, 0.28, 0.85, 0.28, '#e8e2d2', -0.3, 0, 0.35);
        cone(0.5, 2.35, 0.3, 0.28, 0.85, 0.28, '#e8e2d2', -0.3, 0, -0.35);
      }
      if (P.spikes) {
        for (var spi4 = 0; spi4 < 3; spi4++) cone(0, 2.3, 0.5 - spi4 * 0.5, 0.3, 0.7, 0.3, '#e8e2d2');
      }
      if (spec.glow) {
        ball(-0.6, 2.45, 0.3, 0.22, 0.22, 0.22, '#ffe9a8', 0, 0, 0, 0.8);
        ball(0.6, 2.6, -0.2, 0.18, 0.18, 0.18, '#ffe9a8', 0, 0, 0, 0.8);
      }
    };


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
      shrek: R.shrek, ben10: R.ben10, heatblast: R.heatblast, fourarms: R.fourarms,
      xlr8: R.xlr8, ghostfreak: R.ghostfreak, diamondhead: R.diamondhead,
      spiderman: R.spiderman, batman: R.batman, superman: R.superman, ironman: R.ironman,
      hulk: R.hulk, captainamerica: R.captainamerica, thor: R.thor, flash: R.flash,
      blackpanther: R.blackpanther, wolverine: R.wolverine, deadpool: R.deadpool,
      joker: R.joker, wonderwoman: R.wonderwoman, harrypotter: R.harrypotter, hermione: R.hermione,
      pikachu: R.pikachu, mario: R.mario, luigi: R.luigi, sonic: R.sonic, mickey: R.mickey,
      spongebob: R.spongebob, bugsbunny: R.bugsbunny, donaldduck: R.donaldduck,
      naruto: R.naruto, goku: R.goku, luffy: R.luffy, godzilla: R.godzilla, kingkong: R.gorilla,
      elsa: R.elsa, jacksparrow: R.jacksparrow, terminator: R.terminator,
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
      cloud: R.sky, star: R.sky, wood: R.rock, person: function () { R.humanoid({}); }, beast: null, prey: null, bird: null, flame: null, drop: null
    };

    function buildOne(nm, ent) {
      if (nm === 'bison') nm = 'buffalo';
      if (ent && ent.spec) { if (ent.spec.kind === 'object') R.objectSpec(ent.spec, ent); else R.creature(ent.spec, ent); return; }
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

    if (e.spec) {
      // Described being: the spec IS the model (name may have spaces).
      if (e.spec.kind === 'object') R.objectSpec(e.spec, e); else R.creature(e.spec, e);
    } else if (tokens.length >= 2) {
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
