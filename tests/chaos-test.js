'use strict';
/* ===========================================================================
 * chaos-test.js — randomised stress/fuzz harness for AIGame (Node only).
 *
 * Run:  node tests/chaos-test.js            (until 100 consecutive green suites)
 *       node tests/chaos-test.js --quick    (a single suite, for timing)
 *
 * Each suite is seeded (reproducible failures) and hammers every layer:
 * vocabulary resolution (typos, mutations, invented words, mixed scripts),
 * describe() spec invariants, model building under extreme animation state,
 * a chaotic world (spawns, fusions, quakes, weather, map growth, 1500 ticks
 * with invariant checks, save/share round-trips mid-chaos), the renderer at
 * random cameras/weather, plus undo/clear/removeNear and garbage inputs.
 * The loop runs until 100 consecutive suites pass with zero failures.
 * ========================================================================= */
const fs = require('fs');
const path = require('path');

// --- browser-environment stubs (before evaluating the game scripts) -------
global.window = globalThis;
global.devicePixelRatio = 1;
global.innerWidth = 1100;
global.innerHeight = 700;
global.location = { origin: 'http://localhost', pathname: '/', hash: '', search: '' };
global.history = { replaceState: function () {} };
const store = new Map();
global.localStorage = {
  getItem: function (k) { return store.has(k) ? store.get(k) : null; },
  setItem: function (k, v) { store.set(k, String(v)); },
  removeItem: function (k) { store.delete(k); }
};

function makeCtx() {
  const grad = { addColorStop: function () {} };
  const noop = function () {};
  return {
    createLinearGradient: function () { return grad; },
    createRadialGradient: function () { return grad; },
    measureText: function () { return { width: 0 }; },
    fillRect: noop, beginPath: noop, arc: noop, ellipse: noop, fill: noop, stroke: noop,
    moveTo: noop, lineTo: noop, closePath: noop, save: noop, restore: noop,
    translate: noop, rotate: noop, scale: noop, setTransform: noop,
    rect: noop, quadraticCurveTo: noop, bezierCurveTo: noop, fillText: noop,
    strokeText: noop, clip: noop, clearRect: noop
  };
}

const ROOT = path.join(__dirname, '..');
for (const f of ['js/vocab.js', 'js/models.js', 'js/share.js', 'js/world.js', 'js/render.js', 'js/sound.js']) {
  eval(fs.readFileSync(path.join(ROOT, f), 'utf8'));
}
const V = global.Vocab, M = global.Game.Models, W = global.Game.World, Share = global.Game.Share;

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const KNOWN = [
  'duck', 'wolf', 'dragon', 'whale', 'tree', 'stone', 'bird', 'fire', 'water', 'horse',
  'cat', 'dog', 'elephant', 'shark', 'owl', 'snake', 'spider', 'penguin', 'car', 'train',
  'house', 'castle', 'volcano', 'island', 'bridge', 'giraffe', 'rabbit', 'deer', 'lion',
  'اردک', 'گرگ', 'اژدها', 'اسب', 'گربه', 'سگ', 'ماهی', 'درخت', 'سنگ', 'پرنده', 'آتش', 'آب',
  'فیل', 'خرگوش', 'شیر', 'ببر', 'لاکپشت', 'تمساح', 'ماشین', 'خانه', 'قلعه', 'آتشفشان', 'جزیره',
  'zebra', 'crocodile', 'phoenix', 'kraken', 'octopus', 'butterfly', 'dragonfly', 'peacock',
  'unicorn', 'pegasus', 'walrus', 'mammoth', 'kangaroo', 'koala', 'panda', 'goat', 'sheep',
  'زرافه', 'پنگوئن', 'اختاپوس', 'سیمرغ', 'ققنوس', 'لاک‌پشت', 'اسب دریایی', 'عروس دریایی',
  'شرک', 'بن تن', 'مرد عنکبوتی', 'هری پاتر', 'پیکاچو', 'ماریو', 'سونیک', 'باب اسفنجی', 'گودزیلا',
  'هالک', 'بتمن', 'سوپرمن', 'مرد آهنی', 'ثور', 'لوفی', 'گوکو', 'ناروتو', 'السا', 'جوکر'
];
const ENV_WORDS = [
  'زلزله', 'زلزله قوی', 'باران', 'برف', 'طوفان', 'باد', 'مه', 'سیل', 'شب', 'روز',
  'نقشه بزرگ', 'earthquake', 'rain', 'snow', 'storm', 'night', 'day', 'fog', 'wind', 'flood', 'bigger map'
];
const FRAGMENTS = [
  'horn', 'wing', 'tail', 'golden', 'fire', 'ice', 'giant', 'tiny', 'three', 'شاخ', 'بال', 'دم',
  'طلایی', 'آتشین', 'یخی', 'غول', 'سه', 'آبی', 'سبز', 'قرمز', 'crown', 'تاج', 'sword', 'شمشیر',
  'armored', 'crystal', 'shadow', 'کریستالی'
];
const SYLLABLES = ['ba', 'kor', 'zu', 'mi', 'thar', 'vi', 'lo', 'grim', 'ax', 'oon', 'pel', 'dra', 'gus', 'mir', 'tha', 'zor', 'qu', 'ib', 'sol', 'un'];
const LOCOS = ['grounded', 'flying', 'flowing', 'static', 'rising'];
const PLANS = ['quadruped', 'bird', 'fish', 'serpent', 'insect', 'humanoid', 'blob'];
const HEX6 = /^#[0-9a-f]{6}$/i;

