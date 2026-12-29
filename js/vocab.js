/* ===========================================================================
 * vocab.js  —  Bundled word-to-trait vocabulary with fuzzy matching.
 * Everything is local: no network, no model. A typed word resolves to a
 * "trait bundle" describing how a thing looks and behaves in the world.
 * ========================================================================= */
(function (global) {
  'use strict';

  // Flat saturated accent colors for the four elemental traits.
  var ELEMENT_RGB = {
    fire:  [255, 106, 43],   // ember orange
    water: [31, 200, 192],   // sea teal
    earth: [138, 143, 156],  // stone grey
    air:   [155, 107, 255],  // violet
    none:  [233, 228, 208]   // bone white
  };

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function colorFor(elements) {
    if (!elements || elements.length === 0) return rgbToCss(ELEMENT_RGB.none);
    var r = 0, g = 0, b = 0;
    for (var i = 0; i < elements.length; i++) {
      var c = ELEMENT_RGB[elements[i]] || ELEMENT_RGB.none;
      r += c[0]; g += c[1]; b += c[2];
    }
    var n = elements.length;
    return rgbToCss([Math.round(r / n), Math.round(g / n), Math.round(b / n)]);
  }
  function rgbToCss(c) { return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; }
  function rgbArr(css) {
    var m = css.match(/\d+/g);
    return [parseInt(m[0], 10), parseInt(m[1], 10), parseInt(m[2], 10)];
  }

  // --- Presets --------------------------------------------------------------
  // material:true  => when typed ALONE it becomes raw grid material
  //                  (fire/water spread & flow). Fused, it becomes a trait.
  function P(el, loc, beh, flam, size, glyph, material) {
    return {
      elements: el ? [el] : [],
      locomotion: loc,
      flammable: !!flam,
      behavior: beh,
      size: size,
      glyph: glyph,
      material: !!material
    };
  }

  var PRESETS = {
    // Pure elements (alone => grid material)
    fire:   P('fire',  'rising',  'spread', false, 0.7, 'flame', true),
    flame:  P('fire',  'rising',  'spread', false, 0.6, 'flame', true),
    blaze:  P('fire',  'rising',  'spread', false, 0.9, 'flame', true),
    inferno:P('fire',  'rising',  'spread', false, 1.1, 'flame', true),
    ember:  P('fire',  'rising',  'spread', false, 0.5, 'flame', true),
    magma:  P('fire',  'rising',  'spread', false, 1.0, 'flame', true),
    lava:   P('fire',  'flowing', 'spread', false, 1.1, 'flame', true),
    torch:  P('fire',  'rising',  'spread', false, 0.6, 'flame', true),

    water:  P('water', 'flowing', 'flow',   false, 1.0, 'drop',  true),
    sea:    P('water', 'flowing', 'flow',   false, 1.2, 'drop',  true),
    ocean:  P('water', 'flowing', 'flow',   false, 1.3, 'drop',  true),
    river:  P('water', 'flowing', 'flow',   false, 0.9, 'drop',  true),
    lake:   P('water', 'flowing', 'flow',   false, 1.0, 'drop',  true),
    rain:   P('water', 'flowing', 'flow',   false, 0.6, 'drop',  true),
    wave:   P('water', 'flowing', 'flow',   false, 0.8, 'drop',  true),
    flood:  P('water', 'flowing', 'flow',   false, 1.3, 'drop',  true),
    ice:    P('water', 'static',  'guard',  false, 1.0, 'rock',  false),
    pond:   P('water', 'flowing', 'flow',   false, 0.8, 'drop',  true),
    puddle: P('water', 'flowing', 'flow',   false, 0.5, 'drop',  true),
    dew:    P('water', 'flowing', 'flow',   false, 0.4, 'drop',  true),

    // Earth (alone => a grounded stone being that sits & blocks)
    stone:  P('earth', 'grounded', 'guard', false, 1.0, 'rock'),
    rock:   P('earth', 'grounded', 'guard', false, 1.0, 'rock'),
    boulder:P('earth', 'grounded', 'guard', false, 1.4, 'rock'),
    mountain:P('earth','grounded', 'guard', false, 1.6, 'rock'),
    cliff:  P('earth', 'grounded', 'guard', false, 1.3, 'rock'),
    dirt:   P('earth', 'grounded', 'guard', false, 0.8, 'rock'),
    sand:   P('earth', 'flowing',  'wander',false, 0.6, 'rock'),
    mud:    P('earth', 'grounded', 'guard', false, 0.8, 'rock'),
    pebble: P('earth', 'grounded', 'guard', false, 0.4, 'rock'),
    crystal:P('earth', 'static',   'guard', false, 0.7, 'rock'),
    gem:    P('earth', 'static',   'guard', false, 0.5, 'rock'),
    metal:  P('earth', 'grounded', 'guard', false, 0.9, 'rock'),
    iron:   P('earth', 'grounded', 'guard', false, 1.0, 'rock'),
    gold:   P('earth', 'grounded', 'guard', false, 0.9, 'rock'),

    // Air (alone => drifting wind)
    air:    P('air',   'flying',   'wander', false, 0.6, 'cloud'),
    wind:   P('air',   'flying',   'wander', false, 0.8, 'cloud'),
    breeze: P('air',   'flying',   'wander', false, 0.5, 'cloud'),
    sky:    P('air',   'flying',   'wander', false, 1.0, 'cloud'),
    cloud:  P('air',   'flying',   'wander', false, 1.1, 'cloud'),
    mist:   P('air',   'flying',   'wander', false, 0.9, 'cloud'),
    fog:    P('air',   'flying',   'wander', false, 1.0, 'cloud'),
    gale:   P('air',   'flying',   'wander', false, 1.0, 'cloud'),

    // Birds / flyers
    bird:   P('air',   'flying',   'wander', true,  0.5, 'bird'),
    robin:  P('air',   'flying',   'wander', true,  0.5, 'bird'),
    eagle:  P('air',   'flying',   'predator',true,0.9,'bird'),
    hawk:   P('air',   'flying',   'predator',true, 0.8, 'bird'),
    raven:  P('air',   'flying',   'wander', true,  0.6, 'bird'),
    crow:   P('air',   'flying',   'wander', true,  0.6, 'bird'),
    owl:    P('air',   'flying',   'predator',true, 0.7, 'bird'),
    sparrow:P('air',   'flying',   'wander', true,  0.4, 'bird'),
    pigeon: P('air',   'flying',   'wander', true,  0.5, 'bird'),
    swallow:P('air',   'flying',   'wander', true,  0.4, 'bird'),
    phoenix:P('fire',  'flying',   'spread', false, 0.9, 'bird'),

    // Water creatures
    fish:   P('water', 'flowing',  'flee',   false, 0.6, 'fish'),
    salmon: P('water', 'flowing',  'flee',   false, 0.7, 'fish'),
    shark:  P('water', 'flowing',  'predator',false,1.2,'fish'),
    trout:  P('water', 'flowing',  'flee',   false, 0.6, 'fish'),
    whale:  P('water', 'flowing',  'wander', false, 1.6, 'whale'),
    dolphin:P('water', 'flowing',  'wander', false, 1.1, 'dolphin'),
    eel:    P('water', 'flowing',  'flee',   false, 0.8, 'eel'),
    kraken: P('water', 'flowing',  'predator',false,1.5,'octopus'),

    // Land beasts (predators)
    wolf:   P('',      'grounded', 'predator',true,  0.9, 'beast'),
    fox:    P('',      'grounded', 'predator',true,  0.6, 'beast'),
    dog:    P('',      'grounded', 'wander', true,  0.7, 'beast'),
    cat:    P('',      'grounded', 'wander', true,  0.6, 'beast'),
    lion:   P('',      'grounded', 'predator',true,  1.1, 'beast'),
    tiger:  P('',      'grounded', 'predator',true,  1.1, 'beast'),
    bear:   P('',      'grounded', 'predator',true,  1.2, 'beast'),
    // Prey
    deer:   P('',      'grounded', 'flee',   true,  0.9, 'prey'),
    rabbit: P('',      'grounded', 'flee',   true,  0.5, 'prey'),
    mouse:  P('',      'grounded', 'flee',   true,  0.3, 'prey'),
    sheep:  P('',      'grounded', 'flee',   true,  0.8, 'prey'),
    goat:   P('',      'grounded', 'flee',   true,  0.7, 'prey'),
    horse:  P('',      'grounded', 'wander', true,  1.2, 'prey'),
    cow:    P('',      'grounded', 'wander', true,  1.2, 'prey'),
    boar:   P('',      'grounded', 'predator',true, 0.9, 'beast'),
    // Reptiles
    snake:  P('',      'grounded', 'predator',true, 0.6, 'reptile'),
    lizard: P('',      'grounded', 'wander', true,  0.5, 'reptile'),
    turtle: P('',      'grounded', 'wander', true,  0.7, 'reptile'),
    dragon: P('fire',  'flying',   'predator',true, 1.4, 'reptile'),
    dinosaur:P('',     'grounded', 'predator',true, 1.5, 'reptile'),
    raptor: P('',      'grounded', 'predator',true, 1.0, 'reptile'),
    golem:  P('earth', 'grounded', 'guard',  false, 1.4, 'beast'),

    // Insects
    bee:    P('air',   'flying',   'wander', true,  0.3, 'bug'),
    wasp:   P('air',   'flying',   'wander', true,  0.3, 'bug'),
    ant:    P('',      'grounded', 'wander', true,  0.25,'bug'),
    beetle: P('',      'grounded', 'wander', true,  0.35,'bug'),
    butterfly:P('air', 'flying',   'wander', true,  0.35,'bug'),
    moth:   P('air',   'flying',   'wander', true,  0.35,'bug'),
    spider: P('',      'grounded', 'predator',true, 0.4, 'bug'),
    fairy:  P('air',   'flying',   'wander', true,  0.3, 'bug'),

    // Plants (flammable, static)
    tree:   P('earth', 'static',   'guard',  true,  1.2, 'plant'),
    oak:    P('earth', 'static',   'guard',  true,  1.2, 'plant'),
    pine:   P('earth', 'static',   'guard',  true,  1.1, 'plant'),
    palm:   P('earth', 'static',   'guard',  true,  1.1, 'plant'),
    bush:   P('earth', 'static',   'guard',  true,  0.7, 'plant'),
    shrub:  P('earth', 'static',   'guard',  true,  0.7, 'plant'),
    flower: P('earth', 'static',   'guard',  true,  0.5, 'plant'),
    rose:   P('earth', 'static',   'guard',  true,  0.5, 'plant'),
    grass:  P('earth', 'static',   'guard',  true,  0.4, 'plant'),
    moss:   P('earth', 'static',   'guard',  true,  0.3, 'plant'),
    vine:   P('earth', 'static',   'guard',  true,  0.6, 'plant'),
    fern:   P('earth', 'static',   'guard',  true,  0.5, 'plant'),
    cactus: P('earth', 'static',   'guard',  true,  0.8, 'plant'),
    mushroom:P('earth','static',   'guard',  true,  0.4, 'plant'),
    leaf:   P('earth', 'static',   'guard',  true,  0.3, 'plant'),
    wood:   P('earth', 'grounded', 'guard',  true,  0.8, 'wood'),

    // Objects
    sword:  P('',      'grounded', 'guard',  false, 0.9, 'object'),
    shield: P('',      'grounded', 'guard',  false, 0.9, 'object'),
    spear:  P('',      'grounded', 'guard',  false, 1.0, 'object'),
    bow:    P('',      'grounded', 'guard',  false, 0.9, 'object'),
    arrow:  P('air',   'flying',   'wander', false, 0.6, 'object'),
    axe:    P('',      'grounded', 'guard',  false, 0.8, 'object'),
    hammer: P('earth', 'grounded', 'guard',  false, 1.0, 'object'),
    knife:  P('',      'grounded', 'guard',  false, 0.5, 'object'),
    staff:  P('air',   'flying',   'wander', false, 1.0, 'object'),
    wand:   P('air',   'flying',   'wander', false, 0.7, 'object'),
    book:   P('',      'grounded', 'guard',  false, 0.7, 'object'),
    lamp:   P('fire',  'static',   'spread', false, 0.6, 'object'),
    lantern:P('fire',  'static',   'spread', false, 0.6, 'object'),
    bell:   P('',      'grounded', 'guard',  false, 0.6, 'object'),
    mirror: P('',      'grounded', 'guard',  false, 0.7, 'object'),
    crown:  P('',      'grounded', 'guard',  false, 0.6, 'object'),
    coin:   P('earth', 'grounded', 'wander', false, 0.3, 'object'),
    key:    P('',      'grounded', 'wander', false, 0.4, 'object'),
    bottle: P('',      'grounded', 'guard',  false, 0.5, 'object'),
    cup:    P('',      'grounded', 'guard',  false, 0.4, 'object'),
    wheel:  P('',      'grounded', 'wander', false, 0.6, 'object'),
    gear:   P('',      'grounded', 'wander', false, 0.6, 'object'),
    balloon:P('air',   'flying',   'wander', false, 0.8, 'cloud'),
    kite:   P('air',   'flying',   'wander', false, 0.8, 'object'),
    boat:   P('water', 'flowing',  'wander', false, 1.0, 'object'),
    ship:   P('water', 'flowing',  'wander', false, 1.3, 'object'),
    raft:   P('water', 'flowing',  'wander', false, 0.9, 'object'),
    tower:  P('earth', 'static',   'guard',  false, 1.4, 'object'),
    wall:   P('earth', 'static',   'guard',  false, 1.0, 'object'),
    statue: P('earth', 'static',   'guard',  false, 1.0, 'object'),
    clock:  P('',      'grounded', 'guard',  false, 0.7, 'object'),

    // Cosmic / abstract
    star:   P('air',   'flying',   'wander', false, 0.5, 'star'),
    moon:   P('air',   'flying',   'wander', false, 1.0, 'star'),
    sun:    P('fire',  'flying',   'spread', false, 1.2, 'star'),
    comet:  P('air',   'flying',   'wander', false, 0.7, 'star'),
    planet: P('earth', 'flying',   'wander', false, 1.1, 'star'),
    rainbow:P('air',   'flying',   'wander', false, 1.0, 'star'),
    lightning:P('air', 'flying',   'wander', false, 0.6, 'star'),
    storm:  P('air',   'flying',   'wander', false, 1.2, 'cloud'),
    void:   P('',      'flying',   'wander', false, 1.0, 'star'),
    dream:  P('air',   'flying',   'wander', false, 0.8, 'star'),
    spirit: P('air',   'flying',   'wander', true,  0.7, 'star'),
    soul:   P('air',   'flying',   'wander', true,  0.6, 'star'),
    shadow: P('',      'grounded', 'wander', false, 0.9, 'beast'),
    light:  P('air',   'flying',   'wander', false, 0.8, 'star'),
    dark:   P('',      'flying',   'wander', false, 1.0, 'star'),
    god:    P('air',   'flying',   'wander', false, 1.4, 'star'),
    angel:  P('air',   'flying',   'wander', true,  1.0, 'bird'),
    demon:  P('fire',  'flying',   'predator',true, 1.1, 'beast'),
    ghost:  P('air',   'flying',   'wander', true,  0.7, 'cloud'),
    time:   P('air',   'flying',   'wander', false, 0.9, 'star'),
    unicorn:P('air',   'flying',   'wander', true,  1.1, 'beast'),

    // Farm & pond favourites (recognizable 3D models)
    duck:   P('water', 'flowing',  'wander', true,  0.55,'duck'),
    duckling:P('water','flowing',  'wander', true,  0.35,'duck'),
    chicken:P('earth', 'grounded', 'wander', true,  0.5, 'chicken'),
    hen:    P('earth', 'grounded', 'wander', true,  0.5, 'chicken'),
    rooster:P('earth', 'grounded', 'wander', true,  0.6, 'chicken'),
    goose:  P('water', 'flowing',  'wander', true,  0.7, 'duck'),
    swan:   P('water', 'flowing',  'wander', true,  0.8, 'duck'),
    pig:    P('earth', 'grounded', 'wander', true,  0.9, 'pig'),
    frog:   P('water', 'flowing',  'flee',   true,  0.45,'frog'),
    toad:   P('earth', 'grounded', 'flee',   true,  0.45,'frog'),
    elephant:P('earth','grounded', 'wander', true,  1.8, 'elephant'),
    giraffe:P('earth', 'grounded', 'wander', true,  1.7, 'giraffe'),
    zebra:  P('',      'grounded', 'flee',   true,  1.1, 'zebra'),
    monkey: P('earth', 'grounded', 'wander', true,  0.8, 'monkey'),
    penguin:P('water', 'flowing',  'wander', true,  0.8, 'penguin'),
    kangaroo:P('earth','grounded', 'flee',   true,  1.0, 'kangaroo'),
    panda:  P('',      'grounded', 'wander', true,  1.1, 'panda'),
    hippo:  P('water', 'flowing',  'wander', true,  1.4, 'hippo'),
    crocodile:P('',    'grounded', 'predator',true,1.5, 'crocodile'),
    alligator:P('','grounded',    'predator',true, 1.5, 'crocodile'),
    octopus:P('water', 'flowing',  'predator',false,1.0,'octopus'),
    crab:   P('water', 'grounded', 'wander', true,  0.6, 'crab'),
    snail:  P('earth', 'grounded', 'wander', true,  0.35,'snail'),
    ladybug:P('','grounded','wander',true, 0.3,'bug'),
    // Precision pack: short common words that must NOT fuzzy-match animals
    rat:    P('',      'grounded', 'flee',   true,  0.45,'prey'),
    bat:    P('air',   'flying',   'wander', true,  0.5, 'bat'),
    hat:    P('',      'grounded', 'guard',  false, 0.6, 'hat'),
    cap:    P('',      'grounded', 'guard',  false, 0.5, 'cap'),
    egg:    P('earth', 'static',   'guard',  false, 0.5, 'egg'),
    car:    P('earth', 'grounded', 'wander', false, 1.3, 'car'),
    bus:    P('earth', 'grounded', 'wander', false, 1.8, 'car'),
    truck:  P('earth', 'grounded', 'wander', false, 1.7, 'car'),
    box:    P('earth', 'grounded', 'guard',  true,  0.8, 'box'),
    beer:   P('water', 'grounded', 'guard',  false, 0.5, 'beer'),
    ball:   P('',      'grounded', 'guard',  false, 0.7, 'ball'),
    chair:  P('earth', 'static',   'guard',  true,  0.9, 'chair'),
    table:  P('earth', 'static',   'guard',  true,  1.1, 'table'),
    train:  P('earth', 'grounded', 'wander', false, 1.9, 'train'),
    airplane:P('air',  'flying',   'wander', false, 1.5, 'plane'),
    plane:  P('air',   'flying',   'wander', false, 1.5, 'plane'),
    rocket: P('air',   'flying',   'wander', false, 1.4, 'rocket'),
    helicopter:P('air','flying',   'wander', false, 1.3, 'helicopter'),
    volcano:P('fire',  'static',   'spread', false, 2.2, 'volcano'),
    island: P('earth', 'static',   'guard',  false, 2.0, 'island'),
    bridge: P('earth', 'static',   'guard',  false, 1.8, 'bridge'),

    // More creatures that used to resolve to the wrong model
    seal:   P('water', 'flowing',  'wander', true,  0.9, 'seal'),
    ostrich:P('',      'grounded', 'flee',   true,  1.3, 'ostrich'),
    flamingo:P('water','flowing',  'wander', true,  1.1, 'flamingo'),
    peacock:P('air',   'grounded', 'wander', true,  1.0, 'peacock'),
    camel:  P('earth', 'grounded', 'wander', true,  1.6, 'beast'),
    buffalo:P('earth', 'grounded', 'wander', true,  1.5, 'beast'),
    bison:  P('earth', 'grounded', 'wander', true,  1.5, 'beast'),
    rhino:  P('earth', 'grounded', 'wander', true,  1.6, 'beast'),
    gorilla:P('',      'grounded', 'wander', true,  1.3, 'beast'),
    koala:  P('earth', 'grounded', 'wander', true,  0.8, 'beast'),
    hedgehog:P('earth','grounded', 'flee',   true,  0.45,'hedgehog'),
    squirrel:P('earth','grounded', 'flee',   true,  0.45,'beast'),
    raccoon:P('',      'grounded', 'wander', true,  0.8, 'beast'),
    otter:  P('water', 'flowing',  'wander', true,  0.8, 'otter'),
    beaver: P('water', 'flowing',  'wander', true,  0.9, 'beast'),
    moose:  P('earth', 'grounded', 'wander', true,  1.6, 'beast'),
    donkey: P('',      'grounded', 'wander', true,  1.1, 'beast'),
    llama:  P('earth', 'grounded', 'wander', true,  1.2, 'beast'),
    alpaca: P('earth', 'grounded', 'wander', true,  1.0, 'beast'),
    turkey: P('earth', 'grounded', 'wander', true,  1.0, 'bird'),

    house:  P('earth', 'static',   'guard',  true,  1.8, 'house'),
    castle: P('earth', 'static',   'guard',  false, 2.2, 'house'),
    home:   P('earth', 'static',   'guard',  true,  1.8, 'house'),
    night:  P('',      'flying',   'wander', false, 1.0, 'star'),
    day:    P('air',   'flying',   'wander', false, 1.0, 'star')
  };

  // Words that, alone, are pure elemental material.
  var PURE = {
    fire: 1, flame: 1, blaze: 1, inferno: 1, ember: 1, magma: 1, lava: 1, torch: 1,
    water: 1, sea: 1, ocean: 1, river: 1, lake: 1, rain: 1, wave: 1, flood: 1,
    pond: 1, puddle: 1, dew: 1
  };

  function clean(w) { return (w || '').toLowerCase().replace(/[^a-z\u0600-\u06FF]/g, ''); }

  // Levenshtein distance for fuzzy matching.
  function lev(a, b) {
    var al = a.length, bl = b.length;
    if (al === 0) return bl;
    if (bl === 0) return al;
    var prev = new Array(bl + 1), cur = new Array(bl + 1), i, j;
    for (j = 0; j <= bl; j++) prev[j] = j;
    for (i = 1; i <= al; i++) {
      cur[0] = i;
      for (j = 1; j <= bl; j++) {
        var cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      }
      var t = prev; prev = cur; cur = t;
    }
    return prev[bl];
  }

  function bundle(name, p) {
    return {
      name: name,
      elements: p.elements.slice(),
      locomotion: p.locomotion,
      flammable: p.flammable,
      behavior: p.behavior,
      size: p.size,
      glyph: p.glyph,
      material: p.material,
      color: colorFor(p.elements)
    };
  }

  // Heuristic for completely unknown words.
  function heuristic(w) {
    var elements = [];
    if (/fire|flam|burn|ember|blaz|ignit|heat|magm|lava|ash|cinder|spark|torch|sun/.test(w)) elements.push('fire');
    if (/water|sea|ocean|river|rain|wave|lake|flood|pond|puddle|dew|ice|aqu|moist|wet|liquid/.test(w)) elements.push('water');
    if (/stone|rock|earth|dirt|mount|cliff|sand|mud|pebble|crystal|gem|metal|iron|gold|bone|wall|brick/.test(w)) elements.push('earth');
    if (/air|wind|breeze|sky|cloud|mist|fog|gale|breath|ghost|spirit|soul|wisp|vapor|drift/.test(w)) elements.push('air');

    var material = PURe(w) && elements.length === 1;
    var locomotion = 'grounded';
    if (/bird|fly|wing|sky|cloud|wisp|ghost|fae|fairy|sprite|angel|bat/.test(w)) locomotion = 'flying';
    else if (/fish|duck|swan|goose|swim|aqu|tide|whale|shark|frog|penguin/.test(w)) locomotion = 'flowing';
    else if (/tree|plant|rock|stone|statue|mount|wall|pillar|crystal|gem|tower|house|building/.test(w)) locomotion = 'static';

    var flammable = /wood|tree|plant|leaf|paper|grass|hay|cotton|fabric|feather|fur|flower|moss|vine|fern/.test(w);
    var behavior = 'wander';
    if (/hunt|wolf|predator|lion|tiger|shark|eagle|hawk|raptor|demon|beast|snake|spider/.test(w)) behavior = 'predator';
    else if (/prey|deer|rabbit|mouse|sheep|fish|flee|timid|coward/.test(w)) behavior = 'flee';
    else if (/tree|plant|rock|stone|statue|wall|tower|gate|lock|pillar/.test(w)) behavior = 'guard';

    var size = clamp(0.4 + w.length * 0.05, 0.3, 1.5);
    var glyph = locomotion === 'flying' ? 'bird'
              : locomotion === 'flowing' ? 'fish'
              : locomotion === 'static' ? 'rock'
              : 'beast';

    return {
      name: w, elements: elements, locomotion: locomotion, flammable: flammable,
      behavior: behavior, size: size, glyph: glyph, material: material,
      color: colorFor(elements)
    };
  }
  function PURe(w) { return !!PURE[w]; }

  // Merge two bundles into one fused being (traits collide & combine).
  function merge(a, b) {
    var els = [];
    function add(e) { if (e && els.indexOf(e) < 0) els.push(e); }
    a.elements.forEach(add); b.elements.forEach(add);

    var locomotion;
    if (a.locomotion === 'flying' || b.locomotion === 'flying') locomotion = 'flying';
    else if (a.locomotion === 'flowing' || b.locomotion === 'flowing') locomotion = 'flowing';
    else if (a.locomotion === 'static' && b.locomotion === 'static') locomotion = 'static';
    else locomotion = 'grounded';

    // A flying earth being "settles on cliffs": keep flying but note settle.
    var behavior;
    var acts = [a.behavior, b.behavior];
    if (acts.indexOf('predator') >= 0 && acts.indexOf('flee') >= 0) behavior = 'predator';
    else if (acts.indexOf('predator') >= 0) behavior = 'predator';
    else if (acts.indexOf('flee') >= 0) behavior = 'flee';
    else if (acts.indexOf('spread') >= 0) behavior = 'spread';
    else if (acts.indexOf('guard') >= 0 && locomotion === 'static') behavior = 'guard';
    else if (acts.indexOf('flow') >= 0) behavior = 'flow';
    else behavior = 'wander';

    var size = +((a.size + b.size) / 2).toFixed(2);
    var glyph = a.glyph === b.glyph ? a.glyph : (a.glyph || b.glyph);
    var name = a.name + ' ' + b.name;
    var flammable = a.flammable || b.flammable;

    // If it flies yet carries earth, it should settle on high ground.
    if (locomotion === 'flying' && els.indexOf('earth') >= 0) behavior = 'settle';

    return {
      name: name, elements: els, locomotion: locomotion, flammable: flammable,
      behavior: behavior, size: size, glyph: glyph, material: false,
      color: blendColors(a.color, b.color)
    };
  }

  function blendColors(c1, c2) {
    var a = rgbArr(c1), b = rgbArr(c2);
    return rgbToCss([(a[0] + b[0]) >> 1, (a[1] + b[1]) >> 1, (a[2] + b[2]) >> 1]);
  }

  // Persian aliases -> canonical English words.
  // Typing «اردک» brings a duck; «سنگ پرنده» fuses in Persian too.
  var ALIASES = {
    'اردک':'duck','جوجه اردک':'duckling','مرغ':'chicken','خروس':'rooster','جوجه':'chicken',
    'غاز':'goose','قو':'swan','خوک':'pig','قورباغه':'frog','وزغ':'toad',
    'فیل':'elephant','زرافه':'giraffe','گورخر':'zebra','میمون':'monkey',
    'پنگوئن':'penguin','کانگورو':'kangaroo','پاندا':'panda','اسب آبی':'hippo',
    'تمساح':'crocodile','اختاپوس':'octopus','خرچنگ':'crab','حلزون':'snail',
    'سگ':'dog','گربه':'cat','گرگ':'wolf','روباه':'fox','شیر':'lion','ببر':'tiger','خرس':'bear',
    'آهو':'deer','گوزن':'deer','خرگوش':'rabbit','موش':'mouse','گوسفند':'sheep','بز':'goat',
    'اسب':'horse','گاو':'cow','گراز':'boar','مار':'snake','مارمولک':'lizard','لاکپشت':'turtle',
    'اژدها':'dragon','دایناسور':'dinosaur','ماهی':'fish','کوسه':'shark','نهنگ':'whale',
    'دلفین':'dolphin','پرنده':'bird','عقاب':'eagle','شاهین':'hawk','کلاغ':'raven','کبوتر':'pigeon',
    'جغد':'owl','گنجشک':'sparrow','زنبور':'bee','پروانه':'butterfly','مورچه':'ant','عنکبوت':'spider',
    'درخت':'tree','بلوط':'oak','کاج':'pine','نخل':'palm','بوته':'bush','گل':'flower',
    'سنگ':'stone','قلوه سنگ':'boulder','کوه':'mountain','صخره':'cliff','شن':'sand','خاک':'dirt',
    'کریستال':'crystal','الماس':'gem','طلا':'gold','آهن':'iron',
    'آتش':'fire','شعله':'flame','آب':'water','دریا':'sea','اقیانوس':'ocean','رودخانه':'river',
    'دریاچه':'lake','باران':'rain','موج':'wave','سیل':'flood','یخ':'ice','برکه':'pond',
    'هوا':'air','باد':'wind','آسمان':'sky','ابر':'cloud','مه':'mist','ستاره':'star','ماه':'moon',
    'خورشید':'sun','خانه':'house','قلعه':'castle','برج':'tower','دیوار':'wall','مجسمه':'statue',
    'شمشیر':'sword','سپر':'shield','کلید':'key','قایق':'boat','کشتی':'ship',
    'روح':'ghost','فرشته':'angel','شیطان':'demon','خدا':'god','رویا':'dream',
    'خفاش':'bat','فک':'seal','فوک':'seal','شتر':'camel','گاومیش':'buffalo',
    'کرگدن':'rhino','گوریل':'gorilla','کوالا':'koala','خارپشت':'hedgehog',
    'سنجاب':'squirrel','راکون':'raccoon','سمور':'otter','سگ آبی':'beaver',
    'گوزن شمالی':'moose','خر':'donkey','لاما':'llama','بوقلمون':'turkey',
    'شترمرغ':'ostrich','فلامینگو':'flamingo','طاووس':'peacock','موش صحرایی':'rat',
    'ماشین':'car','اتوبوس':'bus','کامیون':'truck','قطار':'train','هواپیما':'airplane',
    'موشک':'rocket','هلیکوپتر':'helicopter','توپ':'ball','کلاه':'hat','جعبه':'box',
    'صندلی':'chair','میز':'table','آتشفشان':'volcano','جزیره':'island','پل':'bridge',
    'بارون':'rain','تگرگ':'rain','آفتابی':'sun','سیل':'flood','شب':'night','روز':'day'
  };

  // Main resolver.
  function get(raw) {
    var rawTrim = (raw || '').trim();
    if (ALIASES[rawTrim]) rawTrim = ALIASES[rawTrim];
    var w = clean(rawTrim);
    if (ALIASES[w]) w = ALIASES[w];
    if (!w) return null;
    if (PRESETS[w]) return bundle(w, PRESETS[w]);

    // Plural -> singular ("wolves" / "trees" / "butterflies").
    var variants = [];
    if (w.slice(-3) === 'ies') variants.push(w.slice(0, -3) + 'y');
    if (w.slice(-2) === 'es') variants.push(w.slice(0, -2));
    if (w.slice(-1) === 's') variants.push(w.slice(0, -1));
    if (w.slice(-4) === 'lves') variants.push(w.slice(0, -4) + 'lf');
    for (var vi = 0; vi < variants.length; vi++) {
      if (PRESETS[variants[vi]]) return bundle(variants[vi], PRESETS[variants[vi]]);
    }

    // Fuzzy nearest known word.
    var best = null, bestD = Infinity, k;
    for (k in PRESETS) {
      if (!PRESETS.hasOwnProperty(k)) continue;
      var d = lev(w, k);
      if (d < bestD) { bestD = d; best = k; }
    }
    var maxD = w.length >= 7 ? 2 : 1;   // short words need near-exact matches
    if (bestD <= maxD && w.length >= 3) return bundle(best, PRESETS[best]);

    return heuristic(w);
  }

  global.Vocab = {
    get: get,
    merge: merge,
    colorFor: colorFor,
    ELEMENT_RGB: ELEMENT_RGB,
    hasWord: function (w) { return !!PRESETS[clean(w)] || !!ALIASES[(w || '').trim()]; },
    wordCount: function () { var n = 0; for (var k in PRESETS) if (PRESETS.hasOwnProperty(k)) n++; return n; }
  };
})(window);
