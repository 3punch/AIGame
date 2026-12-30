'use strict';
/* ========================================================================
 * coverage-probe.js — how much of the real English vocabulary does the
 * describer meaningfully recognise, and how many DISTINCT creatures does
 * it produce? Manual probe (not part of the 100-suite chaos loop).
 *
 *   node tests/coverage-probe.js [path-to-words_alpha.txt]
 *
 * Wordlist defaults: $WORDS, ./words_alpha.txt, /tmp/english-words/words_alpha.txt
 * Every 10th word is sampled (~37k of 370k). "Meaningfully recognised" is
 * proxied by stability: a fragment-based plan/palette survives a filler
 * token ('the <w>'), while a seeded-procedural creature re-rolls.
 * ======================================================================== */
const fs = require('fs');

global.window = globalThis;
global.devicePixelRatio = 1;
global.innerWidth = 1100; global.innerHeight = 700;
global.location = { origin: 'http://localhost', pathname: '/', hash: '', search: '' };
global.history = { replaceState: function () {} };
const store = new Map();
global.localStorage = {
  getItem: function (k) { return store.has(k) ? store.get(k) : null; },
  setItem: function (k, v) { store.set(k, String(v)); },
  removeItem: function (k) { store.delete(k); }
};
eval(fs.readFileSync(__dirname + '/../js/vocab.js', 'utf8'));
const V = global.Vocab;

const sig = (d) => { const s = d.spec; return [s.plan, s.colors.main, s.colors.belly, s.heads, s.horns, s.eyes, s.wings, s.tail, s.crest, s.spikes, s.mane, s.shell, s.scales, s.stripes, s.antlers, s.antennae, s.fangs, s.tusks, s.beak, s.trunk, s.glow, s.predator, s.legs, d.size, d.elements.join('+')].join('|'); };

const candidates = [process.argv[2], process.env.WORDS, __dirname + '/../words_alpha.txt',
                    '/tmp/english-words/words_alpha.txt'].filter(Boolean);
const path = candidates.find(c => { try { fs.accessSync(c); return true; } catch (e) { return false; } });
if (!path) {
  console.log('No wordlist found (looked for $WORDS, ./words_alpha.txt, /tmp/english-words/words_alpha.txt).');
  console.log('Clone one: git clone --depth 1 https://github.com/dwyl/english-words /tmp/english-words');
  process.exit(0);
}

const words = fs.readFileSync(path, 'utf8').split('\n').filter(Boolean);
const t0 = Date.now();
let sampled = 0, described = 0, stable = 0;
const seen = new Set();
const planCounts = {};
for (let i = 0; i < words.length; i += 10) {
  const w = words[i].trim();
  if (!w) continue;
  sampled++;
  const d = V.describe(w);
  if (!d) continue;
  described++;
  seen.add(sig(d));
  planCounts[d.spec.plan] = (planCounts[d.spec.plan] || 0) + 1;
  const d2 = V.describe('the ' + w);
  if (d2 && d2.spec.plan === d.spec.plan && d2.spec.colors.main === d.spec.colors.main) stable++;
}
const secs = ((Date.now() - t0) / 1000).toFixed(1);
console.log('wordlist: ' + path + ' (' + words.length + ' words, sampled every 10th)');
console.log('described: ' + described + '/' + sampled + ' (' + (100 * described / sampled).toFixed(1) + '%) in ' + secs + 's');
console.log('meaningfully recognised (stable under filler): ' + stable + ' (' + (100 * stable / sampled).toFixed(1) + '%)');
console.log('distinct creature signatures in sample: ' + seen.size + ' -> extrapolated ~' + Math.round(seen.size * 10 / 1000) + 'k over the full list');
console.log('plan distribution:', Object.keys(planCounts).sort().map(p => p + '=' + planCounts[p]).join(', '));

// Curated ground truth: real animals must land on the right body plan.
const TRUTH = {
  elephant:'quadruped', giraffe:'quadruped', kangaroo:'quadruped', koala:'quadruped', panda:'quadruped',
  zebra:'quadruped', lion:'quadruped', tiger:'quadruped', wolf:'quadruped', horse:'quadruped',
  penguin:'bird', ostrich:'bird', peacock:'bird', flamingo:'bird', toucan:'bird', owl:'bird', eagle:'bird',
  shark:'fish', dolphin:'fish', whale:'fish', seahorse:'fish', tuna:'fish', clownfish:'fish',
  cobra:'serpent', python:'serpent', rattlesnake:'serpent', chameleon:'serpent',
  scorpion:'insect', dragonfly:'insect', butterfly:'insect', tarantula:'insect', crab:'insect', lobster:'insect',
  jellyfish:'blob', octopus:'blob', squid:'blob', slime:'blob'
};
let okN = 0, tot = 0;
for (const w in TRUTH) {
  tot++;
  const d = V.describe(w);
  if (d && d.spec.plan === TRUTH[w]) okN++;
  else console.log('  MISS ' + w + ': got ' + (d && d.spec.plan) + ', want ' + TRUTH[w]);
}
console.log('curated animals on correct plan: ' + okN + '/' + tot);
