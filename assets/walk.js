/* =========================================================================
   imarket2web - the walk (home page hero)
   =========================================================================

   Scrolling walks the visitor down a night street in Poznań. Every shop on it
   is a real client, with their real website glowing in the window, and the
   last shop is empty and carries the visitor's name. The idea follows the
   "walk-in" pattern from github.com/Motionsites-AI/walk-in-skill (MIT):
   scroll sets one time value, and the camera, the lights and the captions all
   read it, so scrolling up plays everything backwards for free.

   There is no film and no library. The street is about ninety flat quads
   drawn with WebGL2, and the houses are painted into canvases at start-up, so
   the only downloads are this file and the screenshots the page already uses.

   Cost, which matters because this page has to rank:
     - Nothing here runs until the visitor scrolls, taps, types or moves the
       pointer. Before that they see a still of the first frame (walk.css).
     - Frames are drawn only while something changes. Standing still is free.

   The still stays, and the captions become a plain list of clients, when the
   visitor asks for reduced motion, has no WebGL2, has scripts off, or holds a
   phone sideways (under 520px there is no room for the captions).

   Content comes from the HTML: each <li data-img data-sign> in .walk-stops is
   one shop, in order. To add a client, add an <li> and a row to HOUSES.
   ========================================================================= */

(function () {
  'use strict';

  var root = document.querySelector('[data-walk]');
  if (!root) return;
  // The same conditions walk.css uses to pin the street
  if (!window.matchMedia('(prefers-reduced-motion: no-preference) and (min-height: 520px)').matches) return;

  var stage = root.querySelector('.walk-stage');
  var canvas = root.querySelector('canvas');
  var stops = [].slice.call(root.querySelectorAll('.walk-stops > li'));
  var payoff = root.querySelector('.walk-end');
  var bar = root.querySelector('.walk-bar i');

  /* ---- The street ------------------------------------------------------- */

  var HALF = 5;          // half the street's width, metres
  var UNIT = 7;          // width of one house
  var TEX_H = 14;        // height a facade texture covers
  var EYE = 1.75;

  // side: -1 left, 1 right. slot: how many houses down the street.
  var HOUSES = [
    { side: -1, slot: 2, wall: '#6d3f36', trim: '#e9c9a4', roof: 'curve' },
    { side: -1, slot: 3, wall: '#2f5a63', trim: '#d9e2d6', roof: 'tri' },
    { side:  1, slot: 4, wall: '#87633a', trim: '#f3dfb4', roof: 'step' },
    { side:  1, slot: 5, wall: '#3d5a47', trim: '#dfe6cf', roof: 'curve' },
    { side: -1, slot: 6, wall: '#7a4a58', trim: '#f0d3cc', roof: 'step' },
    { side: -1, slot: 7, wall: '#34507a', trim: '#d5e0f0', roof: 'tri' },
    { side:  1, slot: 8, wall: '#5b4a78', trim: '#e2d8ee', roof: 'curve' },
    { side:  1, slot: 9, wall: '#2d5d8c', trim: '#dbe9f7', roof: 'step' }
  ];
  var FILLERS = [
    { wall: '#4d4a52', trim: '#a9a6ad', roof: 'flat' },
    { wall: '#5e4b3d', trim: '#c0a98d', roof: 'tri' },
    { wall: '#3c4c58', trim: '#9db0ba', roof: 'step' },
    { wall: '#574247', trim: '#bfa3a0', roof: 'curve' }
  ];
  var SLOTS = 11;
  var END_Z = -SLOTS * UNIT;
  var LAST = stops.length + 1;       // time value of the empty shop

  function slotZ(slot) { return -(slot + 0.5) * UNIT; }

  /* ---- Small maths ------------------------------------------------------ */

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mix(a, b, k) { return a + (b - a) * k; }
  function smooth(k) { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }
  function norm(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function cross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function rng(seed) {                 // repeatable, so the still matches
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---- Camera: one key per time value ----------------------------------- */

  function lookKey(x, z, tx, ty, tz) {
    var dx = tx - x, dz = z - tz;
    return { x: x, z: z, yaw: Math.atan2(dx, dz), pitch: Math.atan2(ty - EYE, Math.hypot(dx, dz)) };
  }
  function buildKeys(portrait) {
    var keys = [portrait
      ? { x: 0.4, z: 4, yaw: -0.03, pitch: 0.02 }
      : { x: -0.6, z: 4, yaw: -0.25, pitch: 0.12 }];
    for (var i = 0; i < stops.length; i++) {
      var h = HOUSES[i], z = slotZ(h.slot);
      keys.push(portrait
        ? lookKey(-h.side * 3.2, z + 4.6, h.side * HALF, 1.15, z + 0.35)
        : lookKey(-h.side * 2.6, z + 4.2, h.side * HALF, 2.0, z - h.side * 1.7));
    }
    keys.push(lookKey(0, END_Z + (portrait ? 14 : 13.5), 0, portrait ? 0.2 : 1.2, END_Z));
    return keys;
  }
  function cameraAt(keys, t) {
    var i = Math.min(Math.floor(t), keys.length - 2);
    var k = t - i;
    // Mostly eased, a little linear: the walk slows at a shop, never stalls.
    k = mix(k, smooth(k), 0.8);
    var a = keys[i], b = keys[i + 1];
    return { x: mix(a.x, b.x, k), z: mix(a.z, b.z, k), yaw: mix(a.yaw, b.yaw, k), pitch: mix(a.pitch, b.pitch, k) };
  }

  /* ---- Painting ---------------------------------------------------------- */

  function sheet(w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  var WIN = { x: 0.55, y: 0.75, w: 4.5, h: 2.35 };   // shop window, metres

  var SHOW = { w: WIN.w - 0.28, h: WIN.h - 0.2 };     // the page on display in it

  function roofPath(g, type, W, top) {
    // Drawn in metres with y up; the caller has flipped the context.
    g.beginPath();
    g.moveTo(0, 0); g.lineTo(0, top);
    if (type === 'tri') {
      g.lineTo(0.25, top); g.lineTo(W / 2, top + 3.3); g.lineTo(W - 0.25, top);
    } else if (type === 'step') {
      var s = [[0, 0.8], [1.0, 1.7], [1.95, 2.6], [2.75, 3.4]];
      s.forEach(function (p, i) { g.lineTo(p[0], top + p[1]); g.lineTo(s[i + 1] ? s[i + 1][0] : W / 2, top + p[1]); });
      s.slice().reverse().forEach(function (p, i) {
        var n = s[s.length - i];
        g.lineTo(W - (n ? n[0] : W / 2), top + p[1]); g.lineTo(W - p[0], top + p[1]);
      });
    } else if (type === 'curve') {
      g.lineTo(0, top + 0.5);
      g.bezierCurveTo(1.3, top + 0.5, 1.1, top + 1.9, 2.0, top + 2.0);
      g.lineTo(2.0, top + 2.35);
      g.bezierCurveTo(2.5, top + 3.7, W - 2.5, top + 3.7, W - 2.0, top + 2.35);
      g.lineTo(W - 2.0, top + 2.0);
      g.bezierCurveTo(W - 1.1, top + 1.9, W - 1.3, top + 0.5, W, top + 0.5);
    } else {
      g.lineTo(0, top + 0.6); g.lineTo(W, top + 0.6);
    }
    g.lineTo(W, top); g.lineTo(W, 0); g.closePath();
  }

  function paintWindow(g, x, y, w, h, trim, lit, r) {
    g.fillStyle = trim; g.globalAlpha = 0.5;
    g.fillRect(x - 0.13, y - 0.13, w + 0.26, h + 0.26);
    g.globalAlpha = 0.85;
    g.fillRect(x - 0.24, y - 0.24, w + 0.48, 0.13);
    g.fillRect(x - 0.24, y + h + 0.13, w + 0.48, 0.12);
    g.globalAlpha = 1;
    var gr = g.createLinearGradient(0, y, 0, y + h);
    if (lit) {
      gr.addColorStop(0, '#ffd08a'); gr.addColorStop(1, '#e8893c');
    } else {
      gr.addColorStop(0, '#141c2c'); gr.addColorStop(1, '#2b3a55');
    }
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    if (lit) {                          // curtains, and sometimes a plant
      g.fillStyle = 'rgba(120,50,20,.42)';
      g.beginPath(); g.moveTo(x, y + h); g.lineTo(x + w * 0.36, y + h);
      g.quadraticCurveTo(x + w * 0.3, y + h * 0.4, x, y + h * 0.2); g.fill();
      g.beginPath(); g.moveTo(x + w, y + h); g.lineTo(x + w * 0.64, y + h);
      g.quadraticCurveTo(x + w * 0.7, y + h * 0.4, x + w, y + h * 0.2); g.fill();
      if (r > 0.5) {
        g.fillStyle = 'rgba(40,30,20,.75)';
        for (var i = 0; i < 5; i++) {
          g.beginPath(); g.ellipse(x + w * (0.35 + i * 0.075), y + 0.24 + (i % 2) * 0.1, 0.05, 0.17, (i - 2) * 0.35, 0, 7); g.fill();
        }
      }
    } else {
      g.fillStyle = 'rgba(160,190,235,.10)';
      g.beginPath(); g.moveTo(x, y + h * 0.3); g.lineTo(x + w * 0.7, y + h); g.lineTo(x, y + h); g.fill();
    }
    g.fillStyle = '#1b1a1f';
    g.fillRect(x + w / 2 - 0.03, y, 0.06, h);
    g.fillRect(x, y + h * 0.64, w, 0.06);
  }

  function paintHouse(o, seed, shop) {
    var px = shop ? 110 : 74, W = UNIT;
    var c = sheet(Math.round(W * px), Math.round(TEX_H * px));
    var g = c.getContext('2d'), r = rng(seed);
    g.setTransform(px, 0, 0, -px, 0, c.height);
    var top = 9.0 + r() * 1.3;
    if (o.roof === 'flat') top += 1.1;

    g.save();
    roofPath(g, o.roof, W, top); g.clip();
    g.fillStyle = o.wall; g.fillRect(0, 0, W, TEX_H);

    // Render that has seen some weather
    for (var i = 0; i < 900; i++) {
      g.fillStyle = r() > 0.5 ? 'rgba(255,240,220,.028)' : 'rgba(0,0,10,.05)';
      g.beginPath();
      g.ellipse(r() * W, r() * TEX_H, 0.05 + r() * 0.5, 0.04 + r() * 0.26, 0, 0, 7); g.fill();
    }
    // Pilasters
    g.fillStyle = o.trim; g.globalAlpha = 0.16;
    g.fillRect(0, 4.1, 0.42, 20); g.fillRect(W - 0.42, 4.1, 0.42, 20);
    g.globalAlpha = 1;

    // Upper floors
    var floors = 2, fh = (top - 4.5) / floors;
    for (var f = 0; f < floors; f++) {
      for (var n = 0; n < 3; n++) {
        paintWindow(g, 0.95 + n * 2.05, 4.95 + f * fh, 1.0, fh - 1.05, o.trim, r() > 0.5, r());
      }
    }
    if (o.roof !== 'flat') {
      g.fillStyle = o.trim; g.globalAlpha = 0.65;
      g.beginPath(); g.arc(W / 2, top + 1.25, 0.56, 0, 7); g.fill(); g.globalAlpha = 1;
      g.fillStyle = r() > 0.4 ? '#f3ad5c' : '#1c2740';
      g.beginPath(); g.arc(W / 2, top + 1.25, 0.43, 0, 7); g.fill();
      g.fillStyle = '#1b1a1f'; g.fillRect(W / 2 - 0.025, top + 0.8, 0.05, 0.9); g.fillRect(W / 2 - 0.45, top + 1.22, 0.9, 0.05);
    }
    // Cornices
    [[4.05, 0.26], [4.5 + fh - 0.15, 0.13], [top - 0.12, 0.3]].forEach(function (q) {
      g.fillStyle = 'rgba(0,0,0,.34)'; g.fillRect(0, q[0] - 0.16, W, 0.16);
      g.fillStyle = o.trim; g.globalAlpha = 0.72; g.fillRect(0, q[0], W, q[1]); g.globalAlpha = 1;
      g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, q[0] + q[1] - 0.04, W, 0.04);
    });

    // Night: the further up the wall, the less the street lights reach
    var gr = g.createLinearGradient(0, 0, 0, TEX_H);
    gr.addColorStop(0, 'rgba(8,12,30,.18)'); gr.addColorStop(0.35, 'rgba(8,12,30,.34)');
    gr.addColorStop(0.72, 'rgba(8,12,30,.66)'); gr.addColorStop(1, 'rgba(8,12,30,.8)');
    g.fillStyle = gr; g.fillRect(0, 0, W, TEX_H);

    // Ground floor
    g.fillStyle = shop ? '#17181d' : '#24252b'; g.fillRect(0, 0, W, 4.05);
    g.fillStyle = 'rgba(255,255,255,.05)';
    if (shop) {
      [[0.12, 0.3, 0.3, 3.5], [5.17, 0.3, 0.2, 3.5], [6.6, 0.3, 0.28, 3.5], [0.55, 0.18, 4.5, 0.42]].forEach(function (p) {
        g.fillRect(p[0], p[1], p[2], p[3]);
        g.strokeStyle = 'rgba(255,255,255,.10)'; g.lineWidth = 0.02; g.strokeRect(p[0], p[1], p[2], p[3]);
      });
      // Door with a lit pane
      g.fillStyle = '#0d0e12'; g.fillRect(5.42, 0.08, 1.12, 3.02);
      g.fillStyle = o.wall; g.fillRect(5.5, 0.12, 0.96, 2.9);
      gr = g.createLinearGradient(0, 0.9, 0, 2.9);
      gr.addColorStop(0, '#d98a45'); gr.addColorStop(1, '#ffdca0');
      g.fillStyle = gr; g.fillRect(5.64, 0.95, 0.68, 1.92);
      g.fillStyle = o.wall; g.fillRect(5.96, 0.95, 0.04, 1.92); g.fillRect(5.64, 1.9, 0.68, 0.04);
      g.fillStyle = '#e8c88a'; g.beginPath(); g.arc(5.58, 1.35, 0.05, 0, 7); g.fill();
      g.fillStyle = '#4b4a50'; g.fillRect(5.3, 0, 1.36, 0.1);
      // Window frame, then the hole the screenshot shows through
      g.fillStyle = o.trim; g.globalAlpha = 0.9;
      g.fillRect(WIN.x - 0.1, WIN.y - 0.1, WIN.w + 0.2, WIN.h + 0.2); g.globalAlpha = 1;
      g.clearRect(WIN.x, WIN.y, WIN.w, WIN.h);
    } else {
      for (i = 0; i < 8; i++) {          // stone courses
        g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, 0.5 * i, W, 0.035);
      }
      g.fillStyle = '#0f1015';
      g.beginPath(); g.rect(2.75, 0, 1.5, 2.3); g.arc(3.5, 2.3, 0.75, 0, Math.PI); g.fill();
      g.fillStyle = '#3a2f2a';
      g.beginPath(); g.rect(2.86, 0, 1.28, 2.3); g.arc(3.5, 2.3, 0.64, 0, Math.PI); g.fill();
      g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(3.48, 0, 0.04, 2.9);
      paintWindow(g, 0.85, 1.25, 1.05, 1.6, o.trim, r() > 0.45, r());
      paintWindow(g, 5.1, 1.25, 1.05, 1.6, o.trim, r() > 0.45, r());
      g.fillStyle = 'rgba(8,12,30,.22)'; g.fillRect(0, 0, W, 4.05);
    }
    g.restore();

    // A thin moonlit edge so the gables read against the sky
    g.save(); g.beginPath(); g.rect(0, top - 0.1, W, 9); g.clip();
    roofPath(g, o.roof, W, top);
    g.strokeStyle = 'rgba(170,196,240,.34)'; g.lineWidth = 0.07; g.stroke(); g.restore();
    if (shop) g.clearRect(WIN.x, WIN.y, WIN.w, WIN.h);
    return c;
  }

  function fitText(g, text, max, size, weight) {
    do { g.font = weight + ' ' + size + 'px Jura, sans-serif'; size -= 2; }
    while (g.measureText(text).width > max && size > 14);
  }
  function paintSign(text) {
    var c = sheet(1024, 128), g = c.getContext('2d');
    g.textAlign = 'center'; g.textBaseline = 'middle';
    fitText(g, text, 960, 88, 700);
    g.shadowColor = 'rgba(255,190,110,.95)'; g.shadowBlur = 26;
    g.fillStyle = '#ffdca6'; g.fillText(text, 512, 68);
    g.shadowBlur = 8; g.fillStyle = '#fff6e6'; g.fillText(text, 512, 68);
    return c;
  }
  function paintBlade(text, wall, trim) {
    var c = sheet(256, 256), g = c.getContext('2d');
    g.strokeStyle = '#0b0c10'; g.lineWidth = 10;
    g.beginPath(); g.moveTo(0, 16); g.lineTo(236, 16); g.moveTo(128, 16); g.lineTo(128, 50); g.stroke();
    g.fillStyle = wall; g.strokeStyle = trim; g.lineWidth = 9;
    g.beginPath(); g.arc(128, 148, 94, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#fff3dc'; g.textAlign = 'center'; g.textBaseline = 'middle';
    fitText(g, text, 140, 104, 700); g.fillText(text, 128, 154);
    return c;
  }
  function paintLamp() {
    var c = sheet(160, 640), g = c.getContext('2d');
    g.fillStyle = '#0c0d13';
    g.fillRect(75, 150, 10, 470); g.fillRect(68, 430, 24, 14); g.fillRect(64, 560, 32, 80); g.fillRect(70, 150, 20, 16);
    g.beginPath(); g.moveTo(40, 52); g.lineTo(120, 52); g.lineTo(80, 14); g.fill();
    var gr = g.createLinearGradient(0, 54, 0, 150);
    gr.addColorStop(0, '#fff3cf'); gr.addColorStop(1, '#ffc265');
    g.fillStyle = gr; g.beginPath(); g.moveTo(46, 54); g.lineTo(114, 54); g.lineTo(98, 150); g.lineTo(62, 150); g.fill();
    g.strokeStyle = '#0c0d13'; g.lineWidth = 5; g.stroke();
    g.beginPath(); g.moveTo(80, 54); g.lineTo(80, 150); g.lineWidth = 3; g.stroke();
    return c;
  }
  function paintGarland() {
    var c = sheet(1024, 160), g = c.getContext('2d');
    function y(x) { var k = x / 512 - 1; return 128 - 112 * k * k; }
    g.strokeStyle = '#090a10'; g.lineWidth = 3; g.beginPath();
    for (var x = 0; x <= 1024; x += 8) g.lineTo(x, y(x));
    g.stroke();
    for (x = 32; x < 1024; x += 64) {
      var b = y(x) + 10, gr = g.createRadialGradient(x, b, 0, x, b, 22);
      gr.addColorStop(0, 'rgba(255,240,205,1)'); gr.addColorStop(0.25, 'rgba(255,205,120,.95)');
      gr.addColorStop(0.4, 'rgba(255,170,80,.28)'); gr.addColorStop(1, 'rgba(255,150,60,0)');
      g.fillStyle = gr; g.fillRect(x - 22, b - 22, 44, 44);
    }
    return c;
  }
  function paintGlow() {
    var c = sheet(128, 128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (var i = 0; i <= 10; i++) gr.addColorStop(i / 10, 'rgba(255,255,255,' + Math.pow(1 - i / 10, 2.4).toFixed(3) + ')');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return c;
  }
  function paintCobbles() {
    var N = 512, c = sheet(N, N), g = c.getContext('2d'), r = rng(9), rows = 12, h = N / rows;
    g.fillStyle = '#0c0d12'; g.fillRect(0, 0, N, N);
    for (var j = 0; j < rows; j++) {
      var cols = 9, w = N / cols, off = (j % 2) * w / 2;
      for (var i = 0; i < cols; i++) {
        var v = 62 + r() * 62, dx = r() * 5, dy = r() * 5;
        // Drawn twice where a stone crosses the edge, so the tile repeats
        [0, -N].forEach(function (s) {
          var x = i * w + off + 3 + dx + s, y = j * h + 3 + dy;
          var gr = g.createRadialGradient(x + w * 0.42, y + h * 0.36, 2, x + w / 2, y + h / 2, w * 0.62);
          gr.addColorStop(0, 'rgb(' + (v + 34) + ',' + (v + 34) + ',' + (v + 40) + ')');
          gr.addColorStop(1, 'rgb(' + v * 0.5 + ',' + v * 0.5 + ',' + v * 0.56 + ')');
          g.fillStyle = gr; g.beginPath(); g.roundRect(x, y, w - 8, h - 8, 11); g.fill();
        });
      }
    }
    return c;
  }

  // Poznań Town Hall: three tiers of arcades, the three small turrets, the tall tower
  function paintTownHall() {
    var c = sheet(640, 1024), g = c.getContext('2d');
    var stone = '#56607c', light = '#8390b0', dark = '#1a2036', warm = '#ffc673';
    function box(x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); }
    function dome(x, y, w, h) {
      g.fillStyle = '#3f6a68'; g.beginPath(); g.moveTo(x - w / 2, y);
      g.bezierCurveTo(x - w * 0.62, y - h * 0.6, x - w * 0.12, y - h * 0.6, x, y - h);
      g.bezierCurveTo(x + w * 0.12, y - h * 0.6, x + w * 0.62, y - h * 0.6, x + w / 2, y); g.fill();
    }
    // Tower
    box(262, 330, 116, 420, stone); box(262, 330, 20, 420, light);
    [420, 520, 610].forEach(function (y) { box(252, y, 136, 9, light); });
    [450, 550].forEach(function (y) { box(306, y, 28, 48, warm); });
    g.fillStyle = '#fff0cc'; g.beginPath(); g.arc(320, 376, 33, 0, 7); g.fill();
    g.strokeStyle = dark; g.lineWidth = 5; g.stroke();
    g.beginPath(); g.moveTo(320, 376); g.lineTo(320, 353); g.moveTo(320, 376); g.lineTo(336, 384); g.stroke();
    box(250, 320, 140, 12, light);
    box(280, 236, 80, 84, stone); box(294, 250, 14, 54, warm); box(332, 250, 14, 54, warm);
    box(272, 228, 96, 9, light); dome(320, 228, 92, 74);
    box(302, 118, 36, 40, stone); box(313, 126, 14, 30, warm); dome(320, 118, 46, 48);
    box(318, 24, 4, 50, light); g.fillStyle = light;
    g.beginPath(); g.moveTo(304, 26); g.lineTo(320, 34); g.lineTo(336, 26); g.lineTo(324, 46); g.lineTo(316, 46); g.fill();
    // Attic and turrets
    box(110, 640, 420, 74, stone);
    for (var i = 0; i < 14; i++) {
      g.fillStyle = light; g.beginPath(); g.moveTo(112 + i * 30, 640); g.lineTo(127 + i * 30, 618); g.lineTo(142 + i * 30, 640); g.fill();
    }
    [140, 320, 500].forEach(function (x) { box(x - 20, 590, 40, 56, stone); box(x - 6, 602, 12, 30, warm); dome(x, 590, 48, 58); });
    // Loggia
    box(110, 714, 420, 310, stone);
    [720, 822, 924].forEach(function (y, t) {
      box(100, y - 8, 440, 9, light);
      var n = t === 0 ? 10 : 5, w = 400 / n;
      for (var k = 0; k < n; k++) {
        var x = 120 + k * w, a = w * 0.36, yy = y + 22 + a;
        g.fillStyle = dark; g.beginPath(); g.arc(x + w / 2, yy, a, Math.PI, 0); g.rect(x + w / 2 - a, yy, a * 2, 90 - 22 - a); g.fill();
        g.fillStyle = 'rgba(255,184,96,.5)'; g.beginPath(); g.arc(x + w / 2, yy, a * 0.72, Math.PI, 0); g.rect(x + w / 2 - a * 0.72, yy, a * 1.44, 90 - 26 - a); g.fill();
      }
    });
    return c;
  }

  /* ---- WebGL ------------------------------------------------------------- */

  var FOG = [0.055, 0.075, 0.15];

  var VS = '#version 300 es\nin vec2 a;uniform mat4 vp;uniform vec3 o,u,v;uniform vec4 uvr;out vec2 t;out vec3 w;' +
    'void main(){w=o+u*a.x+v*a.y;t=vec2(mix(uvr.x,uvr.z,a.x),mix(uvr.w,uvr.y,a.y));gl_Position=vp*vec4(w,1.);}';

  var FS = '#version 300 es\nprecision highp float;in vec2 t;in vec3 w;uniform sampler2D s;uniform vec3 cam,fog,tint;' +
    'uniform float glow,haze;out vec4 c;void main(){vec4 p=texture(s,t);p.rgb*=tint;' +
    'float f=(1.-exp(-distance(w,cam)*.017))*haze;' +
    'if(glow>.5){c=vec4(p.rgb*p.a*(1.-f),0.);return;}' +
    'if(p.a<.02)discard;c=vec4(mix(p.rgb,fog*p.a,f),p.a);}';

  var SKY_VS = '#version 300 es\nin vec2 a;out vec2 n;void main(){n=a*2.-1.;gl_Position=vec4(n,1.,1.);}';
  var SKY_FS = '#version 300 es\nprecision highp float;in vec2 n;uniform vec3 f,r,u;uniform vec2 k;uniform float flip;out vec4 c;' +
    'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}' +
    'void main(){vec3 d=normalize(f+r*n.x*k.x+u*n.y*k.y);d.y*=flip;float e=max(d.y,0.);' +
    'vec3 a=mix(vec3(.20,.22,.38),vec3(.055,.08,.19),smoothstep(0.,.36,e));a=mix(a,vec3(.03,.04,.10),smoothstep(.3,.9,e));' +
    'a+=vec3(.20,.10,.03)*exp(-e*9.);' +
    'vec2 g=vec2(atan(d.x,-d.z),d.y)*70.;vec2 i=floor(g);float q=h(i);vec2 o=fract(g)-.5-(vec2(h(i+3.),h(i+7.))-.5)*.6;' +
    'a+=step(.93,q)*smoothstep(.10,.0,length(o))*smoothstep(.12,.4,e)*(.25+.75*h(i+1.));c=vec4(a,1.);}';

  var GROUND_FS = '#version 300 es\nprecision highp float;in vec2 t;in vec3 w;uniform sampler2D s,m;uniform vec3 cam,fog;uniform vec2 res;out vec4 c;' +
    'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}' +
    'float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}' +
    'void main(){float d=distance(w,cam);vec3 b=texture(s,w.xz*.36).rgb;float l=b.r;' +
    'float wet=smoothstep(.38,.72,ns(w.xz*.45)*.7+ns(w.xz*1.3)*.3);' +
    'vec2 q=gl_FragCoord.xy/res;float near=1./(1.+d*.12);q.x+=(l-.35)*.035*near;vec3 g=vec3(0.);float z=0.;' +
    'for(int i=0;i<9;i++){float k=float(i)-3.;float a=exp(-k*k*.07);g+=texture(m,clamp(q+vec2(0.,k*(.007+.012*(1.-wet))*(.4+near)),.002,.998)).rgb*a;z+=a;}g/=z;' +
    'float kerb=smoothstep(3.55,3.6,abs(w.x))-smoothstep(3.78,3.83,abs(w.x));' +
    'vec3 col=b*vec3(.27,.30,.46)+kerb*vec3(.05,.055,.075);col+=g*(mix(.55,1.25,wet)*(.6+l));' +
    'c=vec4(mix(col,fog,(1.-exp(-d*.017))*.8),1.);}';

  function start() {
    var gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return Promise.reject(new Error('no webgl2'));

    function program(vs, fs) {
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (d) {
        var s = gl.createShader(d[0]); gl.shaderSource(s, d[1]); gl.compileShader(s); gl.attachShader(p, s);
      });
      gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'shader');
      var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
      return { p: p, u: u };
    }
    var aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    function texture(src, repeat) {
      var t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      var wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      if (aniso) gl.texParameteri(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      return t;
    }

    var P, SKY, GROUND, quads = [], T = {}, keys, portrait = null;
    var mirror = { fb: null, tex: null, rb: null, w: 0, h: 0 };
    var FULL = [0, 0, 1, 1];

    /* A quad: o = bottom-left corner, u/v = edges. lit() scales its colour. */
    function quad(q) { q.uv = q.uv || FULL; q.tint = q.tint || [1, 1, 1]; quads.push(q); return q; }

    // Places something on a facade, in metres from the house's lower left corner
    function onWall(side, z, x, y, w, h, out) {
      if (side === 0) return { o: [-UNIT / 2 + x, y, END_Z + out], u: [w, 0, 0], v: [0, h, 0] };
      var X = side * (HALF - out);
      return side < 0
        ? { o: [X, y, z + UNIT / 2 - x], u: [0, 0, -w], v: [0, h, 0] }
        : { o: [X, y, z - UNIT / 2 + x], u: [0, 0, w], v: [0, h, 0] };
    }
    function add(place, extra) { for (var k in extra) place[k] = extra[k]; return quad(place); }

    function addShop(side, z, look, seed, sign, mark, screen, lit) {
      add(onWall(side, z, 0, 0, UNIT, TEX_H, 0), { tex: texture(paintHouse(look, seed, true)), order: 0 });
      // Behind the glass: a warm back wall, and the client's page standing in front of it
      add(onWall(side, z, WIN.x - 0.6, WIN.y - 0.4, WIN.w + 1.2, WIN.h + 0.8, -0.5), { tex: T.warm, order: 6, lit: lit, dim: 0.16 });
      var s = add(onWall(side, z, WIN.x + 0.14, WIN.y + 0.1, SHOW.w, SHOW.h, -0.2), { tex: screen, order: 4, lit: lit, dim: 0.16 });
      // Warm light spilling out of the window, onto the wall and the stones
      add(onWall(side, z, -1.2, -0.9, UNIT + 2.4, 6.6, 0.06), { tex: T.glow, glow: 1, tint: [0.44, 0.27, 0.12], lit: lit, dim: 0.12, order: -1 });
      var g = side === 0
        ? { o: [-4, 0.02, END_Z + 0.1], u: [8, 0, 0], v: [0, 0, 5.4] }
        : { o: [side * HALF, 0.02, z + 4.2], u: [-side * 5.2, 0, 0], v: [0, 0, -8.4] };
      g.uv = [0.5, 0, 1, 1];
      if (side === 0) g.uv = [0, 0.5, 1, 0];
      add(g, { tex: T.glow, glow: 1, tint: [0.5, 0.31, 0.14], lit: lit, dim: 0.1, order: 6 });
      add(onWall(side, z, 0.25, 3.26, 5.9, 0.7375, 0.08), { tex: texture(paintSign(sign)), lit: lit, dim: 0.16, order: -2 });
      if (mark) {
        quad({ o: [side < 0 ? -HALF : HALF - 1.05, 3.95, z + UNIT / 2 - 0.35], u: [1.05, 0, 0], v: [0, 1.05, 0],
          uv: side < 0 ? FULL : FULL, tex: texture(paintBlade(mark, look.wall, look.trim)), order: -3 });
      }
      return s;
    }

    function pause() { return new Promise(function (ok) { setTimeout(ok, 0); }); }

    function litAt(i) {
      // Lamps come on as you reach a shop, and stay on behind you
      return function (t) { return mix(0.62, 1, smooth((t - i + 0.95) / 0.7)); };
    }

    function build() {
      P = program(VS, FS); SKY = program(SKY_VS, SKY_FS); GROUND = program(VS, GROUND_FS);
      var buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      T.glow = texture(paintGlow());
      var warm = sheet(4, 4), wg = warm.getContext('2d');
      wg.fillStyle = '#e9b779'; wg.fillRect(0, 0, 4, 4); T.warm = texture(warm); T.cobbles = texture(paintCobbles(), true);

      var chain = document.fonts ? document.fonts.load('700 40px Jura', 'AaŻЯї').catch(function () {}) : Promise.resolve();
      var taken = {};

      stops.forEach(function (li, i) {
        chain = chain.then(pause).then(function () {
          var h = HOUSES[i], sign = li.getAttribute('data-sign');
          taken[h.side + ':' + h.slot] = 1;
          var screen = addShop(h.side, slotZ(h.slot), h, 20 + i, sign, li.getAttribute('data-mark'), T.warm, litAt(i + 1));
          var img = new Image();
          img.src = li.getAttribute('data-img');
          img.decode().then(function () {
            // Crop to the window's shape; every one of these pages reads from the top
            var ar = SHOW.w / SHOW.h, ia = img.naturalWidth / img.naturalHeight;
            screen.uv = ia > ar ? [0.5 - ar / ia / 2, 0, 0.5 + ar / ia / 2, 1] : [0, 0, 1, ia / ar];
            screen.tex = texture(img); kick();
          }).catch(function () {});
        });
      });

      return chain.then(pause).then(function () {
        // The empty shop: dark until you get there
        var c = sheet(900, 500), g = c.getContext('2d');
        var gr = g.createRadialGradient(450, 210, 20, 450, 250, 560);
        gr.addColorStop(0, '#ffe7b8'); gr.addColorStop(1, '#d98a3c');
        g.fillStyle = gr; g.fillRect(0, 0, 900, 500);
        g.fillStyle = '#fff'; g.shadowColor = 'rgba(90,40,0,.35)'; g.shadowBlur = 24; g.shadowOffsetY = 8;
        g.beginPath(); g.roundRect(130, 196, 640, 96, 48); g.fill(); g.shadowColor = 'transparent';
        g.strokeStyle = '#1668D8'; g.lineWidth = 8; g.beginPath(); g.arc(190, 240, 17, 0, 7); g.moveTo(203, 253); g.lineTo(217, 267); g.stroke();
        g.fillStyle = '#17171A'; g.textBaseline = 'middle'; g.textAlign = 'left';
        var q = payoff.getAttribute('data-query'); fitText(g, q, 490, 40, 600); g.fillText(q, 245, 246);
        addShop(0, 0, { wall: '#274a86', trim: '#e6edf8', roof: 'curve' }, 77, payoff.getAttribute('data-sign'), null, texture(c),
          function (t) { return smooth((t - LAST + 0.75) / 0.6); });
        return pause();
      }).then(function () {
        var tex = FILLERS.map(function (f, i) { return texture(paintHouse(f, 50 + i, false)); });
        for (var s = -1; s <= 1; s += 2) {
          for (var k = -1; k < SLOTS; k++) {
            if (taken[s + ':' + k]) continue;
            add(onWall(s, slotZ(k), 0, 0, UNIT, TEX_H, 0), { tex: tex[(k * 3 + (s > 0 ? 2 : 1) + 8) % 4], order: 0 });
          }
        }
        [-2, -1, 1, 2].forEach(function (k, i) {
          quad({ o: [k * UNIT - UNIT / 2, 0, END_Z], u: [UNIT, 0, 0], v: [0, TEX_H, 0], tex: tex[(i + 1) % 4], order: 0 });
        });
        return pause();
      }).then(function () {
        quad({ o: [-9, -4, END_Z - 22], u: [24, 0, 0], v: [0, 38.4, 0], tex: texture(paintTownHall()), haze: 0.42, order: 0 });
        quad({ o: [-10, 8, END_Z - 23], u: [26, 0, 0], v: [0, 28, 0], tex: T.glow, glow: 1, haze: 0.3, tint: [0.22, 0.17, 0.12], order: 0 });
        var lamp = texture(paintLamp()), garland = texture(paintGarland());
        [[1, -3.5], [1, -17.5], [-1, -31.5], [1, -45.5], [-1, -59.5], [1, -73], [-1, -73]].forEach(function (l) {
          var x = l[0] * 3.95, z = l[1];
          quad({ at: [x, 0, z], size: [1.05, 4.2], tex: lamp, order: -1 });
          quad({ at: [x, 1.15, z], size: [4.8, 4.8], tex: T.glow, glow: 1, tint: [0.75, 0.48, 0.2], order: -2 });
        });
        [-6, -15, -30, -44, -58, -68].forEach(function (z, i) {
          quad({ o: [-HALF, 5.3 + (i % 2) * 0.4, z], u: [2 * HALF, 0, 0], v: [0, 1.56, 0], tex: garland, order: -1 });
        });
      });
    }

    /* ---- Drawing ---- */

    function resize() {
      var w = stage.clientWidth, h = stage.clientHeight;
      var d = Math.min(window.devicePixelRatio || 1, w < 820 ? 2 : 1.5);
      // Keep very large monitors to a sane number of pixels
      d = Math.min(d, Math.sqrt(3.2e6 / (w * h)));
      var W = Math.round(w * d), H = Math.round(h * d);
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W; canvas.height = H;
        var mw = W >> 1, mh = H >> 1;
        if (!mirror.fb) { mirror.fb = gl.createFramebuffer(); mirror.tex = gl.createTexture(); mirror.rb = gl.createRenderbuffer(); }
        gl.bindTexture(gl.TEXTURE_2D, mirror.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, mw, mh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.bindRenderbuffer(gl.RENDERBUFFER, mirror.rb);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, mw, mh);
        gl.bindFramebuffer(gl.FRAMEBUFFER, mirror.fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, mirror.tex, 0);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, mirror.rb);
        mirror.w = mw; mirror.h = mh;
      }
      var p = w / h < 0.8;
      if (p !== portrait) { portrait = p; keys = buildKeys(p); }
    }

    function draw(t, sway) {
      var cam = cameraAt(keys, t), aspect = canvas.width / canvas.height;
      cam.x += sway * 0.22; cam.yaw += sway * 0.018;
      // The still is cropped like object-fit: cover, so the lens has to be too
      var ref = portrait ? 0.5625 : 16 / 9;
      var ky = Math.tan((portrait ? 62 : 50) * Math.PI / 360);
      if (aspect > ref) ky *= ref / aspect;
      var kx = ky * aspect;

      var pos = [cam.x, EYE, cam.z];
      var f = [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), -Math.cos(cam.yaw) * Math.cos(cam.pitch)];
      var r = norm(cross(f, [0, 1, 0])), u = cross(r, f), n = 0.1, z = 220;
      var A = (z + n) / (n - z), B = 2 * z * n / (n - z);
      function matrix(m) {               // m = -1 mirrors the world in the ground
        return new Float32Array([
          r[0] / kx, u[0] / ky, -f[0] * A, f[0],
          m * r[1] / kx, m * u[1] / ky, -m * f[1] * A, m * f[1],
          r[2] / kx, u[2] / ky, -f[2] * A, f[2],
          -dot(r, pos) / kx, -dot(u, pos) / ky, dot(f, pos) * A + B, -dot(f, pos)]);
      }

      // Back to front, with a nudge so layers on one wall keep their order
      quads.forEach(function (q) {
        if (q.at) {
          q.u = [r[0] * q.size[0], 0, r[2] * q.size[0]]; q.v = [0, q.size[1], 0];
          q.o = [q.at[0] - q.u[0] / 2, q.at[1], q.at[2] - q.u[2] / 2];
        }
        var c = [0, 1, 2].map(function (i) { return q.o[i] + (q.u[i] + q.v[i]) / 2 - pos[i]; });
        q.d = Math.hypot(c[0], c[2]) + q.order * 0.45;
      });
      quads.sort(function (a, b) { return b.d - a.d; });

      function sky(flip) {
        gl.useProgram(SKY.p); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
        gl.uniform3fv(SKY.u.f, f); gl.uniform3fv(SKY.u.r, r); gl.uniform3fv(SKY.u.u, u);
        gl.uniform2f(SKY.u.k, kx, ky); gl.uniform1f(SKY.u.flip, flip);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      function world(vp) {
        gl.useProgram(P.p); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL);
        gl.activeTexture(gl.TEXTURE0);
        gl.uniformMatrix4fv(P.u.vp, false, vp); gl.uniform1i(P.u.s, 0);
        gl.uniform3fv(P.u.cam, pos); gl.uniform3fv(P.u.fog, FOG);
        quads.forEach(function (q) {
          var l = q.lit ? mix(q.dim, 1, q.lit(t)) : 1;
          gl.depthMask(!q.glow);
          gl.bindTexture(gl.TEXTURE_2D, q.tex);
          gl.uniform3f(P.u.tint, q.tint[0] * l, q.tint[1] * l, q.tint[2] * l);
          gl.uniform1f(P.u.glow, q.glow ? 1 : 0); gl.uniform1f(P.u.haze, q.haze === undefined ? 1 : q.haze);
          gl.uniform3fv(P.u.o, q.o); gl.uniform3fv(P.u.u, q.u); gl.uniform3fv(P.u.v, q.v); gl.uniform4fv(P.u.uvr, q.uv);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        });
        gl.depthMask(true);
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, mirror.fb); gl.viewport(0, 0, mirror.w, mirror.h);
      gl.clear(gl.DEPTH_BUFFER_BIT); sky(-1); world(matrix(-1));

      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.DEPTH_BUFFER_BIT); sky(1);
      gl.useProgram(GROUND.p); gl.enable(gl.DEPTH_TEST);
      gl.uniformMatrix4fv(GROUND.u.vp, false, matrix(1));
      gl.uniform3f(GROUND.u.o, -40, 0, 20); gl.uniform3f(GROUND.u.u, 80, 0, 0); gl.uniform3f(GROUND.u.v, 0, 0, END_Z - 60);
      gl.uniform3fv(GROUND.u.cam, pos); gl.uniform3fv(GROUND.u.fog, FOG); gl.uniform2f(GROUND.u.res, canvas.width, canvas.height);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mirror.tex); gl.uniform1i(GROUND.u.m, 1);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.cobbles); gl.uniform1i(GROUND.u.s, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      world(matrix(1));
    }

    /* ---- Scroll drives everything ---- */

    var now = -1, swayNow = 0, swayTo = 0, raf = 0, last = 0, ready = false, alive = true;

    function kick() { if (ready && alive && !raf) { last = 0; raf = requestAnimationFrame(tick); } }
    function tick(ms) {
      raf = 0;
      var want = timeAt();
      var box = root.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight) { now = want; return; }
      var dt = last ? Math.min(ms - last, 60) : 16; last = ms;
      if (now < 0) now = want;
      now += (want - now) * (1 - Math.exp(-dt / 95));
      swayNow += (swayTo - swayNow) * (1 - Math.exp(-dt / 260));
      if (Math.abs(want - now) < 0.0006) now = want;
      if (Math.abs(swayTo - swayNow) < 0.002) swayNow = swayTo;
      draw(now, swayNow);
      if (now !== want || swayNow !== swayTo) raf = requestAnimationFrame(tick);
    }

    canvas.addEventListener('webglcontextlost', function () { alive = false; root.classList.remove('is-live'); });

    return build().then(function () {
      resize(); ready = true; now = timeAt(); draw(now, 0);
      root.classList.add('is-live');
      window.addEventListener('scroll', kick, { passive: true });
      window.addEventListener('resize', function () { resize(); kick(); });
      if (window.matchMedia('(hover: hover)').matches) {
        root.addEventListener('pointermove', function (e) { swayTo = e.clientX / innerWidth * 2 - 1; kick(); }, { passive: true });
      }
      kick();
    });
  }

  /* ---- Time, captions and the way in -------------------------------------
     Kept outside start() so the captions work even before the street does.   */

  // The first leg lasts until the headline has scrolled away, however tall it
  // is on this screen. The last stretch holds still in front of the empty shop.
  var INTRO = 1.9, HOLD = 0.85, SPAN = 0, copy = root.querySelector('.hero--matrix');
  function measure() {
    var rest = stops.length + HOLD, h = copy.offsetHeight;
    INTRO = clamp(h * rest / Math.max(1, 0.8 * travel() - h), 1.9, 4);
    SPAN = INTRO + rest;
  }

  function travel() { return Math.max(1, root.offsetHeight - stage.offsetHeight); }
  function stickyTop() { return parseFloat(getComputedStyle(stage).top) || 0; }
  function timeAt() {
    var y = clamp((stickyTop() - root.getBoundingClientRect().top) / travel(), 0, 1) * SPAN;
    return y < INTRO ? y / INTRO : Math.min(LAST, 1 + y - INTRO);
  }
  function scrollFor(t) {
    var y = t < 1 ? t * INTRO : t - 1 + INTRO;
    return root.getBoundingClientRect().top + scrollY - stickyTop() + y / SPAN * travel();
  }

  var shown = -1;
  function captions() {
    var t = timeAt(), at = t > LAST - 0.42 ? LAST : t > 0.8 && Math.abs(t - Math.round(t)) < 0.4 ? Math.round(t) : 0;
    bar.style.transform = 'scaleX(' + (t / LAST).toFixed(4) + ')';
    if (at === shown) return;
    shown = at;
    stops.forEach(function (li, i) { li.classList.toggle('is-on', i + 1 === at); });
    payoff.classList.toggle('is-on', at === LAST);
    root.classList.toggle('is-walking', t > 0.45);
  }
  window.addEventListener('scroll', captions, { passive: true });
  window.addEventListener('resize', function () { measure(); captions(); });
  measure(); captions();

  // Tabbing to a caption walks you to its shop
  root.addEventListener('focusin', function (e) {
    if (!e.target.matches(':focus-visible')) return;
    var li = e.target.closest('.walk-stops > li'), t = li ? stops.indexOf(li) + 1 : payoff.contains(e.target) ? LAST : 0;
    if (t && t !== shown) window.scrollTo({ top: scrollFor(t), behavior: 'instant' });
  });

  var WAKE = ['scroll', 'pointermove', 'touchstart', 'keydown'], begun = false;
  function wake() {
    if (begun) return;
    begun = true;
    WAKE.forEach(function (e) { window.removeEventListener(e, wake); });
    try {
      start().catch(plain);
    } catch (e) { plain(); }
  }
  function plain() { root.classList.add('is-plain'); }   // no street: the still and a list
  WAKE.forEach(function (e) { window.addEventListener(e, wake, { passive: true }); });
  if (scrollY > 0) wake();
})();
