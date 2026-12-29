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
    if (norm.indexOf('درخش') >= 0 || norm.indexOf('نوران') >= 0 || tokens.some(function (t) { return t.indexOf('glow') >= 0 || t.indexOf('shin') >= 0; })) spec.glow = true;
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
      spec: spec
    };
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
    hasWhole: function (t) { var n = normalizeText(t); return !!(WHOLE_SPECS[n] || WHOLE_SPECS[n.replace(/ /g, '')]); },
    resolvePhrase: resolvePhrase,
    merge: merge,
    colorFor: colorFor,
    ELEMENT_RGB: ELEMENT_RGB,
    hasWord: function (w) { return !!PRESETS[clean(w)] || !!ALIASES[(w || '').trim()]; },
    wordCount: function () { var n = 0; for (var k in PRESETS) if (PRESETS.hasOwnProperty(k)) n++; return n; }
  };
})(window);