function mutate(rng, w) {
  const chars = Array.from(w);
  if (chars.length < 3) return w;
  const op = Math.floor(rng() * 4);
  const i = Math.floor(rng() * chars.length);
  if (op === 0) chars.splice(i, 1);                                    // delete
  else if (op === 1 && i + 1 < chars.length) { const t = chars[i]; chars[i] = chars[i + 1]; chars[i + 1] = t; } // swap
  else if (op === 2) chars.splice(i, 0, chars[i]);                     // duplicate
  else chars[i] = chars[i + (rng() < 0.5 ? 1 : -1)] || chars[i];       // replace with neighbour
  return chars.join('');
}
function invented(rng) {
  const n = 2 + Math.floor(rng() * 3);
  let s = '';
  for (let i = 0; i < n; i++) s += SYLLABLES[Math.floor(rng() * SYLLABLES.length)];
  return s;
}
function randWord(rng) {
  const r = rng();
  const base = KNOWN[Math.floor(rng() * KNOWN.length)];
  if (r < 0.3) return base;
  if (r < 0.48) return mutate(rng, base);
  if (r < 0.63) return base + ' ' + FRAGMENTS[Math.floor(rng() * FRAGMENTS.length)];
  if (r < 0.73) return FRAGMENTS[Math.floor(rng() * FRAGMENTS.length)] + ' ' + base;
  if (r < 0.88) return invented(rng);
  // raw garbage: mixed scripts, digits, punctuation
  let s = '';
  const pools = ['abcxyz', 'سلامدنیا', '0123456789', ' !@#$%', ''];
  for (let i = 0; i < 1 + Math.floor(rng() * 14); i++) {
    const p = pools[Math.floor(rng() * pools.length)];
    if (p) s += p[Math.floor(rng() * p.length)];
  }
  return s;
}

