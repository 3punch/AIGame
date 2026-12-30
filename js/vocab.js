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
  function P(el, loc, beh, flam, size, glyph, material, fa) {
    return {
      elements: el ? [el] : [],
      locomotion: loc,
      flammable: !!flam,
      behavior: beh,
      size: size,
      glyph: glyph,
      material: !!material,
      fa: fa || null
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
    day:    P('air',   'flying',   'wander', false, 1.0, 'star'),
    // ---- Famous characters (people!) ------------------------------------
    shrek:    P('earth','grounded','wander',false,1.5, 'person',false,'شرک'),
    ben10:    P('',     'grounded','wander',false,0.95,'person',false,'بن تن'),
    heatblast:P('fire','flying',  'wander',false,1.25,'person',false,'هیت بلاست'),
    fourarms: P('earth','grounded','wander',false,1.9, 'person',false,'چهار دست'),
    xlr8:     P('air',  'grounded','wander',false,1.05,'person',false,'ایکس‌ال‌آر۸'),
    ghostfreak:P('air','flying',  'wander',false,1.05,'person',false,'گوست فریک'),
    diamondhead:P('water','grounded','wander',false,1.05,'person',false,'دایمند هد'),
    spiderman:P('',     'grounded','wander',false,1.0, 'person',false,'مرد عنکبوتی'),
    batman:   P('',     'grounded','wander',false,1.05,'person',false,'بتمن'),
    superman: P('air',  'flying',  'wander',false,1.15,'person',false,'سوپرمن'),
    ironman:  P('earth','flying',  'wander',false,1.1, 'person',false,'مرد آهنی'),
    hulk:     P('earth','grounded','predator',false,1.85,'person',false,'هالک'),
    captainamerica:P('','grounded','wander',false,1.1,'person',false,'کاپیتان آمریکا'),
    thor:     P('air',  'flying',  'wander',false,1.15,'person',false,'ثور'),
    flash:    P('',     'grounded','wander',false,1.0, 'person',false,'فلش'),
    blackpanther:P('','grounded','predator',false,1.1,'person',false,'پلنگ سیاه'),
    wolverine:P('',     'grounded','predator',false,1.0,'person',false,'ولورین'),
    deadpool: P('',     'grounded','wander',false,1.0, 'person',false,'ددپول'),
    joker:    P('',     'grounded','wander',false,1.0, 'person',false,'جوکر'),
    wonderwoman:P('','grounded','wander',false,1.05,'person',false,'زن شگفت‌انگیز'),
    harrypotter:P('','grounded','wander',false,0.95,'person',false,'هری پاتر'),
    hermione: P('',     'grounded','wander',false,0.9, 'person',false,'هرمیون'),
    pikachu:  P('air',  'grounded','flee',  false,0.55,'beast', false,'پیکاچو'),
    mario:    P('',     'grounded','wander',false,0.85,'person',false,'ماریو'),
    luigi:    P('',     'grounded','wander',false,0.9, 'person',false,'لوییجی'),
    sonic:    P('air',  'grounded','wander',false,0.7, 'beast', false,'سونیک'),
    mickey:   P('',     'grounded','wander',false,0.75,'person',false,'میکی موس'),
    spongebob:P('water','grounded','wander',false,0.8, 'person',false,'باب اسفنجی'),
    bugsbunny:P('',     'grounded','flee',  false,0.9, 'person',false,'باگز بانی'),
    donaldduck:P('water','flowing','wander',false,0.6, 'duck',  false,'دونالد داک'),
    naruto:   P('',     'grounded','wander',false,0.9, 'person',false,'ناروتو'),
    goku:     P('',     'grounded','wander',false,1.0, 'person',false,'گوکو'),
    luffy:    P('',     'grounded','wander',false,0.95,'person',false,'لوفی'),
    godzilla: P('water','grounded','wander',false,2.6, 'beast', false,'گودزیلا'),
    kingkong: P('earth','grounded','wander',false,2.0, 'gorilla',false,'کینگ کنگ'),
    elsa:     P('water','grounded','wander',false,1.0, 'person',false,'السا'),
    jacksparrow:P('','grounded','wander',false,1.0, 'person',false,'جک اسپارو'),
    terminator:P('earth','grounded','wander',false,1.2,'person',false,'ترمیناتور'),
  };

  // Words that, alone, are pure elemental material.
  var PURE = {
    fire: 1, flame: 1, blaze: 1, inferno: 1, ember: 1, magma: 1, lava: 1, torch: 1,
    water: 1, sea: 1, ocean: 1, river: 1, lake: 1, rain: 1, wave: 1, flood: 1,
    pond: 1, puddle: 1, dew: 1
  };

  function normFa(s) {
    return (s || '')
      .replace(/[\u064A\u0649]/g, 'ی')   // Arabic yeh -> Persian yeh
      .replace(/\u0643/g, 'ک')          // Arabic kaf -> Persian kaf
      .replace(/\u0629/g, 'ه')          // teh marbuta -> heh
      .replace(/[\u0622\u0623\u0625]/g, 'ا')  // alef variants -> alef
      .replace(/\u0624/g, 'و')
      .replace(/\u0637/g, 'ت')          // ط -> ت («بطمن» == «بتمن»)
      .replace(/[\u0638\u0630\u0636]/g, 'ز')  // ظ ذ ض -> ز
      .replace(/\u0635/g, 'س')          // ص -> س
      .replace(/\u063A/g, 'ق')          // غ -> ق
      .replace(/\u062B/g, 'س')
      .replace(/[\u200C\uFEFF]/g, '')    // zero-width joiner: «بن‌تن» == «بنتن»
      .replace(/[\u06F0-\u06F9]/g, function (ch) { return String(ch.charCodeAt(0) - 0x06F0); })
      .replace(/[\u0660-\u0669]/g, function (ch) { return String(ch.charCodeAt(0) - 0x0660); });
  }
  function clean(w) { return normFa(w).toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]/g, ''); }
  // Full-phrase normalization (keeps spaces) for multi-word names.
  function normalizeText(s) {
    var t = normFa(s).toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/g, ' ');
    return t.replace(/\s+/g, ' ').trim();
  }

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
      fa: p.fa || null,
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
    'بارون':'rain','تگرگ':'rain','آفتابی':'sun','سیل':'flood','شب':'night','روز':'day',
    'شرک':'shrek','بنتن':'ben10','بن10':'ben10','بن':'ben10','اسپایدرمن':'spiderman','مردعنکبوتی':'spiderman',
    'بتمن':'batman','سوپرمن':'superman','آیرونمن':'ironman','هالک':'hulk','ثور':'thor','فلش':'flash',
    'ددپول':'deadpool','جوکر':'joker','ولورین':'wolverine','هریپاتر':'harrypotter','هرمیون':'hermione',
    'پیکاچو':'pikachu','ماریو':'mario','لوییجی':'luigi','سونیک':'sonic','میکیموس':'mickey',
    'باباسفنجی':'spongebob','باگزبانی':'bugsbunny','ناروتو':'naruto','گوکو':'goku',
    'لوفی':'luffy','لوثی':'luffy','گودزیلا':'godzilla','کنگ':'kingkong','السا':'elsa','ترمیناتور':'terminator',
    'هیتبلاست':'heatblast','گوستفریک':'ghostfreak','دایمندهد':'diamondhead','چهاربازو':'fourarms',
    'spidey':'spiderman','ogre':'shrek','webhead':'spiderman','darkknight':'batman','ben':'ben10'
  };

  // Normalized alias index: Arabic-keyboard spellings (ي ك آ digits...) resolve too.
  var ALIASES_N = {};
  for (var ank in ALIASES) {
    if (ALIASES.hasOwnProperty(ank)) ALIASES_N[normalizeText(ank).replace(/ /g, '')] = ALIASES[ank];
  }

  // Multi-word famous names: «بن تن» is Ben 10, not a fusion of بن + تن.
  var PHRASES = {
    'بن تن':'ben10', 'ben 10':'ben10',
    'مرد عنکبوتی':'spiderman', 'spider man':'spiderman',
    'مرد آهنی':'ironman', 'iron man':'ironman',
    'کاپیتان آمریکا':'captainamerica', 'captain america':'captainamerica',
    'هری پاتر':'harrypotter', 'harry potter':'harrypotter',
    'میکی موس':'mickey', 'mickey mouse':'mickey',
    'باب اسفنجی':'spongebob', 'sponge bob':'spongebob', 'spongebob squarepants':'spongebob',
    'باگز بانی':'bugsbunny', 'bugs bunny':'bugsbunny',
    'دونالد داک':'donaldduck', 'donald duck':'donaldduck',
    'زن شگفت انگیز':'wonderwoman', 'wonder woman':'wonderwoman',
    'پلنگ سیاه':'blackpanther', 'black panther':'blackpanther',
    'چهار دست':'fourarms', 'four arms':'fourarms',
    'کینگ کنگ':'kingkong', 'king kong':'kingkong',
    'جک اسپارو':'jacksparrow', 'jack sparrow':'jacksparrow',
    'هیت بلاست':'heatblast', 'گوست فریک':'ghostfreak',
    'دایمند هد':'diamondhead', 'ایکس ال آر ۸':'xlr8'
  };
  var PHRASES_N = {};
  for (var pkn in PHRASES) {
    if (!PHRASES.hasOwnProperty(pkn)) continue;
    var pn = normalizeText(pkn);
    PHRASES_N[pn] = PHRASES[pkn];
    PHRASES_N[pn.replace(/ /g, '')] = PHRASES[pkn];
  }
  function resolvePhrase(text) {
    var n = normalizeText(text);
    if (!n) return null;
    var hit = PHRASES_N[n] || PHRASES_N[n.replace(/ /g, '')];
    if (hit && PRESETS[hit]) return bundle(hit, PRESETS[hit]);
    return null;
  }


  // =========================================================================
  // Compositional describer — ANY word or phrase becomes a buildable spec.
  // Words are decomposed into meaning fragments (body plan, parts, colors,
  // size, material, counts) in English and Persian; famous whole-word
  // combos (unicorn, pegasus...) seed mini-specs; anything else falls back
  // to a seeded procedural creature that is stable per word: same word,
  // same creature, forever — no lookup table required.
  // =========================================================================
  function hashWord(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shade(hex, f) {
    function m(v) { v = f < 1 ? v * f : v + (255 - v) * (f - 1); return Math.max(0, Math.min(255, Math.round(v))); }
    function h2(v) { var s = m(v).toString(16); return s.length < 2 ? '0' + s : s; }
    return '#' + h2(parseInt(hex.substr(1, 2), 16)) + h2(parseInt(hex.substr(3, 2), 16)) + h2(parseInt(hex.substr(5, 2), 16));
  }
  function normDict(d) { var o = {}; for (var k in d) if (d.hasOwnProperty(k)) o[normFa(k)] = d[k]; return o; }
  function dictList(d) {
    var arr = [];
    for (var k in d) if (d.hasOwnProperty(k)) arr.push([k, d[k]]);
    arr.sort(function (a, b) { return b[0].length - a[0].length; });
    return arr;
  }

  var PLAN_WORDS = normDict({
    // quadruped mammals & beasts
    dragon:'quadruped', horse:'quadruped', wolf:'quadruped', dog:'quadruped', cat:'quadruped',
    lion:'quadruped', tiger:'quadruped', bear:'quadruped', deer:'quadruped', goat:'quadruped',
    sheep:'quadruped', cow:'quadruped', pig:'quadruped', boar:'quadruped', buffalo:'quadruped',
    camel:'quadruped', donkey:'quadruped', llama:'quadruped', alpaca:'quadruped', moose:'quadruped',
    rhino:'quadruped', elephant:'quadruped', hippo:'quadruped', zebra:'quadruped', giraffe:'quadruped',
    monkey:'quadruped', ape:'quadruped', gorilla:'quadruped', rabbit:'quadruped', bunny:'quadruped',
    kangaroo:'quadruped', kirin:'quadruped', kelpie:'quadruped', chimera:'quadruped', sphinx:'quadruped',
    // birds
    bird:'bird', eagle:'bird', hawk:'bird', owl:'bird', crow:'bird', raven:'bird', duck:'bird',
    goose:'bird', swan:'bird', chicken:'bird', hen:'bird', rooster:'bird', peacock:'bird',
    flamingo:'bird', ostrich:'bird', penguin:'bird', sparrow:'bird', pigeon:'bird', robin:'bird',
    falcon:'bird', vulture:'bird', stork:'bird', crane:'bird', parrot:'bird', turkey:'bird',
    // fish-like
    fish:'fish', shark:'fish', salmon:'fish', trout:'fish', goldfish:'fish', catfish:'fish',
    dolphin:'fish', whale:'fish',
    // serpents
    snake:'serpent', serpent:'serpent', cobra:'serpent', python:'serpent', viper:'serpent',
    worm:'serpent', hydra:'serpent', basilisk:'serpent', eel:'serpent',
    // insects & arachnids
    bug:'insect', beetle:'insect', ant:'insect', bee:'insect', wasp:'insect', fly:'insect',
    moth:'insect', butterfly:'insect', cricket:'insect', grasshopper:'insect', ladybug:'insect',
    spider:'insect', scorpion:'insect', centipede:'insect',
    // people-shaped
    man:'humanoid', woman:'humanoid', boy:'humanoid', girl:'humanoid', king:'humanoid',
    queen:'humanoid', prince:'humanoid', princess:'humanoid', knight:'humanoid', wizard:'humanoid',
    witch:'humanoid', elf:'humanoid', goblin:'humanoid', troll:'humanoid', ogre:'humanoid',
    fairy:'humanoid', pixie:'humanoid', angel:'humanoid', demon:'humanoid', devil:'humanoid',
    ghost:'humanoid', vampire:'humanoid', zombie:'humanoid', robot:'humanoid', astronaut:'humanoid',
    pirate:'humanoid', cowboy:'humanoid', ninja:'humanoid', samurai:'humanoid', viking:'humanoid',
    hero:'humanoid', cyclops:'humanoid', minotaur:'humanoid', snowman:'humanoid', mermaid:'humanoid',
    // blobs
    blob:'blob', slime:'blob', goo:'blob', jellyfish:'blob', starfish:'blob',
    // Persian
    'اسب':'quadruped','گرگ':'quadruped','سگ':'quadruped','گربه':'quadruped','شیر':'quadruped',
    'ببر':'quadruped','خرس':'quadruped','گوزن':'quadruped','بز':'quadruped','گوسفند':'quadruped',
    'گاو':'quadruped','خوک':'quadruped','گراز':'quadruped','شتر':'quadruped','فیل':'quadruped',
    'اسب آبی':'quadruped','گورخر':'quadruped','زرافه':'quadruped','میمون':'quadruped','گوریل':'quadruped',
    'اژدها':'quadruped','اژدر':'quadruped','خرگوش':'quadruped','کانگورو':'quadruped','روباه':'quadruped',
    'پرنده':'bird','عقاب':'bird','شاهین':'bird','جغد':'bird','کلاغ':'bird','اردک':'bird','غاز':'bird',
    'قو':'bird','مرغ':'bird','خروس':'bird','طاووس':'bird','فلامینگو':'bird','شترمرغ':'bird',
    'پنگوئن':'bird','گنجشک':'bird','کبوتر':'bird','طوطی':'bird','بوقلمون':'bird',
    'ماهی':'fish','کوسه':'fish','نهنگ':'fish','دلفین':'fish','قزل آلا':'fish',
    'مار':'serpent','افعی':'serpent','کرم':'serpent','مارماهی':'serpent',
    'حشره':'insect','سوسک':'insect','مورچه':'insect','زنبور':'insect','مگس':'insect','پروانه':'insect',
    'بید':'insect','جیرجیرک':'insect','ملخ':'insect','کفشدوزک':'insect','عنکبوت':'insect','عقرب':'insect',
    'مرد':'humanoid','زن':'humanoid','پسر':'humanoid','دختر':'humanoid','شاه':'humanoid','ملکه':'humanoid',
    'شاهزاده':'humanoid','شوالیه':'humanoid','جادوگر':'humanoid','ساحره':'humanoid','جن':'humanoid',
    'پری':'humanoid','فرشته':'humanoid','شیطان':'humanoid','روح':'humanoid','خون آشام':'humanoid',
    'ربات':'humanoid','فضانورد':'humanoid','نینجا':'humanoid','سامورایی':'humanoid','غول':'humanoid',
    'لجن':'blob','ژله':'blob'
  });

  var PALETTES = normDict({
    horse:{main:'#a98a68',belly:'#d8c9ae',dark:'#5d4630',accent:'#3a2c1c'},
    wolf:{main:'#8a8f98',belly:'#d8dde6',dark:'#3a3f4a',accent:'#5d6470'},
    dog:{main:'#9a7a52',belly:'#d8c9ae',dark:'#5d4630',accent:'#3a2c1c'},
    cat:{main:'#e8a33d',belly:'#f7e3c3',dark:'#8a5a28',accent:'#c47f28'},
    lion:{main:'#c98d45',belly:'#eed9ae',dark:'#6e4a26',accent:'#7a4a26'},
    tiger:{main:'#e08a3e',belly:'#f7ecd4',dark:'#3a2c1c',accent:'#141414',stripes:true},
    bear:{main:'#7a5a3d',belly:'#b08a5e',dark:'#453322',accent:'#2b2018'},
    deer:{main:'#b08954',belly:'#e8dcc0',dark:'#6e4f30',accent:'#e8e2d2',antlers:true},
    elephant:{main:'#9aa3ad',belly:'#c3ccd4',dark:'#5d6670',accent:'#e8e2d2',trunk:true},
    dragon:{main:'#c84a3a',belly:'#e8b48c',dark:'#7a2d22',accent:'#ffb03a',wings:'membrane',spikes:true,predator:true},
    fox:{main:'#e07a2e',belly:'#f7e8d8',dark:'#8a4a26',accent:'#f5f7fa'},
    rabbit:{main:'#b9c0c9',belly:'#f5f7fa',dark:'#7a828c',accent:'#f2a7b8',ears:'long'},
    bunny:{main:'#b9c0c9',belly:'#f5f7fa',dark:'#7a828c',accent:'#f2a7b8',ears:'long'},
    monkey:{main:'#9a7a52',belly:'#d8c9ae',dark:'#5d4630',accent:'#e8b48c'},
    snake:{main:'#57a64b',belly:'#bfe3a8',dark:'#2e6b34',accent:'#ffd83d'},
    cobra:{main:'#c9a86a',belly:'#eed9ae',dark:'#7a6238',accent:'#e5342b'},
    frog:{main:'#5da244',belly:'#e8f2c9',dark:'#2e6b34',accent:'#e8c54a'},
    turtle:{main:'#5d8a46',belly:'#a8c98a',dark:'#3f6b2d',accent:'#7a5c36',shell:true},
    spider:{main:'#3a3f4a',belly:'#b9c0c9',dark:'#14161a',accent:'#c1272d',legs:8},
    scorpion:{main:'#8a3b2e',belly:'#c97a54',dark:'#4a2018',accent:'#2b1410',legs:8,tail:'sting',predator:true},
    bee:{main:'#f2c230',belly:'#f7e3a1',dark:'#2b2018',accent:'#ffffff',stripes:true,wings:'insect'},
    pig:{main:'#f2a0b5',belly:'#fadce6',dark:'#c97a90',accent:'#8a4a5c'},
    shark:{main:'#7d8fa3',belly:'#f2f6f9',dark:'#46586b',accent:'#6b7e91'},
    whale:{main:'#5b7fa6',belly:'#d8e6f2',dark:'#31465e',accent:'#8fb4d8'},
    octopus:{main:'#c96a8a',belly:'#eec3d2',dark:'#8a4258',accent:'#f7e3ec'},
    crab:{main:'#d84a35',belly:'#f2b8a3',dark:'#8a2d1e',accent:'#e8735a'},
    owl:{main:'#9a7a52',belly:'#e8dcc0',dark:'#5d4630',accent:'#e8c54a'},
    penguin:{main:'#2b3440',belly:'#f5f7fa',dark:'#14161a',accent:'#ff8c1a'},
    duck:{main:'#ffd83d',belly:'#f7e3a1',dark:'#f0b41f',accent:'#ff8c1a'},
    'اسب':{main:'#a98a68',belly:'#d8c9ae',dark:'#5d4630',accent:'#3a2c1c'},
    'گرگ':{main:'#8a8f98',belly:'#d8dde6',dark:'#3a3f4a',accent:'#5d6470'},
    'شیر':{main:'#c98d45',belly:'#eed9ae',dark:'#6e4a26',accent:'#7a4a26'},
    'اژدها':{main:'#c84a3a',belly:'#e8b48c',dark:'#7a2d22',accent:'#ffb03a',wings:'membrane',spikes:true,predator:true},
    'مار':{main:'#57a64b',belly:'#bfe3a8',dark:'#2e6b34',accent:'#ffd83d'},
    'عقرب':{main:'#8a3b2e',belly:'#c97a54',dark:'#4a2018',accent:'#2b1410',legs:8,tail:'sting',predator:true},
    'اردک':{main:'#ffd83d',belly:'#f7e3a1',dark:'#f0b41f',accent:'#ff8c1a'},
    'خرگوش':{main:'#b9c0c9',belly:'#f5f7fa',dark:'#7a828c',accent:'#f2a7b8',ears:'long'}
  });

  var PART_WORDS = normDict({
    horn:'horns', antler:'antlers', wing:'wings', feather:'feathers', tail:'tail',
    mane:'mane', crest:'crest', spike:'spikes', claw:'claws', fang:'fangs', tusk:'tusks',
    trunk:'trunk', beak:'beak', antenna:'antennae', shell:'shell', scale:'scales',
    beard:'beard', whisker:'whiskers', sting:'sting', tongue:'tongue', fin:'fins', neck:'neck',
    'شاخ':'horns','شاخدار':'horns','دم':'tail','بال':'wings','بالدار':'wings','پر':'feathers',
    'منقار':'beak','خرطوم':'trunk','صدف':'shell','فلس':'scales','یال':'mane','چنگال':'claws',
    'نیش':'sting','دندان':'fangs','ریش':'beard','سبیل':'mustache','زبان':'tongue',
    'گوش':'ears','پوزه':'snout','سم':'sting','تیغ':'spikes','کاکل':'crest','گردن':'neck'
  });
  var COLOR_WORDS = normDict({
    red:'#d42a20', blue:'#2456c8', green:'#3fa362', yellow:'#ffd83d', orange:'#ff8c1a',
    purple:'#7a3fd4', violet:'#b45fd8', pink:'#ff8fc0', white:'#f5f7fa', black:'#23242c',
    gold:'#f2c230', golden:'#f2c230', silver:'#c9ced6', gray:'#9aa3ad', grey:'#9aa3ad',
    brown:'#8a5a34', turquoise:'#2ec4b6', cyan:'#3ec6e0', crimson:'#c1272d', azure:'#3e9be8',
    emerald:'#2ea86a', ruby:'#c1272d', lime:'#9ed84a', indigo:'#4b3f9e', magenta:'#d44ac8',
    beige:'#e8dcc0', tan:'#c8a876', olive:'#8a9a4a', maroon:'#7a2430', peach:'#ffcf9e', lavender:'#cbb8ff',
    'قرمز':'#d42a20','آبی':'#2456c8','سبز':'#3fa362','زرد':'#ffd83d','نارنجی':'#ff8c1a',
    'بنفش':'#7a3fd4','صورتی':'#ff8fc0','سفید':'#f5f7fa','سیاه':'#23242c','طلایی':'#f2c230',
    'نقره‌ای':'#c9ced6','خاکستری':'#9aa3ad','قهوه‌ای':'#8a5a34','فیروزه‌ای':'#2ec4b6',
    'لاجوردی':'#2456c8','زمردی':'#2ea86a','عنابی':'#7a2430','کرم':'#e8dcc0'
  });
  var SIZE_WORDS = normDict({
    giant:2.1, huge:1.7, massive:1.8, colossal:2.2, big:1.4, large:1.4,
    small:0.65, tiny:0.45, mini:0.5, micro:0.4, dwarf:0.6,
    'غول':2.0,'غول پیکر':2.1,'غولپیکر':2.1,'عظیم':1.8,'بزرگ':1.4,'کوچک':0.65,'ریز':0.45,'کوتوله':0.6
  });
  var MATERIAL_WORDS = normDict({  // substring -> element
    fire:'fire', flame:'fire', fiery:'fire', blaze:'fire', lava:'fire', magma:'fire', ember:'fire',
    ice:'water', icy:'water', frozen:'water', frost:'water', snow:'water',
    stone:'earth', rock:'earth', rocky:'earth', earth:'earth', terra:'earth', sand:'earth',
    wind:'air', air:'air', cloud:'air', sky:'air', storm:'air', thunder:'air', lightning:'air',
    'آتشین':'fire','آتشی':'fire','یخی':'water','برفی':'water','سنگی':'earth','چوبی':'earth',
    'فلزی':'earth','آهنی':'earth','ابری':'air','باد':'air'
  });
  var NUMBER_WORDS = normDict({
    one:1, two:2, three:3, four:4, five:5, six:6,
    'یک':1,'تک':1,'دو':2,'سه':3,'چهار':4,'پنج':5,'شش':6,'جفت':2
  });
  var ACCESSORY_WORDS = normDict({
    crown:'crown', hat:'hat', cap:'hat', cape:'cape', cloak:'cape', sword:'sword', blade:'sword', gem:'gem',
    'تاج':'crown','کلاه':'hat','شنل':'cape','شمشیر':'sword','جواهر':'gem','شال':'scarf'
  });
  var PREDATOR_WORDS = normDict({
    predator:1, hunter:1, killer:1, raptor:1, carnivore:1, venom:1,
    'درنده':1,'شکارچی':1,'قاتل':1,'چنگال':1,'نیش':1
  });


  // --- MASSIVE LEXICON EXPANSION -------------------------------------------
  // Hundreds of extra meaning fragments (EN + FA). Every fragment multiplies
  // the space of buildable beings: plans x palettes x parts x counts x sizes
  // x colors x elements runs into the millions of distinct creatures, and
  // morphology (saurus-, ptera-, hydro-, -mahi...) recognises compounds that
  // were never listed at all. extendDict never overwrites the hand-tuned
  // originals above.
  function extendDict(target, extra) {
    var ex = normDict(extra);
    for (var k in ex) if (ex.hasOwnProperty(k) && !target.hasOwnProperty(k)) target[k] = ex[k];
  }

  extendDict(PLAN_WORDS, {
    // quadrupeds: rodents, small mammals, cats, dogs, hoofed beasts, primates
    fox:'quadruped', rat:'quadruped', mouse:'quadruped', hamster:'quadruped', gerbil:'quadruped',
    squirrel:'quadruped', chipmunk:'quadruped', porcupine:'quadruped', beaver:'quadruped',
    otter:'quadruped', ferret:'quadruped', weasel:'quadruped', mink:'quadruped', mole:'quadruped',
    hedgehog:'quadruped', shrew:'quadruped', marmot:'quadruped', cheetah:'quadruped', leopard:'quadruped',
    jaguar:'quadruped', panther:'quadruped', lynx:'quadruped', cougar:'quadruped', puma:'quadruped',
    ocelot:'quadruped', serval:'quadruped', hyena:'quadruped', jackal:'quadruped', coyote:'quadruped',
    dingo:'quadruped', mongoose:'quadruped', meerkat:'quadruped', badger:'quadruped', wolverine:'quadruped',
    antelope:'quadruped', gazelle:'quadruped', impala:'quadruped', wildebeest:'quadruped', gnu:'quadruped',
    okapi:'quadruped', bison:'quadruped', yak:'quadruped', reindeer:'quadruped', caribou:'quadruped',
    elk:'quadruped', stag:'quadruped', ibex:'quadruped', mare:'quadruped', stallion:'quadruped',
    foal:'quadruped', colt:'quadruped', pony:'quadruped', mule:'quadruped', mustang:'quadruped',
    ox:'quadruped', baboon:'quadruped', mandrill:'quadruped', chimp:'quadruped', bonobo:'quadruped',
    orangutan:'quadruped', gibbon:'quadruped', lemur:'quadruped', marmoset:'quadruped',
    aardvark:'quadruped', armadillo:'quadruped', pangolin:'quadruped', sloth:'quadruped',
    anteater:'quadruped', platypus:'quadruped', echidna:'quadruped', wombat:'quadruped',
    koala:'quadruped', wallaby:'quadruped', quokka:'quadruped', capybara:'quadruped',
    panda:'quadruped', raccoon:'quadruped', skunk:'quadruped', opossum:'quadruped',
    walrus:'quadruped', sealion:'quadruped', sabertooth:'quadruped', mammoth:'quadruped',
    cerberus:'quadruped', manticore:'quadruped', wyvern:'quadruped', drake:'quadruped',
    fenrir:'quadruped', jackalope:'quadruped', chupacabra:'quadruped', kitsune:'quadruped',
    tanuki:'quadruped', qilin:'quadruped', crocodile:'quadruped', alligator:'quadruped',
    // morphology: anything ending in -saurus / containing dino- is a great beast
    saurus:'quadruped', dino:'quadruped',
    // birds
    heron:'bird', egret:'bird', ibis:'bird', pelican:'bird', albatross:'bird', condor:'bird',
    kestrel:'bird', osprey:'bird', buzzard:'bird', woodpecker:'bird', toucan:'bird', hornbill:'bird',
    puffin:'bird', quail:'bird', pheasant:'bird', grouse:'bird', peafowl:'bird', lyrebird:'bird',
    cassowary:'bird', emu:'bird', kiwi:'bird', shoebill:'bird', magpie:'bird', finch:'bird',
    canary:'bird', hummingbird:'bird', swift:'bird', swallow:'bird', lark:'bird', nightingale:'bird',
    thrush:'bird', blackbird:'bird', starling:'bird', sunbird:'bird', kookaburra:'bird',
    cockatoo:'bird', macaw:'bird', lovebird:'bird', quetzal:'bird', grebe:'bird', coot:'bird',
    sandpiper:'bird', plover:'bird', lapwing:'bird', gull:'bird', tern:'bird', loon:'bird',
    petrel:'bird', shearwater:'bird', gannet:'bird', cormorant:'bird', frigatebird:'bird',
    dodo:'bird', moa:'bird', harpy:'bird', roc:'bird', thunderbird:'bird', ptera:'bird',
    // fish & sea life
    tuna:'fish', mackerel:'fish', sardine:'fish', anchovy:'fish', herring:'fish',
    anglerfish:'fish', stingray:'fish', manta:'fish', skate:'fish', flounder:'fish',
    halibut:'fish', bass:'fish', perch:'fish', pike:'fish', carp:'fish', tilapia:'fish',
    koi:'fish', guppy:'fish', piranha:'fish', barracuda:'fish', swordfish:'fish',
    marlin:'fish', grouper:'fish', snapper:'fish', puffer:'fish', lionfish:'fish',
    clownfish:'fish', mullet:'fish', sturgeon:'fish', coelacanth:'fish', hagfish:'fish',
    lamprey:'fish', mudskipper:'fish', narwhal:'fish', beluga:'fish', orca:'fish',
    porpoise:'fish', manatee:'fish', dugong:'fish', seahorse:'fish', leviathan:'fish',
    // serpents, reptiles, amphibians
    adder:'serpent', mamba:'serpent', rattlesnake:'serpent', kingsnake:'serpent',
    coralsnake:'serpent', anaconda:'serpent', boa:'serpent', seasnake:'serpent',
    lizard:'serpent', gecko:'serpent', chameleon:'serpent', iguana:'serpent', skink:'serpent',
    monitor:'serpent', salamander:'serpent', newt:'serpent', axolotl:'serpent', lindworm:'serpent',
    jormungandr:'serpent', frog:'quadruped', toad:'quadruped',
    // insects, arachnids, crustaceans
    cicada:'insect', earwig:'insect', silverfish:'insect', cockroach:'insect', roach:'insect',
    termite:'insect', dragonfly:'insect', damselfly:'insect', mayfly:'insect', horsefly:'insect',
    mosquito:'insect', gnat:'insect', mantis:'insect', tarantula:'insect', millipede:'insect',
    glowworm:'insect', ladybird:'insect', aphid:'insect', louse:'insect', flea:'insect',
    caterpillar:'insect', larva:'insect', crab:'insect', lobster:'insect', shrimp:'insect',
    prawn:'insect', krill:'insect', isopod:'insect',
    // people & humanoids
    sailor:'humanoid', soldier:'humanoid', doctor:'humanoid', teacher:'humanoid', farmer:'humanoid',
    baker:'humanoid', chef:'humanoid', artist:'humanoid', painter:'humanoid', singer:'humanoid',
    dancer:'humanoid', actor:'humanoid', athlete:'humanoid', runner:'humanoid', swimmer:'humanoid',
    pilot:'humanoid', hunter:'humanoid', fisherman:'humanoid', shepherd:'humanoid',
    emperor:'humanoid', sultan:'humanoid', pharaoh:'humanoid', priest:'humanoid', monk:'humanoid',
    nun:'humanoid', warrior:'humanoid', gladiator:'humanoid', archer:'humanoid', mage:'humanoid',
    sorcerer:'humanoid', warlock:'humanoid', shaman:'humanoid', druid:'humanoid', bard:'humanoid',
    rogue:'humanoid', assassin:'humanoid', thief:'humanoid', bandit:'humanoid', outlaw:'humanoid',
    detective:'humanoid', officer:'humanoid', policeman:'humanoid', policewoman:'humanoid',
    firefighter:'humanoid', scientist:'humanoid', inventor:'humanoid', engineer:'humanoid',
    mechanic:'humanoid', blacksmith:'humanoid', carpenter:'humanoid', plumber:'humanoid',
    baby:'humanoid', child:'humanoid', kid:'humanoid', alien:'humanoid', martian:'humanoid',
    djinn:'humanoid', genie:'humanoid', werewolf:'humanoid', mummy:'humanoid', skeleton:'humanoid',
    golem:'humanoid', automaton:'humanoid', android:'humanoid', cyborg:'humanoid', sprite:'humanoid',
    dryad:'humanoid', naiad:'humanoid', nereid:'humanoid', valkyrie:'humanoid', amazon:'humanoid',
    siren:'humanoid', faun:'humanoid', satyr:'humanoid', dwarf:'humanoid', hobbit:'humanoid',
    gnome:'humanoid', leprechaun:'humanoid', orc:'humanoid', banshee:'humanoid', yeti:'humanoid',
    bigfoot:'humanoid', snowman:'humanoid', merman:'humanoid',
    // blobs & sea blobs
    ooze:'blob', amoeba:'blob', anemone:'blob', coral:'blob', barnacle:'blob', oyster:'blob',
    mussel:'blob', clam:'blob', scallop:'blob', snail:'blob', slug:'blob', sponge:'blob',
    urchin:'blob', jelly:'blob', leech:'blob', octopus:'blob', squid:'blob',
    cuttlefish:'blob', nautilus:'blob',
    // Persian — quadrupeds
    'سیاهگوش':'quadruped','پلنگ':'quadruped','یوزپلنگ':'quadruped','گورکن':'quadruped',
    'راسو':'quadruped','سمور':'quadruped','سنجاب':'quadruped','موش':'quadruped','همستر':'quadruped',
    'جوجه‌تیغی':'quadruped','خارپشت':'quadruped','کرگدن':'quadruped','شامپانزه':'quadruped',
    'اورانگوتان':'quadruped','لمور':'quadruped','آهو':'quadruped','غزال':'quadruped',
    'گاومیش':'quadruped','گوساله':'quadruped','بره':'quadruped','بزغاله':'quadruped',
    'لاما':'quadruped','آلپاکا':'quadruped','یاک':'quadruped','پاندا':'quadruped',
    'گوریل' :'quadruped','والروس':'quadruped','فوک':'quadruped',
    // Persian — birds
    'مرغابی':'bird','کبک':'bird','بلدرچین':'bird','قرقاول':'bird','پلیکان':'bird',
    'آلباتروس':'bird','کندور':'bird','لک‌لک':'bird','حواصیل':'bird','درنا':'bird',
    'کرکس':'bird','لاشخور':'bird','دارکوب':'bird','توکان':'bird','پفین':'bird','هدهد':'bird',
    'قناری':'bird','بلبل':'bird','قمری':'bird','فاخته':'bird','پرستو':'bird','چلچله':'bird','زاغ':'bird',
    // Persian — fish & sea
    'کپور':'fish','سفره‌ماهی':'fish','اختاپوس':'blob','اسکویید':'blob','قزلآلا':'fish',
    // Persian — serpents & reptiles
    'بوآ':'serpent','پیتون':'serpent','آناکوندا':'serpent','کبری':'serpent','لاک‌پشت':'quadruped',
    'سنگ‌پشت':'quadruped','آفتاب‌پرست':'serpent','مارمولک':'serpent','وزغ':'quadruped',
    'قورباغه':'quadruped','سمندر':'serpent','سوسمار':'serpent','تمساح':'quadruped','کروکودیل':'quadruped',
    // Persian — insects & sea creepy-crawlies
    'خرچنگ':'insect','میگو':'insect','پشه':'insect','هزارپا':'insect','خرخاکی':'insect',
    'رتیل':'insect','کژدم':'insect','پیله':'blob','اسفنج':'blob','مرجان':'blob','شقایق':'blob',
    // Persian — people
    'دزد':'humanoid','راهزن':'humanoid','پزشک':'humanoid','معلم':'humanoid','کشاورز':'humanoid',
    'نانوا':'humanoid','آشپز':'humanoid','ماهیگیر':'humanoid','چوپان':'humanoid','سرباز':'humanoid',
    'امپراتور':'humanoid','وزیر':'humanoid','فرعون':'humanoid','قهرمان':'humanoid','پهلوان':'humanoid',
    'دلاور':'humanoid','انسان':'humanoid','آدم':'humanoid','فضایی':'humanoid','بیگانه':'humanoid',
    'کوتوله':'humanoid','شکارچی':'humanoid','کودک':'humanoid'
  });

  extendDict(PALETTES, {
    zebra:{main:'#f5f7fa',belly:'#ffffff',dark:'#23242c',accent:'#141414',stripes:true},
    giraffe:{main:'#e8b45a',belly:'#f7e3b0',dark:'#8a5a28',accent:'#6e3f16',scales:true},
    cheetah:{main:'#eec27a',belly:'#fbf3dd',dark:'#8a5a28',accent:'#2b2018',scales:true},
    leopard:{main:'#e0a44a',belly:'#f7ecd4',dark:'#7a4a1e',accent:'#3a2c1c',scales:true},
    jaguar:{main:'#d4903a',belly:'#f2ddba',dark:'#6e3f16',accent:'#2b2018',scales:true},
    panther:{main:'#24242e',belly:'#3a3a48',dark:'#101016',accent:'#0a0a0e'},
    hyena:{main:'#c9a876',belly:'#e8dcc0',dark:'#7a5c36',accent:'#453322',spikes:true,mane:true},
    kangaroo:{main:'#c9a876',belly:'#f2e8d8',dark:'#7a5c36',accent:'#5d4630',ears:'long',tail:'long'},
    koala:{main:'#9aa3ad',belly:'#dfe6ec',dark:'#5d6670',accent:'#3a3f4a'},
    panda:{main:'#f5f7fa',belly:'#ffffff',dark:'#23242c',accent:'#141414'},
    raccoon:{main:'#9aa3ad',belly:'#dfe6ec',dark:'#5d6670',accent:'#23242c',tail:'bushy'},
    skunk:{main:'#23242c',belly:'#3a3a48',dark:'#101016',accent:'#f5f7fa',stripes:true,tail:'bushy'},
    hedgehog:{main:'#8a6a45',belly:'#d8c9ae',dark:'#453322',accent:'#e8e2d2',spikes:true},
    porcupine:{main:'#6e5138',belly:'#b08a5e',dark:'#2b2018',accent:'#e8e2d2',spikes:true,mane:true},
    beaver:{main:'#8a5a34',belly:'#c9a876',dark:'#453322',accent:'#2b2018'},
    otter:{main:'#7a5230',belly:'#c9a876',dark:'#3a2c1c',accent:'#e8dcc0'},
    badger:{main:'#8a8f98',belly:'#e8e2d2',dark:'#23242c',accent:'#f5f7fa',stripes:true},
    wolverine:{main:'#6e5138',belly:'#b08a5e',dark:'#2b2018',accent:'#141414',predator:true},
    mongoose:{main:'#a98a68',belly:'#d8c9ae',dark:'#5d4630',accent:'#3a2c1c'},
    meerkat:{main:'#d8b98a',belly:'#f7ecd4',dark:'#8a5a28',accent:'#453322',stripes:true},
    coyote:{main:'#b08954',belly:'#e8dcc0',dark:'#6e4f30',accent:'#3a2c1c'},
    jackal:{main:'#c9a876',belly:'#eed9ae',dark:'#7a5c36',accent:'#2b2018'},
    antelope:{main:'#c9974f',belly:'#f2e3c8',dark:'#7a4a1e',accent:'#f7f7f2',horns:2},
    gazelle:{main:'#dca85c',belly:'#f7ecd4',dark:'#8a5a28',accent:'#ffffff',horns:2},
    impala:{main:'#c98d45',belly:'#f7e3c3',dark:'#6e4a26',accent:'#ffffff',horns:2},
    wildebeest:{main:'#6b5a48',belly:'#9a8a7a',dark:'#3a2c20',accent:'#e8e2d2',horns:2,mane:true},
    okapi:{main:'#4a2c33',belly:'#e8e2d2',dark:'#2b1418',accent:'#f5f7fa',stripes:true},
    bison:{main:'#6e4a2c',belly:'#a87c50',dark:'#3a2415',accent:'#2b2018',horns:2,mane:true},
    yak:{main:'#4a3b2c',belly:'#7a6a55',dark:'#2b2018',accent:'#d8c9ae',horns:2,mane:true},
    buffalo:{main:'#5d5148',belly:'#8a7d70',dark:'#33291f',accent:'#d8c9ae',horns:2},
    moose:{main:'#6e4a2c',belly:'#a87c50',dark:'#3a2415',accent:'#c9a876',antlers:true},
    elk:{main:'#8a6a45',belly:'#d8c9ae',dark:'#4a3420',accent:'#e8e2d2',antlers:true},
    reindeer:{main:'#9a7a52',belly:'#e8dcc0',dark:'#5d4630',accent:'#f5f7fa',antlers:true},
    caribou:{main:'#8a7358',belly:'#e8dcc0',dark:'#4a3b2c',accent:'#f5f7fa',antlers:true},
    ibex:{main:'#9a8a7a',belly:'#e8e2d2',dark:'#5d5148',accent:'#d8c9ae',horns:2},
    baboon:{main:'#9a8a7a',belly:'#d8c9ae',dark:'#5d5148',accent:'#3a5a8a',mane:true},
    mandrill:{main:'#7a6a8a',belly:'#c9b8d8',dark:'#3a2c4a',accent:'#c1272d',mane:true},
    chimp:{main:'#5d4630',belly:'#a87c50',dark:'#2b2018',accent:'#e8b48c'},
    orangutan:{main:'#c96a2e',belly:'#e8a86a',dark:'#7a3f16',accent:'#f2c9a8'},
    gibbon:{main:'#2b2b33',belly:'#e8e2d2',dark:'#14161a',accent:'#f5f7fa'},
    lemur:{main:'#b9c0c9',belly:'#f5f7fa',dark:'#5d6670',accent:'#23242c',stripes:true,tail:'bushy',ears:'long'},
    aardvark:{main:'#c9a876',belly:'#e8dcc0',dark:'#8a6a45',accent:'#5d4630',ears:'long'},
    armadillo:{main:'#9aa3ad',belly:'#c9b8a8',dark:'#5d6670',accent:'#e8b48c',shell:true},
    pangolin:{main:'#8a7a5c',belly:'#c9b896',dark:'#5d4f38',accent:'#e8dcc0',scales:true,shell:true},
    sloth:{main:'#8a7a5c',belly:'#b8a888',dark:'#4a3b2c',accent:'#a8c98a'},
    anteater:{main:'#9a8a7a',belly:'#c9b896',dark:'#5d5148',accent:'#e8e2d2',tail:'bushy'},
    platypus:{main:'#6e5a48',belly:'#a88a6a',dark:'#3a2c20',accent:'#e8b48c',beak:true},
    echidna:{main:'#6e5138',belly:'#b08a5e',dark:'#2b2018',accent:'#e8dcc0',spikes:true},
    wombat:{main:'#9a7a52',belly:'#c9a876',dark:'#5d4630',accent:'#2b2018'},
    quokka:{main:'#b08954',belly:'#e8dcc0',dark:'#6e4f30',accent:'#f2e8d8'},
    capybara:{main:'#9a6a3d',belly:'#c9a876',dark:'#5d3a1e',accent:'#2b2018'},
    rat:{main:'#9aa3ad',belly:'#d8dde6',dark:'#5d6670',accent:'#f2a7b8',tail:'long'},
    mouse:{main:'#b9c0c9',belly:'#f5f7fa',dark:'#7a828c',accent:'#f2a7b8',tail:'long'},
    hamster:{main:'#e8b45a',belly:'#fbf3dd',dark:'#a87c2e',accent:'#ffffff'},
    squirrel:{main:'#b46a35',belly:'#f2d8b8',dark:'#6e3f16',accent:'#ffffff',tail:'bushy'},
    chipmunk:{main:'#c9974f',belly:'#f7ecd4',dark:'#7a4a1e',accent:'#ffffff',stripes:true,tail:'bushy'},
    ferret:{main:'#e8d8c0',belly:'#ffffff',dark:'#b08954',accent:'#f2a0b5'},
    weasel:{main:'#a85a2e',belly:'#f7e3c3',dark:'#6e3416',accent:'#ffffff'},
    mink:{main:'#5d4630',belly:'#a87c50',dark:'#2b2018',accent:'#d8c9ae'},
    mole:{main:'#5d6670',belly:'#8a97a3',dark:'#2b3440',accent:'#f2a7b8'},
    marmot:{main:'#a88a68',belly:'#d8c9ae',dark:'#6b5138',accent:'#453322'},
    ocelot:{main:'#e0a44a',belly:'#f7ecd4',dark:'#8a5a28',accent:'#2b2018',scales:true},
    serval:{main:'#e8b45a',belly:'#fbf3dd',dark:'#a87c2e',accent:'#141414',ears:'long'},
    cougar:{main:'#b08954',belly:'#e8dcc0',dark:'#6e4f30',accent:'#3a2c1c'},
    gorilla:{main:'#3a3a42',belly:'#5d5d6b',dark:'#1c1c22',accent:'#8a8a96',ears:'none',bulk:1.3},
    sabertooth:{main:'#d8b98a',belly:'#f7e3c3',dark:'#8a6a45',accent:'#f5f7fa',fangs:true},
    mammoth:{main:'#7a5a3d',belly:'#a87c50',dark:'#453322',accent:'#e8e2d2',trunk:true,tusks:true,mane:true},
    walrus:{main:'#9a7a5e',belly:'#c9a876',dark:'#5d4630',accent:'#f5f7fa',tusks:true},
    seal:{main:'#9aa3ad',belly:'#dfe6ec',dark:'#5d6670',accent:'#f5f7fa'},
    goat:{main:'#e8e2d2',belly:'#f7f3ea',dark:'#7a6a55',accent:'#5d4630',horns:2,beard:true},
    sheep:{main:'#f7f3ea',belly:'#ffffff',dark:'#d8c9ae',accent:'#3a2c1c',mane:true},
    llama:{main:'#e8dcc0',belly:'#f7eeda',dark:'#a88a68',accent:'#6b5138',neck:true,mane:true},
    camel:{main:'#d8b98a',belly:'#eed9ae',dark:'#8a6a45',accent:'#5d4630',neck:true},
    donkey:{main:'#9aa3ad',belly:'#d8dde6',dark:'#5d6670',accent:'#e8e2d2',ears:'long',mane:true},
    boar:{main:'#5d4630',belly:'#8a6a45',dark:'#2b2018',accent:'#d8c9ae',tusks:true,mane:true},
    rhino:{main:'#9aa3ad',belly:'#c3ccd4',dark:'#5d6670',accent:'#e8e2d2',horns:1,scales:true},
    hippo:{main:'#b08a9a',belly:'#d8bcc9',dark:'#6e4a5a',accent:'#e8d8de',tusks:true},
    // birds
    peacock:{main:'#2b6ac8',belly:'#5ea8e8',dark:'#14407a',accent:'#2ea86a',crest:true,tail:'fan'},
    flamingo:{main:'#ff8fc0',belly:'#ffc2da',dark:'#e05a8a',accent:'#23242c',beak:true},
    ostrich:{main:'#8a7a68',belly:'#d8c9ae',dark:'#4a3b2c',accent:'#f5f7fa',neck:true},
    emu:{main:'#7a6a55',belly:'#b8a888',dark:'#453322',accent:'#2b2018',neck:true},
    puffin:{main:'#3a3f4a',belly:'#f5f7fa',dark:'#14161a',accent:'#ff8c1a',beak:true},
    toucan:{main:'#23242c',belly:'#f5f7fa',dark:'#101016',accent:'#ffd83d',beak:true},
    pelican:{main:'#f7f3ea',belly:'#ffffff',dark:'#d8c9ae',accent:'#ff8c1a',beak:true},
    stork:{main:'#f5f7fa',belly:'#ffffff',dark:'#23242c',accent:'#c1272d',beak:true,neck:true},
    heron:{main:'#9aa3ad',belly:'#e8e2d2',dark:'#5d6670',accent:'#ffd83d',beak:true,neck:true},
    eagle:{main:'#7a5230',belly:'#c9a876',dark:'#453322',accent:'#f5f7fa',beak:true},
    falcon:{main:'#8a97a3',belly:'#e8e2d2',dark:'#4a5560',accent:'#ffd83d',beak:true},
    vulture:{main:'#3a2c20',belly:'#6e5138',dark:'#1c1410',accent:'#e8a88a',beak:true},
    condor:{main:'#23242c',belly:'#3a3a48',dark:'#101016',accent:'#f5f7fa',beak:true},
    woodpecker:{main:'#c1272d',belly:'#f7e3c3',dark:'#7a1a20',accent:'#23242c',crest:true,beak:true},
    hummingbird:{main:'#2ec4a6',belly:'#bfeee2',dark:'#147a5e',accent:'#d44ac8',wings:'insect'},
    kiwi:{main:'#7a5a3d',belly:'#a87c50',dark:'#453322',accent:'#e8dcc0',beak:true},
    cassowary:{main:'#2b3a5e',belly:'#3a4a7a',dark:'#141c2e',accent:'#7fd4ff',crest:true,beak:true},
    macaw:{main:'#2456c8',belly:'#e83a3a',dark:'#14407a',accent:'#ffd83d',beak:true},
    cockatoo:{main:'#f5f7fa',belly:'#ffffff',dark:'#d8dde6',accent:'#ffd83d',crest:true,beak:true},
    parrot:{main:'#3fa362',belly:'#bfe8c9',dark:'#1f6b3a',accent:'#e83a3a',beak:true},
    canary:{main:'#ffd83d',belly:'#fff3b0',dark:'#f0b41f',accent:'#ff8c1a',beak:true},
    swallow:{main:'#2b4a8a',belly:'#f5f7fa',dark:'#14407a',accent:'#c1272d',tail:'fan'},
    quail:{main:'#b08954',belly:'#e8dcc0',dark:'#6e4f30',accent:'#2b2018',crest:true,beak:true},
    pheasant:{main:'#c8432a',belly:'#e8c98a',dark:'#7a2415',accent:'#2ea86a',crest:true,beak:true,tail:'fan'},
    turkey:{main:'#6e4a2c',belly:'#a87c50',dark:'#3a2415',accent:'#c1272d',tail:'fan',beak:true},
    chicken:{main:'#f7f3ea',belly:'#ffffff',dark:'#d8c9ae',accent:'#c1272d',crest:true,beak:true},
    rooster:{main:'#e05a2a',belly:'#f7e3c3',dark:'#8a3414',accent:'#2b6ac8',crest:true,beak:true,tail:'fan'},
    goose:{main:'#e8e2d2',belly:'#f5f7fa',dark:'#a89a7a',accent:'#ff8c1a',beak:true,neck:true},
    swan:{main:'#f5f7fa',belly:'#ffffff',dark:'#dfe6ec',accent:'#ff8c1a',beak:true,neck:true},
    crane:{main:'#b9c0c9',belly:'#e8e2d2',dark:'#6b7a8a',accent:'#c1272d',beak:true,neck:true},
    ibis:{main:'#f7f3ea',belly:'#ffffff',dark:'#d8c9ae',accent:'#c1272d',beak:true},
    shoebill:{main:'#8aa3ad',belly:'#c9d8de',dark:'#4a5d66',accent:'#d8c9ae',beak:true},
    kookaburra:{main:'#9a7a52',belly:'#f2e8d8',dark:'#5d4630',accent:'#7a3f16',beak:true},
    gull:{main:'#dfe6ec',belly:'#ffffff',dark:'#9aa3ad',accent:'#ffd83d',beak:true},
    albatross:{main:'#f5f7fa',belly:'#ffffff',dark:'#33333d',accent:'#f2a83a',beak:true,wings:'feather'},
    dodo:{main:'#9a8a7a',belly:'#c9b896',dark:'#5d5148',accent:'#3a2c20',beak:true},
    // fish & sea
    tuna:{main:'#4a7ac8',belly:'#dfe9f7',dark:'#24447a',accent:'#c9ced6',scales:true},
    salmon:{main:'#e88a7a',belly:'#f7d8c9',dark:'#a85a4a',accent:'#c9ced6',scales:true},
    clownfish:{main:'#ff8c1a',belly:'#ffd8a8',dark:'#e06a08',accent:'#f5f7fa',stripes:true},
    anglerfish:{main:'#3a3a48',belly:'#5d5d6b',dark:'#1c1c22',accent:'#bfe9ff',glow:true,spikes:true},
    pufferfish:{main:'#c8c96a',belly:'#f2efc9',dark:'#8a8a3a',accent:'#ffffff',spikes:true},
    lionfish:{main:'#e8735a',belly:'#f7e3c3',dark:'#a83a24',accent:'#f5f7fa',stripes:true,spikes:true},
    barracuda:{main:'#9aa3ad',belly:'#e8e2d2',dark:'#5d6670',accent:'#dfe6ec',predator:true,fangs:true,scales:true},
    swordfish:{main:'#5d7a9e',belly:'#dfe9f7',dark:'#2b4a66',accent:'#c9ced6',beak:true},
    piranha:{main:'#a8b8a8',belly:'#e83a3a',dark:'#4a5d4a',accent:'#f5f7fa',fangs:true,predator:true},
    carp:{main:'#9a8a4a',belly:'#d8c98a',dark:'#5d5228',accent:'#e8ddb0',scales:true},
    koi:{main:'#f5f7fa',belly:'#ffcab0',dark:'#ff8c1a',accent:'#ff5a2a',scales:true},
    goldfish:{main:'#ff9a2a',belly:'#ffd8a8',dark:'#e07a1a',accent:'#fff3e0'},
    catfish:{main:'#7a828c',belly:'#c9ced6',dark:'#3a3f4a',accent:'#e8ddc9',whiskers:true},
    sturgeon:{main:'#8a97a3',belly:'#c9ced6',dark:'#4a5560',accent:'#e8ddc9',scales:true},
    orca:{main:'#23242c',belly:'#f5f7fa',dark:'#101016',accent:'#f5f7fa',predator:true},
    narwhal:{main:'#b9c0c9',belly:'#e8e2d2',dark:'#6b7a8a',accent:'#f5f7fa',horns:1},
    beluga:{main:'#f5f7fa',belly:'#ffffff',dark:'#dfe6ec',accent:'#bfe4ff'},
    dolphin:{main:'#7d9ab8',belly:'#e8f2f9',dark:'#3e5d7a',accent:'#bfe4ff'},
    stingray:{main:'#8a7a68',belly:'#e8dcc0',dark:'#4a3b2c',accent:'#2b2018',tail:'sting'},
    manta:{main:'#2b3440',belly:'#f5f7fa',dark:'#14161a',accent:'#dfe6ec'},
    manatee:{main:'#8a97a3',belly:'#c9ced6',dark:'#4a5560',accent:'#dfe6ec'},
    squid:{main:'#e88a7a',belly:'#f7c9b8',dark:'#a85a4a',accent:'#ffd8a8',fins:true},
    jellyfish:{main:'#f2a8c8',belly:'#ffd8e8',dark:'#d478a8',accent:'#bfe9ff',glow:true},
    lobster:{main:'#c8432a',belly:'#e8735a',dark:'#7a2415',accent:'#ffb03a',claws:true,legs:10,predator:true},
    shrimp:{main:'#f2a88a',belly:'#ffd8c9',dark:'#c96a4a',accent:'#ffffff',legs:10},
    snail:{main:'#b8c98a',belly:'#e8f2c9',dark:'#6b8a4a',accent:'#8a5a34',shell:true},
    slug:{main:'#e8a54a',belly:'#f7c98a',dark:'#a86a28',accent:'#d89a45'},
    // reptiles & amphibians
    python:{main:'#b8a86a',belly:'#e8ddb0',dark:'#6e5a34',accent:'#453322',scales:true},
    rattlesnake:{main:'#a88a5c',belly:'#d8c9a8',dark:'#5d4a2c',accent:'#2b2018',scales:true,tail:'sting',predator:true},
    mamba:{main:'#3a5a3a',belly:'#a8c98a',dark:'#1c2e1c',accent:'#ffd83d',predator:true},
    anaconda:{main:'#4a6b3a',belly:'#9ab87a',dark:'#24351c',accent:'#d8c98a',scales:true},
    boa:{main:'#c9a876',belly:'#eed9ae',dark:'#7a5a34',accent:'#453322',scales:true},
    lizard:{main:'#5da244',belly:'#bfe3a8',dark:'#2e6b34',accent:'#ffd83d',scales:true},
    gecko:{main:'#f2a54a',belly:'#ffd8a8',dark:'#c96a1e',accent:'#ffffff',scales:true},
    chameleon:{main:'#5da244',belly:'#a8e08a',dark:'#2e6b34',accent:'#e8c54a',scales:true,crest:true},
    iguana:{main:'#4a9e4a',belly:'#a8d89a',dark:'#276b27',accent:'#ffd83d',scales:true,crest:true,spikes:true},
    skink:{main:'#8a9a8a',belly:'#d8e2d8',dark:'#4a5d4a',accent:'#c9ced6',scales:true},
    toad:{main:'#8a9a4a',belly:'#d8e2b8',dark:'#4a5d28',accent:'#e8c54a',scales:true},
    salamander:{main:'#e8732a',belly:'#2b2018',dark:'#a83e12',accent:'#23242c',scales:true},
    axolotl:{main:'#ffb8d8',belly:'#ffd8ec',dark:'#e88ab8',accent:'#f5f7fa',crest:true},
    crocodile:{main:'#6b8a4a',belly:'#b8c98a',dark:'#354d24',accent:'#f5f7fa',scales:true,fangs:true,spikes:true,predator:true},
    alligator:{main:'#5d7a4a',belly:'#a8c98a',dark:'#2e4024',accent:'#f5f7fa',scales:true,fangs:true,predator:true},
    tortoise:{main:'#9a7a45',belly:'#c9a86a',dark:'#5d4630',accent:'#e8dcc0',shell:true},
    // insects & humanoids with signature looks
    butterfly:{main:'#ff8c2a',belly:'#ffd8a8',dark:'#3a2c1c',accent:'#23242c',wings:'membrane'},
    moth:{main:'#e8dcc0',belly:'#f7eeda',dark:'#7a6a4a',accent:'#b45fd8',wings:'membrane',antennae:true},
    dragonfly:{main:'#2ec4b6',belly:'#bfeee8',dark:'#147a6e',accent:'#bfe9ff',wings:'insect',glow:true},
    damselfly:{main:'#3e9be8',belly:'#bfe4ff',dark:'#1f5d8a',accent:'#bfe9ff',wings:'insect'},
    mantis:{main:'#5da244',belly:'#bfe3a8',dark:'#2e6b34',accent:'#e8f2c9',crest:true,claws:true},
    grasshopper:{main:'#6b9e3a',belly:'#c9e89a',dark:'#3a5d1c',accent:'#e8f2c9'},
    cricket:{main:'#4a6b2e',belly:'#9ab87a',dark:'#24351c',accent:'#c9e89a'},
    cicada:{main:'#3a5a2e',belly:'#8ab87a',dark:'#1c2e16',accent:'#e8a83a',wings:'insect'},
    ladybug:{main:'#e83a2a',belly:'#f7e3c3',dark:'#a81a12',accent:'#23242c',shell:true,scales:true},
    beetle:{main:'#3a4a8a',belly:'#5d7ac8',dark:'#1c2447',accent:'#bfe4ff',shell:true},
    ant:{main:'#a83a2a',belly:'#d88a6a',dark:'#5d1e14',accent:'#f2a88a'},
    termite:{main:'#e8dcc0',belly:'#f7eeda',dark:'#a89a7a',accent:'#c9a876'},
    cockroach:{main:'#7a4a2b',belly:'#b08a5e',dark:'#3a2415',accent:'#d8a86a',antennae:true},
    earwig:{main:'#8a5a34',belly:'#c9a876',dark:'#4a2c16',accent:'#e8b48c',claws:true,tail:'sting'},
    tarantula:{main:'#5d4630',belly:'#9a7a52',dark:'#2b2018',accent:'#d8b98a',legs:8,predator:true,mane:true},
    millipede:{main:'#8a3b2e',belly:'#c97a54',dark:'#4a2018',accent:'#e8a87a',legs:8},
    wasp:{main:'#f2c230',belly:'#f7e3a1',dark:'#2b2018',accent:'#23242c',stripes:true,wings:'insect',tail:'sting',predator:true},
    mosquito:{main:'#9aa3ad',belly:'#d8dde6',dark:'#4a5560',accent:'#c1272d',wings:'insect',legs:8},
    caterpillar:{main:'#9ad84a',belly:'#c9eda8',dark:'#4a8a1e',accent:'#e8c54a',scales:true},
    golem:{main:'#8a97a3',belly:'#c9ced6',dark:'#4a5560',accent:'#ffd83d',bulk:1.4},
    skeleton:{main:'#e8e4da',belly:'#f5f1e6',dark:'#b8b0a0',accent:'#23242c'},
    mummy:{main:'#e0d5bd',belly:'#f0e8d2',dark:'#a89a7a',accent:'#8a7a55'},
    zombie:{main:'#8aa86a',belly:'#b8c98a',dark:'#4a5d34',accent:'#a81a12'},
    vampire:{main:'#33333d',belly:'#e8e2d2',dark:'#14161a',accent:'#c1272d',fangs:true},
    ghost:{main:'#e8f2f9',belly:'#ffffff',dark:'#b9d4e8',accent:'#7fd4ff',glow:true},
    fairy:{main:'#ffb8d8',belly:'#ffe0f0',dark:'#e88ab8',accent:'#7fd4ff',wings:'membrane',glow:true},
    slime:{main:'#7ac74a',belly:'#c9eda8',dark:'#3a7a1e',accent:'#bfe89a',glow:true},
    amoeba:{main:'#b8e8d8',belly:'#e8f7f0',dark:'#5aa88a',accent:'#ffd8ec'},
    sponge:{main:'#ffd83d',belly:'#fff3b0',dark:'#c9a81e',accent:'#e8c54a',scales:true},
    coral:{main:'#ff7a5c',belly:'#ffc2b0',dark:'#c94a34',accent:'#ffd83d',crest:true},
    anemone:{main:'#d478c8',belly:'#f2b8ec',dark:'#8a3f8a',accent:'#bfe9ff',crest:true},
    // Persian signature looks
    'ببر':{main:'#e08a3e',belly:'#f7ecd4',dark:'#3a2c1c',accent:'#141414',stripes:true},
    'خرس':{main:'#7a5a3d',belly:'#b08a5e',dark:'#453322',accent:'#2b2018'},
    'روباه':{main:'#e07a2e',belly:'#f7e8d8',dark:'#8a4a26',accent:'#f5f7fa'},
    'زرافه':{main:'#e8b45a',belly:'#f7e3b0',dark:'#8a5a28',accent:'#6e3f16',scales:true},
    'گورخر':{main:'#f5f7fa',belly:'#ffffff',dark:'#23242c',accent:'#141414',stripes:true},
    'پلنگ':{main:'#e0a44a',belly:'#f7ecd4',dark:'#7a4a1e',accent:'#3a2c1c',scales:true},
    'یوزپلنگ':{main:'#eec27a',belly:'#fbf3dd',dark:'#8a5a28',accent:'#2b2018',scales:true},
    'پاندا':{main:'#f5f7fa',belly:'#ffffff',dark:'#23242c',accent:'#141414'},
    'کانگورو':{main:'#c9a876',belly:'#f2e8d8',dark:'#7a5c36',accent:'#5d4630',ears:'long',tail:'long'},
    'سنجاب':{main:'#b46a35',belly:'#f2d8b8',dark:'#6e3f16',accent:'#ffffff',tail:'bushy'},
    'موش':{main:'#b9c0c9',belly:'#f5f7fa',dark:'#7a828c',accent:'#f2a7b8',tail:'long'},
    'جوجه‌تیغی':{main:'#8a6a45',belly:'#d8c9ae',dark:'#453322',accent:'#e8e2d2',spikes:true},
    'کرگدن':{main:'#9aa3ad',belly:'#c3ccd4',dark:'#5d6670',accent:'#e8e2d2',horns:1,scales:true},
    'تمساح':{main:'#6b8a4a',belly:'#b8c98a',dark:'#354d24',accent:'#f5f7fa',scales:true,fangs:true,spikes:true,predator:true},
    'لاک‌پشت':{main:'#5d8a46',belly:'#a8c98a',dark:'#3f6b2d',accent:'#7a5c36',shell:true},
    'آفتاب‌پرست':{main:'#5da244',belly:'#a8e08a',dark:'#2e6b34',accent:'#e8c54a',scales:true,crest:true},
    'مارمولک':{main:'#5da244',belly:'#bfe3a8',dark:'#2e6b34',accent:'#ffd83d',scales:true},
    'قورباغه':{main:'#5da244',belly:'#e8f2c9',dark:'#2e6b34',accent:'#e8c54a'},
    'وزغ':{main:'#8a9a4a',belly:'#d8e2b8',dark:'#4a5d28',accent:'#e8c54a',scales:true},
    'سمندر':{main:'#e8732a',belly:'#2b2018',dark:'#a83e12',accent:'#23242c',scales:true},
    'بوآ':{main:'#c9a876',belly:'#eed9ae',dark:'#7a5a34',accent:'#453322',scales:true},
    'پیتون':{main:'#b8a86a',belly:'#e8ddb0',dark:'#6e5a34',accent:'#453322',scales:true},
    'کبری':{main:'#c9a86a',belly:'#eed9ae',dark:'#7a6238',accent:'#e5342b'},
    'اختاپوس':{main:'#c96a8a',belly:'#eec3d2',dark:'#8a4258',accent:'#f7e3ec'},
    'اسکویید':{main:'#e88a7a',belly:'#f7c9b8',dark:'#a85a4a',accent:'#ffd8a8',fins:true},
    'کوسه':{main:'#7d8fa3',belly:'#f2f6f9',dark:'#46586b',accent:'#6b7e91',predator:true,fangs:true},
    'نهنگ':{main:'#5b7fa6',belly:'#d8e6f2',dark:'#31465e',accent:'#8fb4d8'},
    'دلفین':{main:'#7d9ab8',belly:'#e8f2f9',dark:'#3e5d7a',accent:'#bfe4ff'},
    'کپور':{main:'#9a8a4a',belly:'#d8c98a',dark:'#5d5228',accent:'#e8ddb0',scales:true},
    'خرچنگ':{main:'#d84a35',belly:'#f2b8a3',dark:'#8a2d1e',accent:'#e8735a',claws:true,legs:10,predator:true},
    'میگو':{main:'#f2a88a',belly:'#ffd8c9',dark:'#c96a4a',accent:'#ffffff',legs:10},
    'کفشدوزک':{main:'#e83a2a',belly:'#f7e3c3',dark:'#a81a12',accent:'#23242c',shell:true,scales:true},
    'پروانه':{main:'#ff8c2a',belly:'#ffd8a8',dark:'#3a2c1c',accent:'#23242c',wings:'membrane'},
    'بید':{main:'#e8dcc0',belly:'#f7eeda',dark:'#7a6a4a',accent:'#b45fd8',wings:'membrane',antennae:true},
    'زنبور':{main:'#f2c230',belly:'#f7e3a1',dark:'#2b2018',accent:'#ffffff',stripes:true,wings:'insect'},
    'سوسک':{main:'#3a4a8a',belly:'#5d7ac8',dark:'#1c2447',accent:'#bfe4ff',shell:true},
    'پشه':{main:'#9aa3ad',belly:'#d8dde6',dark:'#4a5560',accent:'#c1272d',wings:'insect',legs:8},
    'جیرجیرک':{main:'#4a6b2e',belly:'#9ab87a',dark:'#24351c',accent:'#c9e89a'},
    'ملخ':{main:'#6b9e3a',belly:'#c9e89a',dark:'#3a5d1c',accent:'#e8f2c9'},
    'هزارپا':{main:'#8a3b2e',belly:'#c97a54',dark:'#4a2018',accent:'#e8a87a',legs:8},
    'رتیل':{main:'#5d4630',belly:'#9a7a52',dark:'#2b2018',accent:'#d8b98a',legs:8,predator:true,mane:true},
    'دارکوب':{main:'#c1272d',belly:'#f7e3c3',dark:'#7a1a20',accent:'#23242c',crest:true,beak:true},
    'توکان':{main:'#23242c',belly:'#f5f7fa',dark:'#101016',accent:'#ffd83d',beak:true},
    'پلیکان':{main:'#f7f3ea',belly:'#ffffff',dark:'#d8c9ae',accent:'#ff8c1a',beak:true},
    'حواصیل':{main:'#9aa3ad',belly:'#e8e2d2',dark:'#5d6670',accent:'#ffd83d',beak:true,neck:true},
    'کرکس':{main:'#3a2c20',belly:'#6e5138',dark:'#1c1410',accent:'#e8a88a',beak:true},
    'قناری':{main:'#ffd83d',belly:'#fff3b0',dark:'#f0b41f',accent:'#ff8c1a',beak:true},
    'بلبل':{main:'#b08954',belly:'#e8dcc0',dark:'#6e4f30',accent:'#f2e8d8',beak:true},
    'بلدرچین':{main:'#b08954',belly:'#e8dcc0',dark:'#6e4f30',accent:'#2b2018',crest:true,beak:true},
    'قرقاول':{main:'#c8432a',belly:'#e8c98a',dark:'#7a2415',accent:'#2ea86a',crest:true,beak:true,tail:'fan'},
    'هدهد':{main:'#e88a5a',belly:'#f7c9a8',dark:'#a85a34',accent:'#23242c',crest:true,beak:true},
    'قمری':{main:'#c9a8b8',belly:'#e8d8e0',dark:'#8a5a6e',accent:'#e05a8a',beak:true},
    'فاخته':{main:'#9aa3ad',belly:'#dfe6ec',dark:'#5d6670',accent:'#c1272d',beak:true},
    'پرستو':{main:'#2b4a8a',belly:'#f5f7fa',dark:'#14407a',accent:'#c1272d',tail:'fan'},
    'طاووس':{main:'#2b6ac8',belly:'#5ea8e8',dark:'#14407a',accent:'#2ea86a',crest:true,tail:'fan'},
    'پنگوئن':{main:'#2b3440',belly:'#f5f7fa',dark:'#14161a',accent:'#ff8c1a'},
    'جغد':{main:'#9a7a52',belly:'#e8dcc0',dark:'#5d4630',accent:'#e8c54a'},
    'عقاب':{main:'#7a5230',belly:'#c9a876',dark:'#453322',accent:'#f5f7fa',beak:true},
    'شاهین':{main:'#8a97a3',belly:'#e8e2d2',dark:'#4a5560',accent:'#ffd83d',beak:true},
    'فلامینگو':{main:'#ff8fc0',belly:'#ffc2da',dark:'#e05a8a',accent:'#23242c',beak:true},
    'شترمرغ':{main:'#8a7a68',belly:'#d8c9ae',dark:'#4a3b2c',accent:'#f5f7fa',neck:true},
    'شتر':{main:'#d8b98a',belly:'#eed9ae',dark:'#8a6a45',accent:'#5d4630',neck:true},
    'گراز':{main:'#5d4630',belly:'#8a6a45',dark:'#2b2018',accent:'#d8c9ae',tusks:true,mane:true},
    'گاومیش':{main:'#5d5148',belly:'#8a7d70',dark:'#33291f',accent:'#d8c9ae',horns:2},
    'آهو':{main:'#dca85c',belly:'#f7ecd4',dark:'#8a5a28',accent:'#ffffff',horns:2},
    'بز':{main:'#e8e2d2',belly:'#f7f3ea',dark:'#7a6a55',accent:'#5d4630',horns:2,beard:true},
    'گوسفند':{main:'#f7f3ea',belly:'#ffffff',dark:'#d8c9ae',accent:'#3a2c1c',mane:true}
  });

  extendDict(PART_WORDS, {
    plume:'feathers', quill:'spikes', pincer:'claws', talon:'claws', proboscis:'trunk',
    spotted:'scales', speckled:'scales', striped:'stripes', sail:'crest', frill:'crest',
    tuft:'crest', ruff:'mane', fur:'mane',
    'خالدار':'scales','خطدار':'stripes','شاخک':'antennae','باله':'fins','پشم':'mane','خز':'mane'
  });
  extendDict(COLOR_WORDS, {
    scarlet:'#e0382a', cobalt:'#2447c8', teal:'#2b8a8a', rust:'#b5532a', amber:'#f2a83a',
    ivory:'#f5efdd', charcoal:'#33333d', lilac:'#c8a8e8', mint:'#b8ecc8', coral:'#ff7a5c',
    salmon:'#ff9a8a', khaki:'#c8b88a', slate:'#6b7a8a', bronze:'#b08a4a', copper:'#c87a4a',
    platinum:'#e8ecf2', chocolate:'#7a4a2b', cream:'#f7edd8', navy:'#1f2f6e', aqua:'#4ad8d0',
    jet:'#14161a',
    'مسی':'#c87a4a','برنزی':'#b08a4a','خاکی':'#c8b88a','ذغالی':'#33333d','یاسی':'#c8a8e8',
    'نعنایی':'#b8ecc8','مرجانی':'#ff7a5c','لاکی':'#c1272d','اقیانوسی':'#2b7fd4','زیتونی':'#8a9a4a',
    'کهربایی':'#f2a83a','عاجی':'#f5efdd','دودی':'#6b7a8a','ارغوانی':'#b45fd8'
  });
  extendDict(SIZE_WORDS, {
    gigantic:1.9, enormous:2.0, vast:1.8, mighty:1.3, petite:0.55, wee:0.5, minuscule:0.4,
    mega:1.6, giga:2.0, nano:0.4,
    'تنومند':1.6,'غول‌آسا':2.0,'بزرگ‌جثه':1.7
  });
  extendDict(MATERIAL_WORDS, {
    hydro:'water', pyro:'fire', cryo:'water', geo:'earth', aero:'air', astro:'air',
    solar:'fire', lunar:'air', ocean:'water', river:'water', rain:'water', mist:'air',
    smoke:'air', shadow:'air', crystal:'earth', diamond:'earth', glass:'earth',
    electric:'fire', spark:'fire', volcan:'fire', glacier:'water', glacial:'water',
    desert:'earth', forest:'earth',
    'کریستالی':'earth','الماسی':'earth','شیشه‌ای':'earth','پلاستیکی':'earth','برقی':'fire',
    'خورشیدی':'fire','مهتابی':'air','اقیانوسی':'water','رودخانه‌ای':'water','بارانی':'water',
    'دودی':'air','سایه':'air','یخ‌زده':'water','آتشفشانی':'fire'
  });
  extendDict(NUMBER_WORDS, {
    seven:7, eight:8, nine:9, ten:10,
    'هفت':7,'هشت':8,'نه':9,'ده':10
  });
  extendDict(ACCESSORY_WORDS, {
    tiara:'crown', diadem:'crown', helmet:'hat', hood:'hat', scarf:'scarf',
    amulet:'gem', pendant:'gem', necklace:'gem', jewel:'gem', bandana:'scarf',
    'عمامه':'hat','دستار':'hat','گردنبند':'gem','انگشتر':'gem','خنجر':'sword'
  });
  extendDict(PREDATOR_WORDS, {
    ferocious:1, savage:1, deadly:1, fierce:1,
    'وحشی':1,'سمی':1,'مرگبار':1,'خطرناک':1,'آدمخوار':1
  });

  var PLAN_LIST = dictList(PLAN_WORDS), PAL_LIST = dictList(PALETTES),
      PART_LIST = dictList(PART_WORDS), COLOR_LIST = dictList(COLOR_WORDS),
      SIZE_LIST = dictList(SIZE_WORDS), MAT_LIST = dictList(MATERIAL_WORDS),
      NUM_LIST = dictList(NUMBER_WORDS), ACC_LIST = dictList(ACCESSORY_WORDS),
      PRED_LIST = dictList(PREDATOR_WORDS);

  var WHOLE_SPECS = normDict({
    unicorn:{plan:'quadruped',pal:'horse',horns:1,mane:true,ears:'point'},
    pegasus:{plan:'quadruped',pal:'horse',wings:'feather',mane:true,colors:{main:'#f5f1e6',belly:'#ffffff',dark:'#c9bfae',accent:'#d8c9a8'}},
    griffin:{plan:'quadruped',pal:'lion',beak:true,wings:'feather',ears:'none',crest:true},
    hydra:{plan:'serpent',pal:'snake',heads:3,crest:true},
    chimera:{plan:'quadruped',pal:'lion',heads:3,tail:'sting'},
    basilisk:{plan:'serpent',pal:'snake',crest:true},
    cyclops:{plan:'humanoid',eyes:1,bulk:1.3,colors:{main:'#c9a876',belly:'#e8dcc0',dark:'#7a5c3e',accent:'#3a2c1c'}},
    centipede:{plan:'insect',pal:'bug',legs:8},
    firefly:{plan:'insect',pal:'bee',wings:'insect',glow:true},
    seahorse:{plan:'fish',pal:'seahorse',crest:true},
    starfish:{plan:'blob',colors:{main:'#ff8c4a',belly:'#ffb98a',dark:'#c95f26',accent:'#ffd83d'}},
    snowman:{plan:'humanoid',colors:{main:'#f5f7fa',belly:'#ffffff',dark:'#dfe8f2',accent:'#23242c'},hair:'none',accessories:['hat']},
    minotaur:{plan:'humanoid',pal:'bear',horns:2,bulk:1.35},
    'تکشاخ':{plan:'quadruped',pal:'horse',horns:1,mane:true,ears:'point'}
  });
  PALETTES['seahorse'] = {main:'#e8a33d',belly:'#f7d8a8',dark:'#8a5a28',accent:'#7fd4c9'};
  PALETTES['bug'] = {main:'#7a4a2b',belly:'#b08a5e',dark:'#453322',accent:'#ffb03a'};

  var ELEMENT_PALETTES = {
    fire:{main:'#e06a2e',belly:'#ffb03a',dark:'#7a2d12',accent:'#ffd83d'},
    water:{main:'#3e9be8',belly:'#bfe4ff',dark:'#1f5d8a',accent:'#7fd4ff'},
    earth:{main:'#9a8a7a',belly:'#d8c9ae',dark:'#4a3b2c',accent:'#7a6a55'},
    air:{main:'#b9a8e8',belly:'#ece4ff',dark:'#6b5aa8',accent:'#ffffff'}
  };
  var PROCEDURAL_PALETTES = [
    {main:'#e8762b',belly:'#f7e3c3',dark:'#8a4a1f',accent:'#ffd83d'},
    {main:'#7a3fd4',belly:'#cbb8ff',dark:'#3c2066',accent:'#ff8fc0'},
    {main:'#2ea86a',belly:'#bfe8c9',dark:'#14532d',accent:'#ffd83d'},
    {main:'#d42a63',belly:'#ffb3d1',dark:'#6e1233',accent:'#f5f7fa'},
    {main:'#2b7fd4',belly:'#bfe3ff',dark:'#123c66',accent:'#7fd4ff'},
    {main:'#c98a3a',belly:'#eed9ae',dark:'#6e4a1f',accent:'#8a5a2b'},
    {main:'#3fb8a8',belly:'#c9f2e8',dark:'#14554c',accent:'#ffd83d'},
    {main:'#b84a8a',belly:'#f2c9e3',dark:'#5d1f45',accent:'#3ec6e0'},
    {main:'#5d8a4a',belly:'#d8ecc0',dark:'#2e4a26',accent:'#e8c54a'},
    {main:'#8a5aa8',belly:'#e0d0f2',dark:'#3f2666',accent:'#ff8fc0'},
    {main:'#d4633a',belly:'#f7d3ae',dark:'#7a3315',accent:'#3a2c1c'},
    {main:'#4a6bc8',belly:'#c9d8f7',dark:'#22335e',accent:'#e8b93b'}
  ];


  // --- WHOLE-WORD ICONS ------------------------------------------------------
  // Exact whole-word / whole-phrase creatures (squashed lookup, so multi-word
  // Persian names work). These win over token fragments.
  extendDict(WHOLE_SPECS, {
    phoenix:{plan:'bird',pal:'eagle',crest:true,glow:true,colors:{main:'#e86a2a',belly:'#ffb03a',dark:'#a83a12',accent:'#ffd83d'}},
    kraken:{plan:'blob',pal:'octopus',colors:{main:'#7a3a5e',belly:'#a85a7a',dark:'#3a1c2e',accent:'#e8a8c8'}},
    wyvern:{plan:'quadruped',pal:'dragon',wings:'membrane',tail:'sting'},
    drake:{plan:'quadruped',pal:'dragon'},
    werewolf:{plan:'humanoid',pal:'wolf',ears:'point',mane:true,bulk:1.2},
    mermaid:{plan:'humanoid',colors:{main:'#3ec6b8',belly:'#bfeee2',dark:'#147a6e',accent:'#ffd83d'},hair:'long'},
    roc:{plan:'bird',pal:'eagle',bulk:1.6},
    jormungandr:{plan:'serpent',pal:'snake'},
    leviathan:{plan:'fish',pal:'whale',spikes:true},
    behemoth:{plan:'quadruped',pal:'rhino',bulk:1.8},
    cerberus:{plan:'quadruped',pal:'wolf',heads:3},
    manticore:{plan:'quadruped',pal:'lion',tail:'sting',spikes:true,mane:true},
    cockatrice:{plan:'bird',pal:'chicken',crest:true,beak:true},
    hippocamp:{plan:'fish',pal:'seahorse',crest:true},
    kitsune:{plan:'quadruped',pal:'fox',ears:'point'},
    tanuki:{plan:'quadruped',pal:'raccoon',tail:'bushy'},
    alicorn:{plan:'quadruped',pal:'horse',horns:1,wings:'feather',mane:true,ears:'point'},
    harpy:{plan:'bird',pal:'crow',crest:true,wings:'feather',beak:true},
    medusa:{plan:'serpent',pal:'snake',crest:true,spikes:true},
    gorgon:{plan:'serpent',pal:'snake',crest:true},
    sphinx:{plan:'quadruped',pal:'lion',wings:'feather',ears:'none',mane:true},
    fenrir:{plan:'quadruped',pal:'wolf',bulk:1.5},
    simurgh:{plan:'bird',pal:'peacock',crest:true,glow:true,tail:'fan'},
    thunderbird:{plan:'bird',pal:'eagle',crest:true,glow:true,wings:'feather'},
    jackalope:{plan:'quadruped',pal:'rabbit',antlers:true},
    chupacabra:{plan:'quadruped',pal:'dog',spikes:true,predator:true},
    bigfoot:{plan:'humanoid',pal:'gorilla',bulk:1.4,ears:'none',mane:true},
    yeti:{plan:'humanoid',pal:'bear',bulk:1.4,ears:'none',mane:true,colors:{main:'#f0ece2',belly:'#ffffff',dark:'#b8b0a0',accent:'#8a97a3'}},
    nessie:{plan:'serpent',pal:'snake',neck:true},
    gryphon:{plan:'quadruped',pal:'lion',beak:true,wings:'feather',ears:'none',crest:true},
    pterodactyl:{plan:'bird',pal:'eagle',crest:true,beak:true,wings:'membrane'},
    griffin:{plan:'quadruped',pal:'lion',beak:true,wings:'feather',ears:'none',crest:true},
    'سیمرغ':{plan:'bird',pal:'peacock',crest:true,glow:true,tail:'fan'},
    'ققنوس':{plan:'bird',pal:'eagle',crest:true,glow:true,colors:{main:'#e86a2a',belly:'#ffb03a',dark:'#a83a12',accent:'#ffd83d'}},
    'عنقا':{plan:'bird',pal:'eagle',crest:true},
    'رخ':{plan:'bird',pal:'eagle',bulk:1.6},
    'هما':{plan:'bird',pal:'falcon'},
    'غاز':{plan:'bird',pal:'goose'},
    'دیو':{plan:'humanoid',pal:'minotaur',horns:2,bulk:1.5,colors:{main:'#7a8a5a',belly:'#b8c98a',dark:'#3a4a28',accent:'#e8c54a'}},
    'خرس قطبی':{plan:'quadruped',pal:'bear',colors:{main:'#f0ece2',belly:'#ffffff',dark:'#b8b0a0',accent:'#8a97a3'}},
    'شیر دریایی':{plan:'quadruped',pal:'seal'},
    'گاو دریایی':{plan:'fish',pal:'manatee'},
    'اسب دریایی':{plan:'fish',pal:'seahorse',crest:true},
    'ماهی مرکب':{plan:'blob',pal:'squid'},
    'عروس دریایی':{plan:'blob',pal:'jellyfish'},
    'پری دریایی':{plan:'humanoid',colors:{main:'#3ec6b8',belly:'#bfeee2',dark:'#147a6e',accent:'#ffd83d'},hair:'long'},
    'آدم برفی':{plan:'humanoid',colors:{main:'#f5f7fa',belly:'#ffffff',dark:'#dfe8f2',accent:'#23242c'},hair:'none',accessories:['hat','scarf']},
    'گرگینه':{plan:'humanoid',pal:'wolf',ears:'point',mane:true,bulk:1.2}
  });

  PROCEDURAL_PALETTES.push(
    {main:'#ffd83d',belly:'#fff3b0',dark:'#a87c1e',accent:'#ff8c1a'},
    {main:'#2b3440',belly:'#5d6b7a',dark:'#14161a',accent:'#7fd4ff'},
    {main:'#e83a6a',belly:'#ffc2d8',dark:'#8a1a3a',accent:'#ffd83d'},
    {main:'#1f8a5a',belly:'#bfe8c9',dark:'#0f4a2e',accent:'#e8c54a'},
    {main:'#c8642a',belly:'#f2c9a8',dark:'#7a3414',accent:'#3a2c1c'},
    {main:'#6a5ad4',belly:'#cbb8ff',dark:'#33246e',accent:'#7fd4ff'},
    {main:'#d8d8dc',belly:'#f5f7fa',dark:'#8a8f98',accent:'#2456c8'},
    {main:'#8a2e3a',belly:'#e89aa8',dark:'#4a141e',accent:'#ffd83d'}
  );

  function scanHit(list, tokens) {
    var best = null, bestLen = -1;
    for (var i = 0; i < list.length; i++) {
      var k = list[i][0];
      for (var j = 0; j < tokens.length; j++) {
        if (tokens[j].indexOf(k) >= 0 && k.length > bestLen) { best = list[i][1]; bestLen = k.length; }
      }
    }
    return best;
  }
  function scanAll(list, tokens, out) {
    for (var i = 0; i < list.length; i++) {
      var k = list[i][0];
      for (var j = 0; j < tokens.length; j++) {
        if (tokens[j].indexOf(k) >= 0) { out[list[i][1]] = true; break; }
      }
    }
  }

  function describe(text) {
    var norm = normalizeText(text);
    if (!norm) return null;
    var squashed = norm.replace(/ /g, '');
    var tokens = norm.split(' ').filter(Boolean);
    var spec = {
      plan: null, colors: null, ears: null, horns: 0, antlers: false, wings: null,
      tail: null, crest: false, spikes: false, mane: false, eyes: 2, heads: 1,
      antennae: false, tongue: false, trunk: false, beak: false, shell: false,
      scales: false, whiskers: false, fangs: false, tusks: false, claws: false,
      beard: false, mustache: false, fins: false, legs: null, arms: 2, hair: null,
      glow: false, predator: false, accessories: []
    };
    var wh = WHOLE_SPECS[squashed] || WHOLE_SPECS[norm];
    var wholeColors = false;
    var palKey = null;
    if (wh) {
      spec.plan = wh.plan;
      if (wh.pal) palKey = wh.pal;
      if (wh.colors) { spec.colors = wh.colors; wholeColors = true; }
      if (wh.horns) spec.horns = wh.horns;
      if (wh.wings) spec.wings = wh.wings;
      if (wh.mane) spec.mane = true;
      if (wh.crest) spec.crest = true;
      if (wh.spikes) spec.spikes = true;
      if (wh.ears) spec.ears = wh.ears;
      if (wh.beak) spec.beak = true;
      if (wh.trunk) spec.trunk = true;
      if (wh.antlers) spec.antlers = true;
      if (wh.heads) spec.heads = wh.heads;
      if (wh.eyes) spec.eyes = wh.eyes;
      if (wh.glow) spec.glow = true;
      if (wh.tail) spec.tail = wh.tail;
      if (wh.bulk) spec.bulk = wh.bulk;
      if (wh.legs) spec.legs = wh.legs;
      if (wh.hair) spec.hair = wh.hair;
      if (wh.accessories) spec.accessories = wh.accessories.slice();
      if (wh.shell) spec.shell = true;
      if (wh.scales) spec.scales = true;
      if (wh.fangs) spec.fangs = true;
      if (wh.tusks) spec.tusks = true;
      if (wh.claws) spec.claws = true;
      if (wh.whiskers) spec.whiskers = true;
      if (wh.beard) spec.beard = true;
      if (wh.mustache) spec.mustache = true;
      if (wh.fins) spec.fins = true;
      if (wh.antennae) spec.antennae = true;
      if (wh.tongue) spec.tongue = true;
      if (wh.neck) spec.neck = true;
      if (wh.predator) spec.predator = true;
      if (wh.stripes) spec.stripes = true;
      if (wh.arms) spec.arms = wh.arms;
    }

    // body plan + palette key: longest dictionary hit across all tokens
    var planHit = null, planKeyLen = -1, palHit = null, palKeyLen = -1, i, j;
    for (i = 0; i < PLAN_LIST.length; i++) {
      for (j = 0; j < tokens.length; j++) {
        if (tokens[j].indexOf(PLAN_LIST[i][0]) >= 0 && PLAN_LIST[i][0].length > planKeyLen) {
          planHit = PLAN_LIST[i][1]; planKeyLen = PLAN_LIST[i][0].length;
        }
      }
    }
    for (i = 0; i < PAL_LIST.length; i++) {
      for (j = 0; j < tokens.length; j++) {
        if (tokens[j].indexOf(PAL_LIST[i][0]) >= 0 && PAL_LIST[i][0].length > palKeyLen) {
          palHit = PAL_LIST[i][1]; palKeyLen = PAL_LIST[i][0].length;
        }
      }
    }
    if (planHit && !spec.plan) spec.plan = planHit;
    var meaningful = !!(wh || planHit);
    var hitLen = Math.max(planKeyLen, palKeyLen);
    if (wh) hitLen = 1000;
    // (token palette fields applied below; palKey from whole-word specs wins colors)

    // palette fields (stripes/antlers/trunk/tail/predator baked into palettes)
    var palFields = null;
    for (i = 0; i < PAL_LIST.length; i++) {
      var hitPal = false;
      for (j = 0; j < tokens.length; j++) if (tokens[j].indexOf(PAL_LIST[i][0]) >= 0) { hitPal = true; break; }
      if (hitPal && (!palFields || PAL_LIST[i][0].length > palFields._len)) {
        palFields = PAL_LIST[i][1]; palFields._len = PAL_LIST[i][0].length;
      }
    }
    if (palFields) {
      if (palFields.stripes) spec.stripes = true;
      if (palFields.antlers) spec.antlers = true;
      if (palFields.trunk) spec.trunk = true;
      if (palFields.shell) spec.shell = true;
      if (palFields.wings && !spec.wings) spec.wings = palFields.wings;
      if (palFields.spikes) spec.spikes = true;
      if (palFields.ears && !spec.ears) spec.ears = palFields.ears;
      if (palFields.tail && !spec.tail) spec.tail = palFields.tail;
      if (palFields.legs) spec.legs = palFields.legs;
      if (palFields.predator) spec.predator = true;
      if (palFields.scales) spec.scales = true;
      if (palFields.mane) spec.mane = true;
      if (palFields.crest) spec.crest = true;
      if (palFields.fangs) spec.fangs = true;
      if (palFields.tusks) spec.tusks = true;
      if (palFields.claws) spec.claws = true;
      if (palFields.beak) spec.beak = true;
      if (palFields.whiskers) spec.whiskers = true;
      if (palFields.beard) spec.beard = true;
      if (palFields.mustache) spec.mustache = true;
      if (palFields.fins) spec.fins = true;
      if (palFields.antennae) spec.antennae = true;
      if (palFields.tongue) spec.tongue = true;
      if (palFields.neck) spec.neck = true;
      if (palFields.glow) spec.glow = true;
      if (palFields.eyes) spec.eyes = palFields.eyes;
      if (palFields.heads) spec.heads = palFields.heads;
      if (palFields.horns) spec.horns = Math.max(spec.horns, palFields.horns);
      if (palFields.bulk) spec.bulk = palFields.bulk;
      if (palFields.hair && !spec.hair) spec.hair = palFields.hair;
      if (palFields.arms) spec.arms = palFields.arms;
      if (!spec.colors) spec.colors = { main: palFields.main, belly: palFields.belly, dark: palFields.dark, accent: palFields.accent };
    }
    if (!wholeColors && palKey && PALETTES[palKey]) {   // whole-word palette (seahorse etc.) wins
      var pk = PALETTES[palKey];
      spec.colors = { main: pk.main, belly: pk.belly, dark: pk.dark, accent: pk.accent };
    }

    // parts from fragments
    var parts = {};
    scanAll(PART_LIST, tokens, parts);
    if (parts.horns) spec.horns = Math.max(spec.horns, 2);
    if (parts.antlers) { spec.antlers = true; spec.horns = Math.max(spec.horns, 2); }
    if (parts.wings) spec.wings = spec.wings || 'feather';
    if (parts.feathers && !spec.wings) spec.wings = 'feather';
    if (parts.tail && !spec.tail) spec.tail = 'long';
    if (parts.mane) spec.mane = true;
    if (parts.stripes) spec.stripes = true;
    if (parts.crest) spec.crest = true;
    if (parts.spikes) spec.spikes = true;
    if (parts.claws) { spec.claws = true; spec.predator = true; }
    if (parts.fangs) { spec.fangs = true; spec.predator = true; }
    if (parts.tusks) spec.tusks = true;
    if (parts.trunk) spec.trunk = true;
    if (parts.beak) spec.beak = true;
    if (parts.antennae) spec.antennae = true;
    if (parts.shell) spec.shell = true;
    if (parts.scales) spec.scales = true;
    if (parts.whiskers) spec.whiskers = true;
    if (parts.sting) { if (!spec.tail) spec.tail = 'sting'; spec.predator = true; }
    if (parts.tongue) spec.tongue = true;
    if (parts.fins) spec.crest = true;
    if (parts.neck) spec.neck = true;
    if (parts.beard) spec.beard = true;
    if (parts.mustache) spec.mustache = true;
    if (parts.ears && !spec.ears) spec.ears = 'point';

    // counts: «سه سر», «three horns», «تک شاخ» ...
    var count = scanHit(NUM_LIST, tokens);
    var hasWord = function (keys) {
      return keys.some(function (k) { return norm.indexOf(normFa(k)) >= 0; });
    };
    if (count) {
      if (hasWord(['head', 'سر'])) spec.heads = Math.min(3, count);
      if (hasWord(['horn', 'شاخ'])) spec.horns = Math.min(4, count);
      if (hasWord(['eye', 'چشم'])) spec.eyes = Math.min(6, count);
      if (hasWord(['leg', 'پا'])) spec.legs = Math.min(8, count);
      if (hasWord(['arm', 'دست'])) spec.arms = Math.min(4, count);
    }
    if (hasWord(['cyclops'])) spec.eyes = 1;
    var uni = tokens.some(function (t) { return t.indexOf('uni') === 0 && t.indexOf('horn') >= 0; });
    if (uni) spec.horns = 1;

    // color adjective overrides the body color
    var colHit = scanHit(COLOR_LIST, tokens);
    if (colHit) {
      if (!spec.colors) spec.colors = { main: colHit, belly: shade(colHit, 1.55), dark: shade(colHit, 0.55), accent: shade(colHit, 0.8) };
      else {
        spec.colors.main = colHit;
        spec.colors.belly = shade(colHit, 1.5);
        spec.colors.dark = shade(colHit, 0.55);
      }
    }

    // size adjectives multiply
    var sizeF = 1, anySize = false;
    for (i = 0; i < SIZE_LIST.length; i++) {
      for (j = 0; j < tokens.length; j++) {
        if (tokens[j].indexOf(SIZE_LIST[i][0]) >= 0) { sizeF *= SIZE_LIST[i][1]; anySize = true; break; }
      }
    }

    // material/element adjectives
    var elements = [];
    scanAll(MAT_LIST, tokens, elements);
    var elList = Object.keys(elements).filter(function (k) { return elements[k]; });
    if (norm.indexOf('درخش') >= 0 || norm.indexOf('نوران') >= 0 || tokens.some(function (t) { return t.indexOf('glow') >= 0 || t.indexOf('shin') >= 0 || t.indexOf('radiant') >= 0 || t.indexOf('lumin') >= 0 || t.indexOf('sparkl') >= 0; })) spec.glow = true;
    if (norm.indexOf('چوب') >= 0 || tokens.some(function (t) { return t.indexOf('wood') >= 0; })) spec.wooden = true;

    // accessories
    var accs = {};
    scanAll(ACC_LIST, tokens, accs);
    Object.keys(accs).forEach(function (k) { if (spec.accessories.indexOf(k) < 0) spec.accessories.push(k); });

    // predator words
    var preds = {};
    scanAll(PRED_LIST, tokens, preds);
    if (Object.keys(preds).length) spec.predator = true;

    // no body found at all -> seeded procedural creature, stable per word
    var procedural = false;
    if (!spec.plan) {
      procedural = true;
      var rng = rng32(hashWord(norm));
      var roll = rng();
      spec.plan = roll < 0.38 ? 'quadruped' : roll < 0.53 ? 'bird' : roll < 0.66 ? 'serpent'
                : roll < 0.78 ? 'insect' : roll < 0.90 ? 'humanoid' : roll < 0.96 ? 'quadruped' : 'blob';
      if (!spec.colors) {
        var pp = PROCEDURAL_PALETTES[Math.floor(rng() * PROCEDURAL_PALETTES.length)];
        spec.colors = { main: pp.main, belly: pp.belly, dark: pp.dark, accent: pp.accent };
      }
      if (rng() < 0.3) spec.horns = rng() < 0.35 ? 1 : 2;
      if (rng() < 0.28 && spec.plan !== 'fish') spec.wings = spec.wings || (spec.plan === 'insect' ? 'insect' : (rng() < 0.5 ? 'feather' : 'membrane'));
      if (rng() < 0.3) spec.crest = true;
      if (rng() < 0.22) spec.spikes = true;
      if (rng() < 0.25) spec.antennae = true;
      if (rng() < 0.18) spec.mane = true;
      if (rng() < 0.15) spec.eyes = 3;
      if (rng() < 0.12) spec.heads = 2;
      if (rng() < 0.2) spec.predator = true;
      if (rng() < 0.22) spec.glow = true;
      if (rng() < 0.3) spec.tail = spec.tail || (spec.plan === 'serpent' ? 'long' : (rng() < 0.5 ? 'long' : 'bushy'));
      if (spec.plan === 'quadruped' && rng() < 0.3) spec.stripes = true;
    } else if (!spec.colors) {
      // body known but no palette: element palette or a friendly default
      var base = elList.length && ELEMENT_PALETTES[elList[0]] ? ELEMENT_PALETTES[elList[0]] : null;
      if (!base) {
        var rng2 = rng32(hashWord(norm));
        base = PROCEDURAL_PALETTES[Math.floor(rng2() * PROCEDURAL_PALETTES.length)];
      }
      spec.colors = { main: base.main, belly: base.belly, dark: base.dark, accent: base.accent };
    }

    // plan defaults
    if (spec.ears === null) spec.ears = spec.plan === 'quadruped' ? 'point' : 'none';
    if (spec.tail === null) spec.tail = spec.plan === 'quadruped' ? 'down' : spec.plan === 'serpent' ? 'long' : 'none';
    if (spec.plan === 'insect' && spec.legs === null) spec.legs = 6;
    if (spec.plan === 'serpent') spec.tongue = true;
    if (spec.plan === 'insect') spec.antennae = true;
    if (spec.wings === 'feather' && spec.plan === 'insect') spec.wings = 'insect';

    // elements: adjectives first, then plan-implied
    if (!elList.length) {
      if (spec.plan === 'fish') elList = ['water'];
      else if (spec.plan === 'bird') elList = ['air'];
      else if (spec.glow) elList = ['air'];
    }
    var locomotion;
    if (spec.plan === 'fish') locomotion = 'flowing';
    else if (spec.plan === 'serpent' && elList.indexOf('water') >= 0) locomotion = 'flowing';
    else if (spec.wings || spec.plan === 'bird') locomotion = 'flying';
    else locomotion = 'grounded';
    if (spec.plan === 'blob' && spec.wings) locomotion = 'grounded';

    var baseSize = { quadruped: 1.0, bird: 0.72, fish: 0.85, serpent: 0.9, insect: 0.55, humanoid: 1.0, blob: 0.85 }[spec.plan] || 1;
    var size = Math.max(0.3, Math.min(3.0, baseSize * (anySize ? sizeF : 1)));
    var behavior = spec.predator ? 'predator' : 'wander';
    if (size < 0.55 && (spec.plan === 'bird' || spec.plan === 'insect')) behavior = 'flee';
    var flammable = spec.plan === 'bird' || spec.plan === 'insect' || !!spec.wooden || !!spec.feathers;

    return {
      name: norm,
      elements: elList.slice(0, 2),
      locomotion: locomotion,
      flammable: !!flammable,
      behavior: behavior,
      size: +size.toFixed(2),
      glyph: 'creature',
      material: false,
      fa: null,
      color: spec.colors.main,
      meaningful: meaningful,
      hitLen: hitLen,
      spec: spec
    };
  }


  // =========================================================================
  // Compositional OBJECTS & EVENTS — the same trick as creatures, for
  // everything else. describeObject() turns any object-ish word or phrase
  // (chair, fire truck, wooden sofa, «صندلی چوبی», pizza...) into a buildable
  // spec; describeEvent() does the same for phenomena (fireworks, meteor,
  // «انفجار», party...). spawnWord arbitrates between creature / object /
  // event by which description hit the longest meaning fragment.
  // =========================================================================
  var OBJECT_WORDS = normDict({
    // land vehicles
    car:['vehicle','car'], bus:['vehicle','bus'], truck:['vehicle','truck'], van:['vehicle','van'],
    taxi:['vehicle','taxi'], jeep:['vehicle','car'], limousine:['vehicle','car'], convertible:['vehicle','car'],
    pickup:['vehicle','truck'], ambulance:['vehicle','van'], caravan:['vehicle','van'], camper:['vehicle','van'],
    tractor:['vehicle','tractor'], bulldozer:['vehicle','tractor'], excavator:['vehicle','tractor'],
    forklift:['vehicle','tractor'], snowplow:['vehicle','tractor'], trailer:['vehicle','trailer'],
    bicycle:['vehicle','bicycle'], bike:['vehicle','bicycle'], motorcycle:['vehicle','motorcycle'],
    motorbike:['vehicle','motorcycle'], scooter:['vehicle','scooter'], tricycle:['vehicle','tricycle'],
    unicycle:['vehicle','unicycle'], wheelchair:['vehicle','wheelchair'],
    motor:['vehicle','motorcycle'],
    // trains
    train:['train','train'], locomotive:['train','train'], tram:['train','tram'], trolley:['train','tram'],
    subway:['train','tram'], monorail:['train','tram'], maglev:['train','tram'],
    // aircraft
    airplane:['aircraft','plane'], aeroplane:['aircraft','plane'], plane:['aircraft','plane'],
    jet:['aircraft','jet'], fighterjet:['aircraft','jet'], helicopter:['aircraft','helicopter'],
    chopper:['aircraft','helicopter'], rocket:['aircraft','rocket'], balloon:['aircraft','balloon'],
    blimp:['aircraft','blimp'], dirigible:['aircraft','blimp'], airship:['aircraft','blimp'],
    drone:['aircraft','drone'], ufo:['aircraft','ufo'], spaceship:['aircraft','ufo'],
    spacecraft:['aircraft','rocket'], glider:['aircraft','plane'], seaplane:['aircraft','plane'],
    parachute:['prop','parachute'],
    // boats
    boat:['boat','boat'], ship:['boat','ship'], sailboat:['boat','sailboat'], rowboat:['boat','boat'],
    steamboat:['boat','ship'], steamship:['boat','ship'], yacht:['boat','ship'], canoe:['boat','canoe'],
    kayak:['boat','canoe'], raft:['boat','raft'], ferry:['boat','ship'], submarine:['boat','submarine'],
    carrier:['boat','ship'], destroyer:['boat','ship'], cruiser:['boat','ship'], barge:['boat','boat'],
    houseboat:['boat','ship'], gondola:['boat','canoe'], dinghy:['boat','boat'], catamaran:['boat','ship'],
    clipper:['boat','sailboat'],
    // furniture
    chair:['furniture','chair'], armchair:['furniture','armchair'], sofa:['furniture','sofa'],
    couch:['furniture','sofa'], loveseat:['furniture','sofa'], bench:['furniture','bench'],
    stool:['furniture','stool'], desk:['furniture','desk'], bed:['furniture','bed'],
    bunkbed:['furniture','bed'], crib:['furniture','crib'], cradle:['furniture','crib'],
    wardrobe:['furniture','wardrobe'], closet:['furniture','wardrobe'], cupboard:['furniture','wardrobe'],
    shelf:['furniture','shelf'], bookshelf:['furniture','shelf'], bookcase:['furniture','shelf'],
    cabinet:['furniture','wardrobe'], dresser:['furniture','desk'], nightstand:['furniture','desk'],
    throne:['furniture','throne'], recliner:['furniture','armchair'], hammock:['furniture','hammock'],
    cot:['furniture','bed'],
    // buildings & shelters
    house:['building','house'], cottage:['building','house'], hut:['building','hut'], cabin:['building','house'],
    villa:['building','house'], mansion:['building','house'], palace:['building','castle'],
    castle:['building','castle'], fortress:['building','castle'], keep:['building','castle'],
    tower:['building','tower'], church:['building','church'], cathedral:['building','church'],
    chapel:['building','church'], temple:['building','temple'], mosque:['building','mosque'],
    synagogue:['building','temple'], school:['building','building'], hospital:['building','building'],
    library:['building','building'], barn:['building','barn'], stable:['building','barn'],
    warehouse:['building','building'], factory:['building','building'], building:['building','building'],
    apartment:['building','building'], skyscraper:['building','building'], lighthouse:['building','lighthouse'],
    windmill:['building','windmill'], mill:['building','windmill'], silo:['building','tower'],
    tent:['building','tent'], teepee:['building','tent'], yurt:['building','tent'], igloo:['building','tent'],
    pagoda:['building','temple'], bridge:['building','bridge'], dam:['building','dam'],
    bedroom:['building','house'],
    // tools
    hammer:['tool','hammer'], clawhammer:['tool','hammer'], sledgehammer:['tool','hammer'],
    axe:['tool','axe'], shovel:['tool','shovel'], spade:['tool','shovel'], pickaxe:['tool','pickaxe'],
    wrench:['tool','wrench'], screwdriver:['tool','screwdriver'], saw:['tool','saw'],
    drill:['tool','drill'], rake:['tool','rake'], hoe:['tool','hoe'], broom:['tool','broom'],
    brush:['tool','brush'], scissors:['tool','scissors'], pliers:['tool','pliers'],
    trowel:['tool','shovel'], chisel:['tool','screwdriver'], pitchfork:['tool','pitchfork'],
    scythe:['tool','scythe'],
    // weapons
    sword:['weapon','sword'], dagger:['weapon','dagger'], knife:['weapon','dagger'],
    spear:['weapon','spear'], lance:['weapon','spear'], trident:['weapon','trident'],
    mace:['weapon','mace'], whip:['weapon','whip'], bow:['weapon','bow'], crossbow:['weapon','bow'],
    longbow:['weapon','bow'], arrow:['weapon','arrow'], pistol:['weapon','pistol'],
    revolver:['weapon','pistol'], rifle:['weapon','rifle'], shotgun:['weapon','rifle'],
    cannon:['weapon','cannon'], mortar:['weapon','cannon'], bomb:['weapon','bomb'],
    grenade:['weapon','grenade'], missile:['weapon','missile'],
    // containers
    box:['container','box'], crate:['container','box'], chest:['container','chest'],
    toolbox:['container','box'], barrel:['container','barrel'], keg:['container','barrel'],
    bottle:['container','bottle'], flask:['container','bottle'], jar:['container','jar'],
    jug:['container','jar'], vase:['container','jar'], pot:['container','pot'], teapot:['container','kettle'],
    flowerpot:['container','pot'], kettle:['container','kettle'], bucket:['container','bucket'],
    pail:['container','bucket'], basket:['container','basket'], bag:['container','bag'],
    sack:['container','bag'], backpack:['container','backpack'], suitcase:['container','suitcase'],
    briefcase:['container','suitcase'], handbag:['container','bag'], purse:['container','bag'],
    wallet:['container','bag'], cage:['container','cage'], tank:['container','tank'],
    canister:['container','tank'], thermos:['container','bottle'], lunchbox:['container','box'],
    safe:['container','safe'], sandbox:['prop','sandbox'], carpet:['prop','carpet'], rug:['prop','carpet'],
    // instruments
    guitar:['instrument','guitar'], violin:['instrument','violin'], viola:['instrument','violin'],
    cello:['instrument','violin'], ukulele:['instrument','guitar'], banjo:['instrument','guitar'],
    mandolin:['instrument','guitar'], piano:['instrument','piano'], organ:['instrument','piano'],
    keyboard:['instrument','piano'], accordion:['instrument','accordion'], drum:['instrument','drum'],
    tambourine:['instrument','drum'], trumpet:['instrument','trumpet'], trombone:['instrument','trumpet'],
    tuba:['instrument','trumpet'], frenchhorn:['instrument','trumpet'], flute:['instrument','flute'],
    clarinet:['instrument','flute'], oboe:['instrument','flute'], saxophone:['instrument','flute'],
    harp:['instrument','harp'], lyre:['instrument','harp'], xylophone:['instrument','xylophone'],
    marimba:['instrument','xylophone'], harmonica:['instrument','flute'], bagpipes:['instrument','bagpipes'],
    // props & misc things
    umbrella:['prop','umbrella'], parasol:['prop','umbrella'], ladder:['prop','ladder'],
    stairs:['prop','stairs'], staircase:['prop','stairs'], slide:['prop','slide'], swing:['prop','swing'],
    seesaw:['prop','seesaw'], fence:['prop','fence'], gate:['prop','gate'], sign:['prop','sign'],
    signpost:['prop','sign'], statue:['prop','statue'], monument:['prop','statue'],
    fountain:['prop','fountain'], gazebo:['prop','gazebo'], lamp:['prop','lamp'],
    lantern:['prop','lamp'], candle:['prop','candle'], chandelier:['prop','lamp'],
    clock:['prop','clock'], watch:['prop','watch'], gear:['prop','gear'], cogwheel:['prop','gear'],
    wheel:['prop','wheel'], pulley:['prop','gear'], lever:['prop','gear'], magnet:['prop','magnet'],
    kite:['prop','kite'], flag:['prop','flag'], key:['prop','key'], mirror:['prop','mirror'],
    notebook:['prop','book'], diary:['prop','book'], planet:['prop','planet'], star:['prop','star'],
    moon:['prop','moon'],
    // food & drink
    apple:['food','apple'], pear:['food','apple'], peach:['food','apple'], plum:['food','apple'],
    banana:['food','banana'], orange:['food','orange'], lemon:['food','orange'], lime:['food','orange'],
    melon:['food','melon'], watermelon:['food','melon'], grape:['food','grapes'], grapes:['food','grapes'],
    strawberry:['food','strawberry'], cherry:['food','cherry'], pineapple:['food','pineapple'],
    kiwi:['food','kiwi'], mango:['food','apple'], papaya:['food','apple'], coconut:['food','apple'],
    fig:['food','apple'], bread:['food','bread'], loaf:['food','bread'], cake:['food','cake'],
    pie:['food','cake'], pizza:['food','pizza'], burger:['food','burger'], sandwich:['food','burger'],
    taco:['food','burger'], burrito:['food','burger'], sushi:['food','sushi'], pasta:['food','pasta'],
    spaghetti:['food','pasta'], cheese:['food','cheese'], egg:['food','egg'], carrot:['food','carrot'],
    potato:['food','potato'], tomato:['food','tomato'], onion:['food','potato'], garlic:['food','potato'],
    pumpkin:['food','pumpkin'], squash:['food','pumpkin'], cucumber:['food','potato'],
    pepper:['food','potato'], candy:['food','candy'], lollipop:['food','candy'], donut:['food','donut'],
    cookie:['food','donut'], biscuit:['food','donut'], pancake:['food','cake'], waffle:['food','cake'],
    popcorn:['food','popcorn'], icecream:['food','icecream'], cream:['food','icecream'],
    // Persian — vehicles & aircraft
    'ماشین':['vehicle','car'],'خودرو':['vehicle','car'],'اتومبیل':['vehicle','car'],'قطار':['train','train'],
    'مینی‌بوس':['vehicle','bus'],'ون':['vehicle','van'],'تاکسی':['vehicle','taxi'],'جیپ':['vehicle','car'],'آمبولانس':['vehicle','van'],'سفینه':['aircraft','plane'],
    'دوچرخه':['vehicle','bicycle'],'موتورسیکلت':['vehicle','motorcycle'],'موتور':['vehicle','motorcycle'],
    'اسکوتر':['vehicle','scooter'],'سه‌چرخه':['vehicle','tricycle'],'ویلچر':['vehicle','wheelchair'],
    'تراکتور':['vehicle','tractor'],'بولدوزر':['vehicle','tractor'],'لیفتراک':['vehicle','tractor'],
    'تریلی':['vehicle','truck'],'اتوبوس':['vehicle','bus'],'کامیون':['vehicle','truck'],
    'تراموا':['train','tram'],'مترو':['train','tram'],'لوکوموتیو':['train','train'],
    'هواپیما':['aircraft','plane'],'جت':['aircraft','jet'],'هلیکوپتر':['aircraft','helicopter'],
    'بالگرد':['aircraft','helicopter'],'موشک':['aircraft','rocket'],'بالن':['aircraft','balloon'],
    'پهپاد':['aircraft','drone'],'کشتی':['boat','ship'],'قایق':['boat','boat'],
    'زیردریایی':['boat','submarine'],'قایقرانی':['boat','boat'],
    // Persian — furniture & buildings
    'صندلی':['furniture','chair'],'مبل':['furniture','sofa'],'کاناپه':['furniture','sofa'],
    'تخت':['furniture','bed'],'تختخواب':['furniture','bed'],'گهواره':['furniture','crib'],
    'گنجه':['furniture','wardrobe'],'کمد':['furniture','wardrobe'],'قفسه':['furniture','shelf'],
    'چهارپایه':['furniture','stool'],'نیمکت':['furniture','bench'],
    'کلبه':['building','house'],'ویلا':['building','house'],'عمارت':['building','house'],
    'قصر':['building','castle'],'دژ':['building','castle'],'کلیسا':['building','church'],
    'معبد':['building','temple'],'مسجد':['building','mosque'],'مدرسه':['building','building'],
    'بیمارستان':['building','building'],'کتابخانه':['building','building'],'انبار':['building','building'],
    'کارخانه':['building','building'],'آسیاب':['building','windmill'],'آپارتمان':['building','building'],
    'آسمان‌خراش':['building','building'],'چادر':['building','tent'],'خیمه':['building','tent'],
    'سد':['building','dam'],'قصر':['building','castle'],
    // Persian — tools & weapons
    'چکش':['tool','hammer'],'پتک':['tool','hammer'],'تبر':['tool','axe'],'بیل':['tool','shovel'],
    'بیلچه':['tool','shovel'],'کلنگ':['tool','pickaxe'],'آچار':['tool','wrench'],
    'پیچ‌گوشتی':['tool','screwdriver'],'اره':['tool','saw'],'مته':['tool','drill'],
    'شن‌کش':['tool','rake'],'جارو':['tool','broom'],'فرچه':['tool','brush'],
    'قیچی':['tool','scissors'],'انبردست':['tool','pliers'],'چنگک':['tool','pitchfork'],'داس':['tool','scythe'],
    'شمشیر':['weapon','sword'],'خنجر':['weapon','dagger'],'نیزه':['weapon','spear'],'کمان':['weapon','bow'],
    'تیر':['weapon','arrow'],'تفنگ':['weapon','rifle'],'تپانچه':['weapon','pistol'],
    'توپخانه':['weapon','cannon'],'نارنجک':['weapon','grenade'],'بمب':['weapon','bomb'],
    'گرز':['weapon','mace'],'شلاق':['weapon','whip'],
    // Persian — containers & instruments
    'جعبه':['container','box'],'صندوق':['container','chest'],'صندوقچه':['container','chest'],
    'بشکه':['container','barrel'],'بطری':['container','bottle'],'کوزه':['container','jar'],
    'پارچ':['container','jar'],'لیوان':['container','bottle'],'فنجان':['container','jar'],
    'قوری':['container','kettle'],'سماور':['container','kettle'],'سطل':['container','bucket'],
    'سبد':['container','basket'],'کیسه':['container','bag'],'کیف':['container','bag'],
    'کوله‌پشتی':['container','backpack'],'چمدان':['container','suitcase'],'قفس':['container','cage'],
    'گاوصندوق':['container','safe'],'مخزن':['container','tank'],'فلاسک':['container','bottle'],
    'قمقمه':['container','bottle'],
    'گیتار':['instrument','guitar'],'سه‌تار':['instrument','guitar'],'ویولن':['instrument','violin'],
    'پیانو':['instrument','piano'],'ارگ':['instrument','piano'],'کیبورد':['instrument','piano'],
    'آکاردئون':['instrument','accordion'],'طبل':['instrument','drum'],'دف':['instrument','drum'],
    'تنبک':['instrument','drum'],'شیپور':['instrument','trumpet'],'ترومپت':['instrument','trumpet'],
    'فلوت':['instrument','flute'],'کلارینت':['instrument','flute'],'چنگ':['instrument','harp'],
    'سنتور':['instrument','xylophone'],'نی':['instrument','flute'],
    // Persian — props & food
    'چتر':['prop','umbrella'],'نردبان':['prop','ladder'],'سرسره':['prop','slide'],
    'تاب':['prop','swing'],'الاکلنگ':['prop','seesaw'],'حصار':['prop','fence'],
    'دروازه':['prop','gate'],'تابلو':['prop','sign'],'مجسمه':['prop','statue'],
    'فواره':['prop','fountain'],'آلاچیق':['prop','gazebo'],'ساعت':['prop','clock'],
    'شمع':['prop','candle'],'چراغ':['prop','lamp'],'فانوس':['prop','lamp'],
    'پرچم':['prop','flag'],'بادبادک':['prop','kite'],'چرخ‌دنده':['prop','gear'],
    'قرقره':['prop','gear'],'اهرم':['prop','gear'],'آهنربا':['prop','magnet'],
    'قالی':['prop','carpet'],'فرش':['prop','carpet'],
    'سیب':['food','apple'],'گلابی':['food','apple'],'هلو':['food','apple'],'آلو':['food','apple'],
    'موز':['food','banana'],'پرتقال':['food','orange'],'لیمو':['food','orange'],
    'خیار':['food','potato'],'گوجه‌فرنگی':['food','tomato'],'گوجه':['food','tomato'],
    'هویج':['food','carrot'],'سیب‌زمینی':['food','potato'],'پیاز':['food','potato'],
    'سیر':['food','potato'],'کدو':['food','pumpkin'],'هندوانه':['food','melon'],
    'خربزه':['food','melon'],'انگور':['food','grapes'],'توت‌فرنگی':['food','strawberry'],
    'گیلاس':['food','cherry'],'آلبالو':['food','cherry'],'انار':['food','apple'],
    'خرما':['food','grapes'],'زیتون':['food','potato'],'نان':['food','bread'],
    'کیک':['food','cake'],'شیرینی':['food','cake'],'پیتزا':['food','pizza'],
    'همبرگر':['food','burger'],'ساندویچ':['food','burger'],'تاکو':['food','burger'],
    'سوشی':['food','sushi'],'پاستا':['food','pasta'],'پنیر':['food','cheese'],
    'تخم‌مرغ':['food','egg'],'بستنی':['food','icecream'],'شکلات':['food','candy'],
    'آبنبات':['food','candy'],'دونات':['food','donut'],'کوکی':['food','donut'],
    table:['furniture','table'], shield:['weapon','shield'], book:['prop','book'], treehouse:['building','treehouse']
  });

  var WHOLE_OBJ = normDict({
    'بشقابپرنده':['aircraft','ufo'],
    'فانوسدریایی':['building','lighthouse'],
    'خانهدرختی':['building','treehouse']
  });

  var OBJ_ARCH_PAL = {
    vehicle:{main:'#c23b2e',belly:'#e87a6a',dark:'#6e241a',accent:'#ffd83d'},
    aircraft:{main:'#e8edf2',belly:'#ffffff',dark:'#8d97a1',accent:'#e8542e'},
    boat:{main:'#8a5f38',belly:'#a8763e',dark:'#5d4630',accent:'#f0e3c8'},
    train:{main:'#2e7d46',belly:'#46ad6d',dark:'#1c4630',accent:'#c23b2e'},
    furniture:{main:'#a8763e',belly:'#c9a876',dark:'#5d4630',accent:'#7a4a28'},
    building:{main:'#f0e3c8',belly:'#f7ecd4',dark:'#8a6a45',accent:'#c23b2e'},
    tool:{main:'#9aa3ad',belly:'#c9ced6',dark:'#4a5560',accent:'#8a5f38'},
    weapon:{main:'#cfd8e3',belly:'#eef1f5',dark:'#7d8a99',accent:'#ffb03a'},
    container:{main:'#a8763e',belly:'#c9a876',dark:'#5d4630',accent:'#8a5f38'},
    instrument:{main:'#8a5a34',belly:'#b08a5e',dark:'#4a2c16',accent:'#e8c54a'},
    prop:{main:'#c9ced6',belly:'#e8edf2',dark:'#6b7a8a',accent:'#e8542e'},
    food:{main:'#e8542e',belly:'#ffb03a',dark:'#8a3414',accent:'#3fa362'}
  };
  var OBJ_ARCH_SIZE = { vehicle:1.25, aircraft:1.3, boat:1.25, train:1.5, furniture:0.95,
                        building:1.7, tool:0.75, weapon:0.85, container:0.75, instrument:0.85,
                        prop:0.85, food:0.6 };

  var OBJ_PART_WORDS = normDict({
    wheel:'wheels', roof:'roof', chimney:'chimney', door:'door', window:'window', windows:'window',
    sail:'sail', mast:'mast', dome:'dome', spire:'spire', turret:'turret', propeller:'propeller',
    blade:'blade', handle:'handle', seat:'seat', drawer:'drawer', strings:'strings', pedal:'pedals',
    pedals:'pedals', cockpit:'cockpit', cargo:'cargo', fin:'fin', antenna:'antenna', radar:'radar',
    'چرخ':'wheels','سقف':'roof','دودکش':'chimney','پنجره':'window','بادبان':'sail','دکل':'mast',
    'گنبد':'dome','مناره':'spire','برجک':'turret','ملخ':'propeller','تیغه':'blade','دسته':'handle',
    'کشو':'drawer','سیم':'strings','پدال':'pedals','سکان':'fin'
  });

  var EVENT_WORDS = normDict({
    earthquake:'quake', quake:'quake', tremor:'quake', 'زلزله':'quake',
    explosion:'explosion', explode:'explosion', exploding:'explosion', blast:'explosion', 'انفجار':'explosion',
    eruption:'eruption', erupt:'eruption', 'آتشفشان':'eruption',
    fireworks:'fireworks', firework:'fireworks', pyrotechnics:'fireworks', 'آتشبازی':'fireworks',
    meteor:'meteor', meteorite:'meteor', comet:'meteor', 'شهاب':'meteor', 'شهابسنگ':'meteor',
    eclipse:'eclipse', 'کسوف':'eclipse',
    aurora:'aurora', 'شفق':'aurora',
    party:'party', celebration:'party', festival:'party', carnival:'party', wedding:'party',
    birthday:'party', fiesta:'party', dance:'party', dancing:'party',
    'جشن':'party','مهمانی':'party','عروسی':'party','تولد':'party','رقص':'party',
    tornado:'tornado', hurricane:'tornado', cyclone:'tornado', twister:'tornado', 'گردباد':'tornado',
    tsunami:'tsunami', 'سونامی':'tsunami',
    lightning:'lightning', thunderbolt:'lightning', 'رعدوبرق':'lightning', 'رعد':'lightning',
    wildfire:'wildfire', drought:'drought', heatwave:'drought',
    hail:'hail', hailstorm:'hail', 'تگرگ':'hail',
    rainbow:'rainbow', 'رنگینکمان':'rainbow',
    blizzard:'snow', downpour:'rain',
    rain:'rain', 'باران':'rain', 'بارون':'rain',
    snow:'snow', 'برف':'snow',
    storm:'storm', 'طوفان':'storm',
    wind:'wind', windy:'wind', 'باد':'wind',
    fog:'fog', 'مه':'fog',
    flood:'flood', 'سیل':'flood', 'سیلاب':'flood'
  });

  var OBJ_LIST = dictList(OBJECT_WORDS);
  var OBJP_LIST = dictList(OBJ_PART_WORDS);
  var EVENT_LIST = dictList(EVENT_WORDS);
  var INTENSE_WORDS = ['شدید','قوی','سنگین','heavy','strong','severe','big','بزرگ','huge','massive','violent','mighty','غول'];
  var GENTLE_WORDS = ['light','gentle','small','soft','کوچک','سبک','ملایم','tiny'];

  // Longest-fragment scan with anti-collision rules: exact token always
  // counts; longer keys may match at a token's start (compounds) or
  // anywhere (very long keys: earthquake, spaceship...). Short keys never
  // substring-match, so 'car' can't hide in 'scarpet', 'can' not in 'candle'.
  function scanWordList(list, tokens) {
    var best = null, bestLen = -1, i, j;
    for (i = 0; i < list.length; i++) {
      var k = list[i][0];
      for (j = 0; j < tokens.length; j++) {
        var t = tokens[j];
        var hit = (t === k);
        if (!hit && k.length >= 5 && t.indexOf(k) === 0) hit = true;
        if (!hit && k.length >= 7 && t.indexOf(k) >= 0) hit = true;
        if (!hit && t.length === k.length + 1 && t.slice(-1) === 's' && t.slice(0, -1) === k) hit = true;
        if (hit && k.length > bestLen) { best = list[i][1]; bestLen = k.length; }
      }
    }
    return best === null ? null : { value: best, hitLen: bestLen };
  }

  function describeObject(text) {
    var norm = normalizeText(text);
    if (!norm) return null;
    var tokens = norm.split(' ').filter(Boolean);
    var squashed = norm.replace(/ /g, '');
    var arch, sub, hitLen;
    if (WHOLE_OBJ[squashed]) {
      arch = WHOLE_OBJ[squashed][0]; sub = WHOLE_OBJ[squashed][1]; hitLen = 1000;
    } else {
      var hit = scanWordList(OBJ_LIST, tokens);
      if (!hit) return null;
      arch = hit.value[0]; sub = hit.value[1]; hitLen = hit.hitLen;
    }

    var colHit = scanHit(COLOR_LIST, tokens);
    var bp = OBJ_ARCH_PAL[arch] || OBJ_ARCH_PAL.prop;
    var colors = colHit
      ? { main: colHit, belly: shade(colHit, 1.5), dark: shade(colHit, 0.55), accent: shade(colHit, 0.8) }
      : { main: bp.main, belly: bp.belly, dark: bp.dark, accent: bp.accent };

    function tokHas(words) {
      return tokens.some(function (t) { return words.some(function (w) { return t.indexOf(normFa(w)) >= 0; }); });
    }
    var material = 'plain', flammable = false;
    if (tokHas(['wood', 'چوب'])) { material = 'wood'; flammable = true; }
    if (tokHas(['metal', 'steel', 'iron', 'فلز', 'آهن', 'فولاد'])) material = 'metal';
    if (tokHas(['glass', 'شیشه'])) material = 'glass';
    if (tokHas(['fabric', 'cloth', 'پارچه', 'مخمل'])) { material = 'fabric'; flammable = true; }
    if (tokHas(['stone', 'سنگ'])) material = 'stone';
    if (material === 'wood' && !colHit) colors = { main: '#a8763e', belly: '#c9a876', dark: '#5d4630', accent: '#7a4a28' };
    if (material === 'metal' && !colHit) colors = { main: '#9aa3ad', belly: '#c9ced6', dark: '#4a5560', accent: '#ffb03a' };
    if (material === 'glass' && !colHit) colors = { main: '#9fd8e8', belly: '#cfeef7', dark: '#4a8aa8', accent: '#bfe4ff' };
    if (material === 'stone' && !colHit) colors = { main: '#9aa3ad', belly: '#c3ccd4', dark: '#5d6670', accent: '#e8e2d2' };
    if (material === 'plain' && (arch === 'furniture' || arch === 'container' || arch === 'boat')) flammable = true;

    var parts = {};
    scanAll(OBJP_LIST, tokens, parts);
    var cparts = {};
    scanAll(PART_LIST, tokens, cparts);
    if (cparts.wings) parts.wings = true;
    if (cparts.horns) parts.horns = true;
    if (cparts.spikes) parts.spikes = true;

    var elements = {};
    scanAll(MAT_LIST, tokens, elements);
    var elList = Object.keys(elements).filter(function (k) { return elements[k]; });

    var sizeF = 1, anySize = false, i, j;
    for (i = 0; i < SIZE_LIST.length; i++) {
      for (j = 0; j < tokens.length; j++) {
        if (tokens[j].indexOf(SIZE_LIST[i][0]) >= 0) { sizeF *= SIZE_LIST[i][1]; anySize = true; break; }
      }
    }
    var baseSize = OBJ_ARCH_SIZE[arch] || 0.9;
    var size = Math.max(0.3, Math.min(3.0, baseSize * (anySize ? sizeF : 1)));

    var faName = null;
    for (var fi = 0; fi < tokens.length; fi++) {
      if (/[^\u0000-\u007F]/.test(tokens[fi]) && OBJECT_WORDS[tokens[fi]]) { faName = tokens[fi]; break; }
    }
    var ospec = {
      kind: 'object', arch: arch, sub: sub, colors: colors,
      material: material, parts: parts,
      glow: norm.indexOf('درخش') >= 0 || tokens.some(function (t) { return t.indexOf('glow') >= 0 || t.indexOf('sparkl') >= 0; })
    };

    return {
      name: norm, elements: elList.slice(0, 2), locomotion: 'static',
      flammable: !!flammable, behavior: 'guard', size: +size.toFixed(2),
      glyph: 'object', material: false, fa: faName, color: colors.main,
      spec: ospec, meaningful: true, hitLen: hitLen
    };
  }

  function describeEvent(text) {
    var norm = normalizeText(text);
    if (!norm) return null;
    var tokens = norm.split(' ').filter(Boolean);
    var hit = scanWordList(EVENT_LIST, tokens);
    if (!hit) return null;
    var I = 1, i;
    for (i = 0; i < tokens.length; i++) {
      if (INTENSE_WORDS.indexOf(tokens[i]) >= 0) I *= 1.6;
      if (GENTLE_WORDS.indexOf(tokens[i]) >= 0) I *= 0.6;
    }
    I = Math.max(0.5, Math.min(2.2, I));
    return { kind: hit.value, intensity: Math.round(I * 100) / 100, hitLen: hit.hitLen };
  }

  // Main resolver. With strict=true, unknown words return null instead of
  // a heuristic creature (used by spawnWord to route into describe()).
  function get(raw, strict) {
    var rawTrim = (raw || '').trim();
    if (ALIASES[rawTrim]) rawTrim = ALIASES[rawTrim];
    else {
      var nrm = ALIASES_N[normalizeText(rawTrim).replace(/ /g, '')];
      if (nrm) rawTrim = nrm;
    }
    var w = clean(rawTrim);
    if (ALIASES[w]) w = ALIASES[w];
    else if (ALIASES_N[w]) w = ALIASES_N[w];
    if (!w || /^[0-9]+$/.test(w)) return null;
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

    return strict ? null : heuristic(w);
  }

  global.Vocab = {
    get: get,
    describe: describe,
    describeObject: describeObject,
    describeEvent: describeEvent,
    hasWhole: function (t) { var n = normalizeText(t); return !!(WHOLE_SPECS[n] || WHOLE_SPECS[n.replace(/ /g, '')]); },
    resolvePhrase: resolvePhrase,
    merge: merge,
    colorFor: colorFor,
    ELEMENT_RGB: ELEMENT_RGB,
    hasWord: function (w) { return !!PRESETS[clean(w)] || !!ALIASES[(w || '').trim()]; },
    wordCount: function () { var n = 0; for (var k in PRESETS) if (PRESETS.hasOwnProperty(k)) n++; return n; }
  };
})(window);
