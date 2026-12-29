/* ===========================================================================
 * share.js  —  Save a world to localStorage, and share it by link. A shared
 * world is encoded entirely in the URL hash so a friend opens their own copy
 * with zero backend and works offline.
 * ========================================================================= */
(function (global) {
  'use strict';

  var KEY = 'aigame_world_v1';

  function b64encode(str) {
    return btoa(unescape(encodeURIComponent(str)));
  }
  function b64decode(b64) {
    return decodeURIComponent(escape(atob(b64)));
  }

  function serialize(world) {
    return b64encode(JSON.stringify(world.serialize()));
  }
  function deserialize(b64) {
    try { return JSON.parse(b64decode(b64)); }
    catch (e) { return null; }
  }

  function saveLocal(world) {
    try { localStorage.setItem(KEY, serialize(world)); return true; }
    catch (e) { return false; }
  }
  function loadLocal() {
    try {
      var s = localStorage.getItem(KEY);
      if (!s) return null;
      return deserialize(s);
    } catch (e) { return null; }
  }

  function shareLink(world) {
    var data = encodeURIComponent(serialize(world));
    var base = location.origin + location.pathname;
    return base + '#w=' + data;
  }

  function readHash() {
    var h = location.hash || '';
    var m = h.match(/[#&]w=([^&]+)/);
    if (!m) return null;
    try { return deserialize(decodeURIComponent(m[1])); }
    catch (e) { return deserialize(m[1]); }
  }
  function clearHash() {
    if (location.hash) {
      history.replaceState(null, '', location.pathname + location.search);
    }
  }

  global.Game = global.Game || {};
  global.Game.Share = {
    saveLocal: saveLocal,
    loadLocal: loadLocal,
    shareLink: shareLink,
    readHash: readHash,
    clearHash: clearHash
  };
})(window);