function runSuite(seed) {
  const rng = mulberry32(seed);
  const fails = [];
  let checks = 0;
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const ri = (n) => Math.floor(rng() * n);
  function ok(cond, label) { checks++; if (!cond) fails.push(label); }
  function noThrow(fn, label) { checks++; try { return fn(); } catch (e) { fails.push(label + ' THREW: ' + e.message); return undefined; } }
  function bundleInvariants(t, label) {
    if (!t) { ok(true, label); return; }
    ok(typeof t.name === 'string' && t.name.length > 0, label + ': name');
    ok(Number.isFinite(t.size), label + ': size finite');
    ok(LOCOS.indexOf(t.locomotion) >= 0, label + ': locomotion ' + t.locomotion);
    ok(Array.isArray(t.elements), label + ': elements array');
  }
  function specInvariants(d, label) {
    if (!d) { ok(false, label + ': describe returned null'); return; }
    ok(PLANS.indexOf(d.spec.plan) >= 0, label + ': plan ' + d.spec.plan);
    ok(HEX6.test(d.spec.colors.main) && HEX6.test(d.spec.colors.belly) && HEX6.test(d.spec.colors.dark) && HEX6.test(d.spec.colors.accent), label + ': colors hex');
    ok(Number.isFinite(d.size) && d.size >= 0.3 && d.size <= 3.0, label + ': size range ' + d.size);
    ok(d.spec.heads >= 1 && d.spec.heads <= 3, label + ': heads ' + d.spec.heads);
    ok(d.spec.eyes >= 1 && d.spec.eyes <= 6, label + ': eyes ' + d.spec.eyes);
    ok(d.spec.horns >= 0 && d.spec.horns <= 4, label + ': horns ' + d.spec.horns);
  }

  // A) resolution fuzz
  for (let i = 0; i < 90; i++) {
    const inp = randWord(rng);
    const t = noThrow(() => V.get(inp), 'get(' + JSON.stringify(inp) + ')');
    if (t !== undefined) bundleInvariants(t, 'get(' + JSON.stringify(inp) + ')');
    const ph = noThrow(() => V.resolvePhrase(inp), 'resolvePhrase(' + JSON.stringify(inp) + ')');
    if (ph) bundleInvariants(ph, 'phrase(' + JSON.stringify(inp) + ')');
    const d = noThrow(() => V.describe(inp), 'describe(' + JSON.stringify(inp) + ')');
    if (d) specInvariants(d, 'describe(' + JSON.stringify(inp) + ')');
    if (i % 9 === 0) { // determinism spot check
      const d2 = V.describe(inp);
      ok(JSON.stringify(d && d.spec) === JSON.stringify(d2 && d2.spec), 'describe deterministic: ' + JSON.stringify(inp));
    }
  }

  // A2) lexicon coverage — the describer must MEANINGFULLY recognise the
  // expanded EN/FA creature vocabulary (body plan + signature traits), and
  // fragment combinations must produce a dense space of distinct beings.
  const PLAN_CHECKS = [
    ['giraffe','quadruped'],['elephant','quadruped'],['zebra','quadruped'],['kangaroo','quadruped'],
    ['koala','quadruped'],['panda','quadruped'],['walrus','quadruped'],['mammoth','quadruped'],
    ['crocodile','quadruped'],['alligator','quadruped'],['frog','quadruped'],['toad','quadruped'],
    ['fox','quadruped'],['firefox','quadruped'],['stegosaurus','quadruped'],['unicorn','quadruped'],
    ['pegasus','quadruped'],['hydroserpent','serpent'],
    ['penguin','bird'],['ostrich','bird'],['peacock','bird'],['flamingo','bird'],['toucan','bird'],
    ['owl','bird'],['eagle','bird'],['phoenix','bird'],['pterodactyl','bird'],['simurgh','bird'],
    ['shark','fish'],['dolphin','fish'],['whale','fish'],['seahorse','fish'],['tuna','fish'],
    ['clownfish','fish'],['orca','fish'],['narwhal','fish'],['leviathan','fish'],
    ['cobra','serpent'],['python','serpent'],['rattlesnake','serpent'],['chameleon','serpent'],
    ['scorpion','insect'],['dragonfly','insect'],['butterfly','insect'],['tarantula','insect'],
    ['ladybug','insect'],['crab','insect'],['lobster','insect'],['shrimp','insect'],['caterpillar','insect'],
    ['mermaid','humanoid'],['werewolf','humanoid'],['golem','humanoid'],['vampire','humanoid'],
    ['ghost','humanoid'],['fairy','humanoid'],['robot','humanoid'],
    ['kraken','blob'],['octopus','blob'],['squid','blob'],['jellyfish','blob'],['slime','blob'],['amoeba','blob'],
    ['زرافه','quadruped'],['فیل','quadruped'],['خرگوش','quadruped'],['گرگ','quadruped'],['ببر','quadruped'],
    ['تمساح','quadruped'],['لاک‌پشت','quadruped'],['روباه','quadruped'],
    ['پنگوئن','bird'],['اردک','bird'],['عقاب','bird'],['جغد','bird'],['طاووس','bird'],['سیمرغ','bird'],['ققنوس','bird'],
    ['کوسه','fish'],['ماهی','fish'],['دلفین','fish'],['نهنگ','fish'],['اسب دریایی','fish'],
    ['مار','serpent'],['افعی','serpent'],
    ['عقرب','insect'],['عنکبوت','insect'],['سوسک','insect'],['پروانه','insect'],['مورچه','insect'],
    ['اختاپوس','blob'],['عروس دریایی','blob'],
    ['غول','humanoid'],['انسان','humanoid'],['ربات','humanoid']
  ];
  for (const [w, want] of PLAN_CHECKS) {
    const d = noThrow(() => V.describe(w), 'plan describe ' + w);
    ok(d && d.spec.plan === want, 'plan ' + w + ' = ' + want + ' (got ' + (d && d.spec.plan) + ')');
  }
  const TRAIT_CHECKS = [
    ['giraffe','scales',true],['zebra','stripes',true],['elephant','trunk',true],
    ['phoenix','glow',true],['walrus','tusks',true],['mammoth','trunk',true],['mammoth','tusks',true],
    ['crocodile','fangs',true],['crocodile','spikes',true],['peacock','crest',true],
    ['طاووس','crest',true],['platypus','beak',true],['armadillo','shell',true],['turtle','shell',true],
    ['scorpion','tail','sting'],['rattlesnake','tail','sting'],['sparkling beetle','glow',true],
    ['striped cat','stripes',true]
  ];
  for (const [w, key, want] of TRAIT_CHECKS) {
    const d = V.describe(w);
    const got = d && d.spec[key];
    ok(want === true ? !!got : got === want, 'trait ' + w + '.' + key + ' (got ' + got + ')');
  }
  ok(V.describe('unicorn').spec.horns === 1, 'unicorn exactly 1 horn');
  ok(V.describe('سه سر اژدها').spec.heads === 3, 'سه سر اژدها heads=3');
  ok(V.describe('three headed dragon').spec.heads === 3, 'three headed dragon heads=3');
  ok(V.describe('hydroserpent').elements.indexOf('water') >= 0, 'hydro- element recognised');
  // distinctness: seeded fragment combinations -> distinct creature signatures
  {
    const PPOOL = ['dragon','horse','bird','fish','snake','bee','robot','slime','wolf','owl','shark','spider','frog','turtle','fox','bear','duck','whale','goat','crab','giraffe','phoenix','unicorn','octopus'];
    const CPOOL = ['red','blue','golden','crimson','teal','قرمز','آبی','طلایی','فیروزه‌ای','purple','pink','silver'];
    const SPOOL = ['giant','tiny','big','small','غول','ریز','mega','nano','colossal'];
    const TPOLL = ['horn','wing','tail','mane','spikes','claw','fang','شاخ','بال','دم','یال','crest'];
    const EPOOL = ['fire','ice','storm','shadow','آتشین','یخی','کریستالی','electric'];
    const NPOOL = ['three','two','one','سه','دو'];
    const sig = (d) => { const s = d.spec; return [s.plan, s.colors.main, s.colors.belly, s.heads, s.horns, s.eyes, s.wings, s.tail, s.crest, s.spikes, s.mane, s.shell, s.scales, s.stripes, s.antlers, s.antennae, s.fangs, s.tusks, s.beak, s.trunk, s.glow, s.predator, s.legs, d.size, d.elements.join('+')].join('|'); };
    const seen = new Set();
    const N = 1200;
    for (let i = 0; i < N; i++) {
      const toks = [pick(PPOOL)];
      if (rng() < 0.7) toks.push(pick(CPOOL));
      if (rng() < 0.5) toks.push(pick(SPOOL));
      if (rng() < 0.6) toks.push(pick(TPOLL));
      if (rng() < 0.35) toks.push(pick(EPOOL));
      if (rng() < 0.25) toks.push(pick(NPOOL));
      const d = V.describe(toks.join(' '));
      if (d) seen.add(sig(d));
    }
    ok(seen.size >= 1000, 'distinct combined creatures dense: ' + seen.size + '/' + N);
  }


  // A3) objects & events: compositional describers, builders, world arbitration
  {
    const OBJS = ['car','bus','truck','bicycle','motorcycle','train','tram','airplane','jet','helicopter','rocket',
      'boat','ship','submarine','chair','armchair','throne','table','desk','bed','sofa','shelf','wardrobe','house',
      'castle','tower','tent','church','mosque','barn','bridge','lighthouse','treehouse','hammer','axe','shovel',
      'pickaxe','saw','wrench','drill','broom','scissors','sword','shield','spear','bow','cannon','bomb','chest',
      'barrel','bottle','kettle','bucket','basket','backpack','suitcase','cage','guitar','violin','piano','drum',
      'trumpet','flute','harp','umbrella','ladder','stairs','swing','fence','gate','statue','fountain','lamp',
      'candle','clock','gear','wheel','magnet','kite','flag','key','mirror','book','carpet','planet','star','moon',
      'banana','grapes','strawberry','cherry','pineapple','bread','cake','pizza','donut','burger','cheese','carrot',
      'pumpkin','apple','ماشین','قطار','صندلی','هواپیما','شمشیر','چکش','قایق','کشتی'];
    for (const w of OBJS) {
      const d = noThrow(() => V.describeObject(w), 'describeObject ' + w);
      ok(!!d && d.spec && d.spec.kind === 'object' && !!d.spec.arch && !!d.spec.sub, 'object spec: ' + w);
      if (!d) continue;
      bundleInvariants(d, 'object ' + w);
      const ent = { name: d.name, size: d.size * (0.3 + rng() * 2.2), locomotion: d.locomotion, elements: d.elements,
        glyph: d.glyph, color: d.color, spec: d.spec, animT: rng() * 1000, gait: 0, moving: false, settled: false };
      const parts = noThrow(() => M.build(ent), 'build object ' + w);
      if (parts) ok(parts.length > 0 && parts.every(p => p.p.every(Number.isFinite) && p.d.every(Number.isFinite) && HEX6.test(p.c)), 'object build sane: ' + w);
    }
    const phrases = [['red sports car', 'vehicle'], ['fire truck', 'truck'], ['wooden throne', 'throne'],
      ['glass bottle', 'bottle'], ['golden key', 'key'], ['ماشین قرمز', 'vehicle'], ['صندلی چوبی', 'chair']];
    for (const [ph, want] of phrases) {
      const d = noThrow(() => V.describeObject(ph), 'object phrase ' + ph);
      ok(!!d && (d.spec.sub === want || d.spec.arch === want), 'object phrase: ' + ph);
    }
    const ft = V.describeObject('fire truck');
    ok(!!ft && ft.elements.indexOf('fire') >= 0, 'fire truck carries fire element');
    ok(V.describeObject('xqzvbn') === null && V.describeObject('dragon') === null, 'object describer rejects non-objects');

    const EVS = ['fireworks','meteor','eclipse','aurora','party','tornado','tsunami','lightning','explosion',
      'eruption','rainbow','hail','wildfire','drought','انفجار','آتشبازی','شهاب','کسوف','شفق','جشن','گردباد','سونامی','رعدوبرق','تگرگ','رنگینکمان'];
    for (const w of EVS) {
      const e = noThrow(() => V.describeEvent(w), 'describeEvent ' + w);
      ok(!!e && typeof e.kind === 'string' && e.intensity >= 0.5 && e.intensity <= 2.2, 'event spec: ' + w);
    }
    ok(V.describeEvent('انفجار شدید').intensity > 1.2, 'شدید intensifies event');
    ok(V.describeEvent('light rain').kind === 'rain' && V.describeEvent('light rain').intensity < 1, 'light softens event');
    ok(V.describeEvent('dragon') === null, 'event describer rejects creatures');

    const wo = new W(seed ^ 0x5eed);
    const oc = noThrow(() => wo.spawnWord('red car'), 'spawn red car');
    ok(!!oc && oc.spec && oc.spec.kind === 'object' && oc.locomotion === 'static', 'world spawns object');
    wo.spawnWord('fire truck'); wo.spawnWord('ماشین قرمز'); wo.spawnWord('wooden throne'); wo.spawnWord('pizza');
    const ev1 = noThrow(() => wo.spawnWord('fireworks'), 'spawn fireworks');
    ok(!!ev1 && ev1.env === 'event:fireworks' && typeof ev1.msg === 'string', 'world fires event');
    const nBefore = wo.entities.length;
    const ev2 = noThrow(() => wo.spawnWord('party'), 'spawn party');
    ok(!!ev2 && wo.entities.length >= nBefore, 'party guests in world');
    noThrow(() => wo.spawnWord('rainbow'), 'spawn rainbow');
    ok(wo.rainbowT > 0, 'rainbow sky state on');
    noThrow(() => wo.spawnWord('volcano'), 'spawn volcano');
    ok(wo.entities.some(x => x.name === 'volcano'), 'volcano preset still spawns');
    noThrow(() => wo.spawnWord('meteor'), 'spawn meteor');
    noThrow(() => wo.spawnWord('eruption'), 'spawn eruption');
    noThrow(() => wo.spawnWord('tornado'), 'spawn tornado');
    noThrow(() => wo.spawnWord('انفجار شدید'), 'spawn انفجار شدید');
    for (let i = 0; i < 600; i++) wo.tick(1 / 60);
    ok(wo.fxQueue.length === 0, 'event queue drained');
    ok(wo.entities.every(x => isFinite(x.x) && isFinite(x.y) && isFinite(x.z) && x.x >= 0 && x.x <= wo.SIZE && x.z >= 0 && x.z <= wo.SIZE), 'post-event entities sane');
    const wo2 = new W(seed ^ 0x1234);
    ok(noThrow(() => wo2.load(JSON.parse(JSON.stringify(wo.serialize()))), 'object world reload') === true, 'object world reloads');
    ok(wo2.entities.some(x => x.spec && x.spec.kind === 'object'), 'objects persist through save');
    ok(noThrow(() => wo.undo(), 'undo event') === true, 'event undoable');
  }

  // A4) sound cues: the world narrates, Sound performs (silent no-op headless)
  {
    const Snd = global.Game.Sound;
    ok(!!Snd && typeof Snd.play === 'function' && typeof Snd.update === 'function' && typeof Snd.setMuted === 'function', 'Sound module loaded');
    ok(noThrow(() => { Snd.play('boom'); Snd.play('bogus'); Snd.update(new W(1)); Snd.setMuted(true); Snd.resume(); Snd.play('pop'); Snd.setMuted(false); return true; }, 'Sound calls headless') === true, 'Sound headless no-throw');
    const ws = new W(seed ^ 0x50);
    ws.drainSounds();
    noThrow(() => ws.spawnWord('انفجار'), 'cue explosion');
    ok(ws.soundQueue.indexOf('boom') >= 0, 'explosion cues boom');
    const drained = ws.drainSounds();
    ok(Array.isArray(drained) && ws.soundQueue.length === 0, 'drainSounds empties queue');
    noThrow(() => ws.spawnWord('زلزله'), 'cue quake');
    ok(ws.soundQueue.indexOf('rumble') >= 0, 'quake cues rumble');
    ws.drainSounds();
    noThrow(() => ws.spawnWord('duck'), 'cue duck spawn');
    ok(ws.soundQueue.indexOf('pop') >= 0, 'spawn cues pop');
    ws.tornadoT = 5; ws.rainbowT = 5; ws.eclipseT = 5; ws.hailT = 5; ws.auroraT = 5;
    const lbl = ws.weatherLabel();
    ok(lbl.indexOf('tornado') >= 0 && lbl.indexOf('rainbow') >= 0 && lbl.indexOf('eclipse') >= 0 && lbl.indexOf('aurora') >= 0 && lbl.indexOf('hailing') >= 0, 'weatherLabel sky states: ' + lbl);
  }

  // B) model builds under random/extreme animation state
  for (let i = 0; i < 60; i++) {
    const src = rng();
    let ent;
    if (src < 0.35) {
      const t = V.get(pick(KNOWN));
      ent = { name: t.name, size: t.size, locomotion: t.locomotion, elements: t.elements, glyph: t.glyph, color: t.color, fa: t.fa, spec: t.spec || null };
    } else if (src < 0.6) {
      const d = V.describe(randWord(rng));
      if (!d) continue; // punctuation-only garbage: describe() legitimately nulls
      ent = { name: d.name, size: d.size, locomotion: d.locomotion, elements: d.elements, glyph: d.glyph, color: d.color, spec: d.spec };
    } else if (src < 0.8) {
      const a = V.get(pick(KNOWN)), b = V.get(pick(KNOWN));
      const f = V.merge(a, b);
      ent = { name: f.name, size: f.size, locomotion: f.locomotion, elements: f.elements, glyph: f.glyph, color: f.color, spec: null };
    } else {
      const d = V.describe(pick(KNOWN) + ' ' + pick(FRAGMENTS));
      if (!d) continue;
      ent = { name: d.name, size: d.size, locomotion: d.locomotion, elements: d.elements, glyph: d.glyph, color: d.color, spec: d.spec };
    }
    ent.animT = rng() * 10000 - 5000;
    ent.gait = rng() * 4000 - 2000;
    ent.moving = rng() < 0.5;
    ent.settled = rng() < 0.25;
    ent.size = ent.size * (0.2 + rng() * 2.4);
    const parts = noThrow(() => M.build(ent), 'build ' + ent.name);
    if (parts) {
      ok(parts.length > 0 && parts.length < 400, 'build ' + ent.name + ': part count ' + parts.length);
      ok(parts.every(p => p.p.every(Number.isFinite) && p.d.every(Number.isFinite)), 'build ' + ent.name + ': finite parts');
      ok(parts.every(p => HEX6.test(p.c)), 'build ' + ent.name + ': hex colors');
    }
  }

  // C) chaotic world: spawns, ticks, mid-chaos save/load, growth
  const world = new W(rng() * 0xffffffff);
  const spawnCmd = () => {
    const r = rng();
    if (r < 0.34) return pick(KNOWN);
    if (r < 0.48) return pick(ENV_WORDS);
    if (r < 0.62) return pick(KNOWN) + ' ' + pick(FRAGMENTS);
    if (r < 0.74) return pick(KNOWN) + ' ' + pick(KNOWN);
    if (r < 0.86) return invented(rng);
    return randWord(rng);
  };
  for (let i = 0; i < 110; i++) noThrow(() => world.spawnWord(spawnCmd()), 'spawnWord in chaos');
  function worldInvariants(w, label) {
    ok(w.heights.every(Number.isFinite), label + ': heights finite');
    ok(Number.isFinite(w.peak.h) && Number.isFinite(w.basin.x), label + ': peak/basin finite');
    let badPos = 0, badDead = 0;
    for (const e of w.entities) {
      if (!Number.isFinite(e.x) || !Number.isFinite(e.y) || !Number.isFinite(e.z)) badPos++;
      else if (e.x < 0 || e.x > w.SIZE || e.z < 0 || e.z > w.SIZE) badPos++;
      if (e.dead) badDead++;
    }
    ok(badPos === 0, label + ': entity positions bad=' + badPos);
    ok(badDead === 0, label + ': dead entities lingering=' + badDead);
    ok(w.particles.length <= 520, label + ': particles cap ' + w.particles.length);
    let badWater = 0;
    for (let i = 0; i < w.water.length; i++) if (w.water[i] > 4) badWater++;
    ok(badWater === 0, label + ': water overflow cells=' + badWater);
  }
  let cur = world;
  for (let chunk = 0; chunk < 6; chunk++) {
    noThrow(() => { for (let i = 0; i < 250; i++) cur.tick(1 / 60); }, 'tick chunk ' + chunk);
    worldInvariants(cur, 'chaos@' + (chunk + 1) * 250);
    if (chunk === 2) {
      // mid-chaos save -> load -> keep living in the restored world
      const snap = noThrow(() => cur.serialize(), 'serialize mid-chaos');
      const w2 = new W(7);
      const loaded = noThrow(() => w2.load(JSON.parse(JSON.stringify(snap))), 'load mid-chaos');
      ok(loaded === true, 'mid-chaos load returns true');
      ok(w2.GW === cur.GW && w2.entities.length === cur.entities.length, 'mid-chaos load dims/entities');
      const namesA = cur.entities.map(e => e.name).sort().join('|');
      const namesB = w2.entities.map(e => e.name).sort().join('|');
      ok(namesA === namesB, 'mid-chaos load entity names match');
      ok(w2.entities.every((e, i2) => e.size === cur.entities[i2].size), 'mid-chaos load sizes match');
      ok(w2.entities.every((e, i2) => JSON.stringify(e.spec) === JSON.stringify(cur.entities[i2].spec)), 'mid-chaos load specs match');
      cur = w2;
      worldInvariants(cur, 'post-restore');
    }
    if (chunk === 3) noThrow(() => cur.spawnWord(pick(ENV_WORDS)), 'mid-chaos env command');
    if (chunk === 4) noThrow(() => { for (let i = 0; i < 20; i++) cur.spawnWord(spawnCmd()); }, 'mid-chaos respawn burst');
  }

  // share-link + localStorage round-trips (incl. Persian names & specs)
  const link = noThrow(() => Share.shareLink(cur), 'shareLink');
  ok(typeof link === 'string' && link.indexOf('#w=') >= 0, 'shareLink format');
  global.location.hash = '#' + link.split('#').pop();
  const shared = noThrow(() => Share.readHash(), 'readHash');
  ok(!!shared && shared.v === 2, 'readHash decodes v2');
  if (shared) {
    const w3 = new W(3);
    ok(noThrow(() => w3.load(shared), 'load shared') === true, 'shared world loads');
    ok(w3.entities.length === cur.entities.length, 'shared entity count matches');
  }
  ok(noThrow(() => Share.saveLocal(cur), 'saveLocal') === true, 'saveLocal true');
  const local = noThrow(() => Share.loadLocal(), 'loadLocal');
  ok(!!local && local.v === 2, 'loadLocal decodes');
  global.location.hash = '#w=%25%25garbage';
  ok(noThrow(() => Share.readHash(), 'readHash garbage') === null, 'readHash garbage -> null');
  global.location.hash = '';

  // D) renderer at random cameras/weather
  const canvas = { clientWidth: 1100, clientHeight: 700, getContext: function () { return makeCtx(); } };
  const rr = noThrow(() => new global.Game.Renderer(canvas), 'Renderer ctor');
  if (rr) {
    for (let i = 0; i < 10; i++) {
      rr.azimuth = rng() * Math.PI * 2;
      rr.elevation = 0.12 + rng() * 1.3;
      rr.radius = 30 + rng() * 420;
      cur.rainT = rng() < 0.3 ? 10 : 0;
      cur.snowT = rng() < 0.2 ? 10 : 0;
      cur.stormT = rng() < 0.2 ? 10 : 0;
      cur.fogT = rng() < 0.2 ? 10 : 0;
      cur.isNight = rng() < 0.3;
      cur.lightning = rng() < 0.3 ? 1 : 0;
      cur.rainbowT = rng() < 0.25 ? 10 : 0;
      cur.auroraT = rng() < 0.25 ? 10 : 0;
      cur.eclipseT = rng() < 0.25 ? 10 : 0;
      if (rng() < 0.4) cur.burst(cur.SIZE / 2, cur.heightAt(cur.SIZE / 2, cur.SIZE / 2) + 6, cur.SIZE / 2, 24, 'confetti', 3, 100, ['#ff5a5a', '#ffd83d'], 0.35, 2);
      if (rng() < 0.4) cur.burst(cur.SIZE / 2, cur.heightAt(cur.SIZE / 2, cur.SIZE / 2) + 6, cur.SIZE / 2, 18, 'spark', 4, 60, ['#eaf6ff', '#ffb03a'], 0.3, 1);
      noThrow(() => rr.draw(cur, 1 / 60), 'draw ' + i);
    }
  }

  // E) undo / clear / removeNear on a fresh world
  const wu = new W(1234 + ri(100000));
  for (let i = 0; i < 8; i++) wu.spawnWord(pick(KNOWN));
  let undoCount = 0;
  while (wu.undo() && undoCount < 60) undoCount++;
  ok(undoCount >= 8, 'undo drained spawn records: ' + undoCount);
  ok(wu.entities.length === 0, 'undo xN empties creatures');
  ok(wu.undo() === false, 'undo on empty history -> false');
  wu.spawnWord('fire'); wu.spawnWord('water');
  wu.clearAll();
  const cc = wu.countFireWater();
  ok(cc.fire === 0 && cc.water === 0 && wu.entities.length === 0, 'clearAll empties everything');
  const duckEnt = wu.spawnWord('duck');
  ok(!!duckEnt, 'duck spawns for pluck test');
  if (duckEnt) {
    ok(wu.removeNear(duckEnt.x, duckEnt.z) === true, 'removeNear plucks duck');
    wu.tick(1 / 60);
    ok(!wu.entities.includes(duckEnt), 'plucked duck gone after tick');
  }

  // F) garbage / edge inputs never throw
  const edgeInputs = ['', '   ', '12345', '🔥🔥', 'a'.repeat(300), 'hello سلام world', '!@#$%^&*()', 'x', 'ی', '10', 'بن تن و شرک و زلزله', '\n\t', 'a'.repeat(2000)];
  for (const inp of edgeInputs) {
    const res = noThrow(() => wu.spawnWord(inp), 'spawnWord edge ' + JSON.stringify(inp.slice(0, 20)));
    if (res && res.x !== undefined) ok(Number.isFinite(res.x) && Number.isFinite(res.y), 'edge spawn finite: ' + JSON.stringify(inp.slice(0, 20)));
  }

  // G) map growth to the cap, with beings aboard
  const wg = new W(99);
  wg.spawnWord('duck'); wg.spawnWord('unicorn');
  const sizes = [];
  for (let i = 0; i < 7; i++) { noThrow(() => wg.spawnWord('نقشه بزرگ'), 'expand step ' + i); sizes.push(wg.GW); }
  ok(sizes[0] === 64 && sizes[1] === 80 && sizes[2] === 96 && sizes[3] === 112 && sizes[4] === 128 && sizes[5] === 128 && sizes[6] === 128, 'growth sequence 48->64->80->96->112->128 cap: ' + sizes.join(','));
  // mixed-language / any-order map phrases all grow the world
  const wg2 = new W(seed ^ 0x9a9);
  noThrow(() => wg2.spawnWord('map بزرگتر'), 'spawn map بزرگتر');
  ok(wg2.GW === 64, 'map بزرگتر grows map');
  noThrow(() => wg2.spawnWord('بزرگتر map'), 'spawn بزرگتر map');
  ok(wg2.GW === 80, 'بزرگتر map grows map');
  noThrow(() => wg2.spawnWord('bigger map'), 'spawn bigger map');
  ok(wg2.GW === 96, 'bigger map grows map');
  noThrow(() => wg2.spawnWord('گنده کن دنیا را'), 'spawn گنده کن دنیا را');
  ok(wg2.GW === 112, 'گنده...دنیا grows map');
  ok(wg.entities.every(e => Number.isFinite(e.x) && e.x >= 0 && e.x <= wg.SIZE), 'beings scaled into grown world');
  for (let i = 0; i < 300; i++) wg.tick(1 / 60);
  worldInvariants(wg, 'grown world after ticks');

  return { checks: checks, fails: fails };
}

// --- main loop: keep going until 100 consecutive clean suites --------------
const quick = process.argv.indexOf('--quick') >= 0;
let consecutive = 0, run = 0, totalChecks = 0;
const t0 = Date.now();
while (consecutive < 100 && run < 500) {
  const seed = 1000003 + run * 7919;
  const res = runSuite(seed);
  run++;
  totalChecks += res.checks;
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  if (res.fails.length === 0) {
    consecutive++;
    if (quick || run % 10 === 0 || consecutive === 100) {
      console.log('run ' + run + ' (seed ' + seed + '): OK — streak ' + consecutive + '/100, ' + res.checks + ' checks, ' + secs + 's elapsed');
    }
  } else {
    consecutive = 0;
    console.log('run ' + run + ' (seed ' + seed + '): ' + res.fails.length + ' FAILURE(S) in ' + res.checks + ' checks:');
    res.fails.slice(0, 15).forEach(f => console.log('  ✗ ' + f));
    break;
  }
  if (quick) break;
}
console.log('DONE: ' + run + ' run(s), ' + totalChecks + ' assertions, best streak ' + consecutive + '/100, ' + ((Date.now() - t0) / 1000).toFixed(1) + 's');
process.exit(consecutive >= 100 || quick ? 0 : 1);
