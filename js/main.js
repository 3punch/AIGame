/* ===========================================================================
 * main.js  —  Wires the god-command input to the 3D world, runs the loop,
 * handles save / share / reset / undo / clear, and the orbit camera
 * (drag to rotate, wheel/pinch to zoom, click a being to pluck it).
 * ========================================================================= */
(function (global) {
  'use strict';

  var Game = global.Game;

  document.addEventListener('DOMContentLoaded', function () {
    var canvas = document.getElementById('world');
    var input = document.getElementById('cmd');
    var hint = document.getElementById('hint');
    var toast = document.getElementById('toast');
    var help = document.getElementById('help');
    var legend = document.getElementById('legend');

    var Sound = Game.Sound || null;
    var world = new Game.World();
    var renderer = new Game.Renderer(canvas);

    // Load a shared world from the URL if present, else a locally saved one.
    var shared = Game.Share.readHash();
    if (shared && world.load(shared)) {
      Game.Share.clearHash();
      showToast('A world was shared with you. Poke at it.');
    } else {
      var saved = Game.Share.loadLocal();
      if (saved) world.load(saved);
    }

    buildLegend();
    updateHint();

    var btnSound = byId('btn-sound');
    if (btnSound && Sound) {
      btnSound.addEventListener('click', function () {
        Sound.resume();
        var m = Sound.setMuted(!Sound.muted);
        btnSound.textContent = m ? 'sound: off' : 'sound: on';
      });
    }

    // ---- input: speak a word into the void ----
    input.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') {
        var text = input.value.trim();
        if (!text) return;
        if (Sound) Sound.resume();
        var res = world.spawnWord(text);
        if (res && res.msg) showToast(res.msg);
        else if (res && res.fa) showToast('✦ ' + res.fa + '!');
        input.value = '';
        updateHint();
      } else if (ev.key === 'Escape') {
        input.blur();
      }
    });

    // ---- buttons ----
    byId('btn-clear').addEventListener('click', function () {
      world.clearAll();
      updateHint();
      showToast('World cleared.');
    });
    byId('btn-undo').addEventListener('click', function () {
      if (world.undo()) { updateHint(); showToast('Undid last act of creation.'); }
      else showToast('Nothing to undo.');
    });
    byId('btn-reset').addEventListener('click', function () {
      world = new Game.World();      // swap the active world (loop reads `world`)
      Game.Share.clearHash();
      updateHint();
      showToast('New world born. Type to create.');
    });
    byId('btn-save').addEventListener('click', function () {
      if (Game.Share.saveLocal(world)) showToast('World saved to this browser.');
      else showToast('Could not save (storage blocked).');
    });
    byId('btn-share').addEventListener('click', function () {
      var link = Game.Share.shareLink(world);
      copyText(link);
      showToast('Share link copied — send it to a friend.');
    });
    var btnView = byId('btn-view');
    if (btnView) btnView.addEventListener('click', function () {
      renderer.azimuth = 0.85; renderer.elevation = 0.62;
      renderer.radius = world.SIZE * 1.25;
      renderer.target.x = world.SIZE / 2; renderer.target.z = world.SIZE / 2;
      bumpInteract();
      showToast('Camera reset.');
    });
    byId('btn-help').addEventListener('click', function () {
      help.classList.toggle('hidden');
    });
    byId('help-close').addEventListener('click', function () {
      help.classList.add('hidden');
    });

    // ---- orbit camera: drag / wheel / pinch; click (no drag) plucks a being ----
    var pointers = new Map();
    var dragDist = 0, downTime = 0, pinchDist = 0;
    var lastInteract = 0;
    function bumpInteract() { lastInteract = performance.now(); }

    canvas.addEventListener('pointerdown', function (ev) {
      if (Sound) Sound.resume();
      canvas.setPointerCapture(ev.pointerId);
      pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (pointers.size === 1) {
        dragDist = 0; downTime = performance.now();
        canvas.classList.add('dragging');
      } else if (pointers.size === 2) {
        var pts = Array.from(pointers.values());
        pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
      bumpInteract();
    });
    canvas.addEventListener('pointermove', function (ev) {
      if (!pointers.has(ev.pointerId)) return;
      var prev = pointers.get(ev.pointerId);
      var dx = ev.clientX - prev.x, dy = ev.clientY - prev.y;
      pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (pointers.size === 1) {
        dragDist += Math.abs(dx) + Math.abs(dy);
        renderer.azimuth -= dx * 0.005;
        renderer.elevation = clampNum(renderer.elevation + dy * 0.0032, 0.14, 1.25);
      } else if (pointers.size === 2) {
        var pts = Array.from(pointers.values());
        var nd = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (pinchDist > 0 && nd > 0) {
          renderer.radius = clampNum(renderer.radius * (pinchDist / nd), 34, 340);
        }
        pinchDist = nd;
        dragDist += 10;
      }
      bumpInteract();
    });
    function endPointer(ev) {
      var wasSingle = pointers.size === 1;
      pointers.delete(ev.pointerId);
      if (pointers.size === 0) canvas.classList.remove('dragging');
      // a tap/click without dragging = god plucking a being
      if (wasSingle && dragDist < 7 && performance.now() - downTime < 500) {
        var rect = canvas.getBoundingClientRect();
        pickAt(ev.clientX - rect.left, ev.clientY - rect.top);
      }
      bumpInteract();
    }
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
    canvas.addEventListener('wheel', function (ev) {
      ev.preventDefault();
      renderer.radius = clampNum(renderer.radius * (ev.deltaY > 0 ? 1.09 : 0.92), 34, 340);
      bumpInteract();
    }, { passive: false });

    function pickAt(px, py) {
      // 1) nearest being by screen distance
      var best = null, bestD = 1e9;
      for (var i = 0; i < world.entities.length; i++) {
        var e = world.entities[i];
        var pr = renderer.project(e.x, e.y + 1.3, e.z);
        if (!pr) continue;
        var d = Math.hypot(pr.x - px, pr.y - py);
        var thresh = Math.max(38, 34 * (e.size || 1));
        if (d < thresh && d < bestD) { bestD = d; best = e; }
      }
      if (best) {
        best.dead = true;
        world.flashAt(best.x, best.y + 1.5, best.z, best.size * 2);
        updateHint();
        showToast('Plucked the ' + best.name + ' out of the world.');
        return;
      }
      // 2) ray-march to the terrain, remove whatever being is near that point
      var nx = (px - renderer.vw / 2) / renderer.focal;
      var ny = -((py - (renderer.vh / 2 - renderer.vh * 0.04)) / renderer.focal);
      var dir = normV([
        renderer.fwd[0] + renderer.right[0] * nx + renderer.up2[0] * ny,
        renderer.fwd[1] + renderer.right[1] * nx + renderer.up2[1] * ny,
        renderer.fwd[2] + renderer.right[2] * nx + renderer.up2[2] * ny
      ]);
      var o = renderer.camPos;
      for (var t = 1; t < 240; t += 1.2) {
        var x = o[0] + dir[0] * t, y = o[1] + dir[1] * t, z = o[2] + dir[2] * t;
        if (x < 0 || x > world.SIZE || z < 0 || z > world.SIZE) continue;
        if (y <= world.heightAt(x, z) + 0.3) {
          if (world.removeNear(x, z)) updateHint();
          break;
        }
      }
    }

    window.addEventListener('resize', function () { renderer.resize(); });

    // ---- animation loop (slow auto-orbit when idle) ----
    var last = performance.now();
    function frame(now) {
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (now - lastInteract > 4500) renderer.azimuth += dt * 0.045;
      world.tick(dt);
      if (Sound) {
        var qs = world.drainSounds();
        for (var si = 0; si < qs.length; si++) Sound.play(qs[si]);
        Sound.update(world);
      }
      renderer.draw(world, dt);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    // keep the counter honest while the world breathes on its own
    setInterval(updateHint, 1500);

    // ---- helpers ----
    function clampNum(v, a, b) { return v < a ? a : (v > b ? b : v); }
    function normV(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
    function updateHint() {
      var c = world.countFireWater();
      hint.textContent = world.entities.length + ' beings · ' + c.fire + ' fire · ' + c.water + ' water cells · ' + world.GW + '×' + world.GZ + world.weatherLabel();
    }
    function showToast(msg) {
      toast.textContent = msg;
      toast.classList.add('show');
      clearTimeout(showToast._t);
      showToast._t = setTimeout(function () { toast.classList.remove('show'); }, 2600);
    }
    function buildLegend() {
      var items = [
        ['fire', 'ember orange', 'spreads &amp; burns'],
        ['water', 'sea blue', 'flows &amp; floods low ground'],
        ['earth', 'stone grey', 'sits &amp; blocks'],
        ['air', 'violet', 'drifts above the ground']
      ];
      var html = '';
      items.forEach(function (it) {
        html += '<div class="leg-row"><span class="dot" style="background:' + colorOf(it[0]) + '"></span>' +
                '<b>' + it[0] + '</b> <span class="leg-sub">' + it[1] + '</span> — ' + it[2] + '</div>';
      });
      legend.innerHTML = html;
    }
    function colorOf(el) {
      return { fire: 'rgb(255,106,43)', water: 'rgb(46,168,224)', earth: 'rgb(138,143,156)', air: 'rgb(155,107,255)' }[el];
    }
    function byId(id) { return document.getElementById(id); }
    function copyText(t) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t).catch(function () { fallbackCopy(t); });
      } else fallbackCopy(t);
    }
    function fallbackCopy(t) {
      var ta = document.createElement('textarea');
      ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e) { /* clipboard unavailable */ }
      document.body.removeChild(ta);
    }
  });
})(window);
