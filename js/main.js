/* ===========================================================================
 * main.js  —  Wires the god-command input to the world, runs the loop, and
 * handles save / share / reset / undo / clear. No external dependencies.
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

    // ---- input: speak a word into the void ----
    input.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') {
        var text = input.value.trim();
        if (!text) return;
        world.spawnWord(text);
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
    byId('btn-help').addEventListener('click', function () {
      help.classList.toggle('hidden');
    });
    byId('help-close').addEventListener('click', function () {
      help.classList.add('hidden');
    });

    // ---- click a being to remove it (god plucking) ----
    canvas.addEventListener('click', function (ev) {
      var rect = canvas.getBoundingClientRect();
      var w = renderer.screenToWorld(ev.clientX - rect.left, ev.clientY - rect.top);
      if (world.removeAt(w.x, w.y)) updateHint();
    });

    window.addEventListener('resize', function () { renderer.resize(); });

    // ---- animation loop ----
    var last = performance.now();
    function frame(now) {
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      world.tick(dt);
      renderer.draw(world, dt);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    // keep the counter honest while the world breathes on its own
    setInterval(updateHint, 1500);

    // ---- helpers ----
    function updateHint() {
      hint.textContent = world.entities.length + ' beings · ' + countMaterial() + ' fire/water cells';
    }
    function countMaterial() {
      var c = 0, m = world.mat;
      for (var i = 0; i < m.length; i++) if (m[i] !== 0) c++;
      return c;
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
        ['water', 'sea teal', 'flows &amp; floods low ground'],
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
      return { fire: 'rgb(255,106,43)', water: 'rgb(31,200,192)', earth: 'rgb(138,143,156)', air: 'rgb(155,107,255)' }[el];
    }
    function byId(id) { return document.getElementById(id); }
    function copyText(t) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t).catch(fallbackCopy);
      } else fallbackCopy(t);
    }
    function fallbackCopy(t) {
      var ta = document.createElement('textarea');
      ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
    }
  });
})(window);
