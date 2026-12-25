/* =========================================================================
   imarket2web - the walk (home page hero)
   =========================================================================

   Scrolling walks the visitor down a snowy old-town street at dusk. Every shop
   on it is a real client, with their real website in the display window, and
   the last shop, on a small square, carries the visitor's name. The idea
   follows the "walk-in" pattern from github.com/Motionsites-AI/walk-in-skill
   (MIT): scroll sets one time value, and the camera, the lights and the
   captions all read it, so scrolling up plays everything backwards for free.

   How photographs become a street:
     - The opening and the last square are single pictures, projected back out
       of the point they were "taken" from, onto simple walls and a floor.
       Standing at that point you see the picture itself; moving away from it
       you get true perspective.
     - The shops are flat pictures of house fronts, two to a picture, stood up
       along both sides of the street. Their windows are cut out, and the
       clients' own screenshots stand behind the glass, untouched.
     - The ground is the opening picture's snow, laid flat and repeated.

   Cost, which matters because this page has to rank:
     - Nothing here runs or downloads until the visitor scrolls, taps, types
       or moves the pointer. Before that they see a still of the first frame.
     - Snow falls while the visitor is active, then thins out and stops, and
       with it all drawing.
     - No library.

   The still stays, and the captions become a plain list of clients, when the
   visitor asks for reduced motion, has no WebGL2, has scripts off, or holds a
   phone sideways (under 520px there is no room for the captions).

   Content comes from the HTML: each <li data-img> in .walk-stops is one shop,
   in order, left and right in turn. To add a client, add an <li>; the first
   eight have a front of their own in HOUSES, after that the fronts repeat.
   ========================================================================= */

(function () {
  'use strict';

  var root = document.querySelector('[data-walk]');
  if (!root) return;
  // The same conditions walk.css uses to pin the stage
  if (!window.matchMedia('(prefers-reduced-motion: no-preference) and (min-height: 520px)').matches) return;

  var stage = root.querySelector('.walk-stage');
  var canvas = root.querySelector('canvas');
  var stops = [].slice.call(root.querySelectorAll('.walk-stops > li'));
  var payoff = root.querySelector('.walk-end');
  var bar = root.querySelector('.walk-bar i');
  var IMAGES = new URL('../images/walk/', document.currentScript.src).href;

  /* ---- The street, in metres -------------------------------------------- */

  var F = 2 / 3;              // every picture: focal length / picture width
  var RATIO = 16 / 9;
  var EYE = 1.55;
  var HALF = 7.5;             // half the street's width
  var UNIT = 6.4;             // width of one house
  var FIRST = 16.7;           // where the opening picture's first house ends
  // horizon: part of the picture's height. far: distance of its far end
  var OPEN = { horizon: 0.713, far: 70 };
  var SQUARE = { horizon: 0.64, far: 9.65 };
  var LAST = stops.length + 1;

  // House fronts, in thousandths of the picture's width. x: left and right edge.
  // base: where the wall meets the snow. win, sign: left, top, right, bottom.
  // upper: the band of wall above the shop, used again for the next floor.
  var PX = 1000, PY = 558;
  var HOUSES = [
    { pic: 1, x: [57, 502], base: 496, win: [121, 316, 370, 440], sign: [116, 231, 459, 264], upper: 198 },
    { pic: 1, x: [505, 982], base: 497, win: [657, 316, 916, 440], sign: [560, 231, 922, 264], upper: 198 },
    { pic: 2, x: [36, 500], base: 522, win: [112, 329, 316, 471], sign: [104, 277, 428, 313], upper: 205 },
    { pic: 2, x: [507, 950], base: 522, win: [578, 329, 797, 471], sign: [545, 274, 935, 316], upper: 207 },
    { pic: 3, x: [46, 505], base: 512, win: [105, 282, 341, 465], sign: [104, 222, 442, 254], upper: 178 },
    { pic: 3, x: [515, 940], base: 515, win: [705, 331, 892, 466], sign: [600, 206, 903, 247], upper: 165, dark: 1 },
    { pic: 4, x: [0, 500], base: 503, win: [95, 275, 340, 446], sign: [62, 200, 480, 245], upper: 155 },
    { pic: 4, x: [507, 990], base: 503, win: [580, 278, 820, 446], sign: [545, 200, 960, 245], upper: 155 }
  ];
  var NARROW = { pic: 3, x: [335, 505], base: 512, upper: 178 };   // fills the half-house gaps
  var END_Z = -(FIRST + (Math.ceil(stops.length / 2) + 0.5) * UNIT);

  function sideOf(i) { return i % 2 ? 1 : -1; }
  // The right side starts half a house later, so the shops take turns
  function houseZ(i) { return -(FIRST + (Math.floor(i / 2) + (i % 2 ? 1 : 0.5)) * UNIT); }
  // The middle of a shop's window, measured along the street from the house's middle
  function windowAt(h, side) {
    return ((h.win[0] + h.win[2]) - (h.x[0] + h.x[1])) / 2 / (h.x[1] - h.x[0]) * UNIT * side;
  }

  /* ---- Small maths ------------------------------------------------------ */

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mix(a, b, k) { return a + (b - a) * k; }
  function smooth(k) { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }

  /* ---- Camera: one key per time value -----------------------------------
     It stays level, like an architect's camera: instead of tilting, "rise"
     slides the picture up or down, so house walls stay upright.            */

  function riseFor(horizon) { return (horizon - 0.5) / F / RATIO; }
  function buildKeys(portrait) {
    var keys = [{ x: 0, z: 0, yaw: 0, rise: riseFor(OPEN.horizon) }];
    for (var i = 0; i < stops.length; i++) {
      var s = sideOf(i), z = houseZ(i), mid = windowAt(HOUSES[i % HOUSES.length], s);
      var x = s * (portrait ? 0.4 : 0.2), cz = z + mid + (portrait ? 2.2 : 2.6), tz = z + mid * (portrait ? 1 : 0.6);
      keys.push({ x: x, z: cz, yaw: Math.atan2(s * HALF - x, cz - tz), rise: portrait ? -0.13 : -0.03 });
    }
    keys.push({ x: 0, z: END_Z + (portrait ? 0 : 1.6), yaw: 0, rise: riseFor(SQUARE.horizon) - (portrait ? 0.24 : 0.13) });
    return keys;
  }
  function cameraAt(keys, t) {
    var i = Math.min(Math.floor(t), keys.length - 2), k = t - i;
    // Mostly eased, a little linear: the walk slows at a shop, never stalls.
    k = mix(k, smooth(k), i ? 0.8 : 0.35);
    var a = keys[i], b = keys[i + 1], yaw;
    if (!i) yaw = b.yaw * smooth((k - 0.5) / 0.5);
    else if (i === keys.length - 2) yaw = a.yaw * (1 - smooth(k * 1.5));
    else yaw = mix(a.yaw, b.yaw, k) * (1 - 0.75 * Math.sin(Math.PI * k));   // look down the street between two shops
    return { x: mix(a.x, b.x, i ? k : smooth((k - 0.5) / 0.5)), z: mix(a.z, b.z, k), yaw: yaw, rise: mix(a.rise, b.rise, smooth(k)) };
  }

  /* ---- Painting ---------------------------------------------------------- */

  function sheet(w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  function fitText(g, text, max, size, weight) {
    do { g.font = weight + ' ' + size + 'px Jura, sans-serif'; size -= 2; }
    while (g.measureText(text).width > max && size > 14);
  }
  // Gilded letters for a sign board; dark ones where the board is white
  function paintSign(text, ratio, dark) {
    var c = sheet(1024, Math.round(1024 / ratio)), g = c.getContext('2d'), h = c.height;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    fitText(g, text, 940, Math.round(h * 0.74), 700);
    g.shadowColor = dark ? 'transparent' : 'rgba(0,0,0,.55)'; g.shadowOffsetY = 4; g.shadowBlur = 5;
    g.fillStyle = dark ? '#1c2230' : '#f7dfae'; g.fillText(text, 512, h * 0.54);
    return c;
  }
  // The last shop's two windows: a search on the left, what is searched for on the right
  function paintSearch() {
    var c = sheet(400, 500), g = c.getContext('2d');
    g.fillStyle = '#fff'; g.beginPath(); g.roundRect(50, 100, 300, 300, 36); g.fill();
    g.strokeStyle = '#1668D8'; g.lineWidth = 26; g.lineCap = 'round';
    g.beginPath(); g.arc(184, 232, 66, 0, 7); g.moveTo(234, 282); g.lineTo(284, 334); g.stroke();
    return c;
  }
  function paintQuery() {
    var c = sheet(400, 500), g = c.getContext('2d'), words = payoff.getAttribute('data-query').split(' '), size = 68, longest;
    g.fillStyle = '#fff'; g.beginPath(); g.roundRect(24, 60, 352, 380, 36); g.fill();
    g.fillStyle = '#17171A'; g.textAlign = 'center'; g.textBaseline = 'middle';
    do {
      size -= 2; g.font = '700 ' + size + 'px Jura, sans-serif';
      longest = Math.max.apply(null, words.map(function (w) { return g.measureText(w).width; }));
    } while (longest > 310);
    words.forEach(function (w, i) { g.fillText(w, 200, 254 + (i - (words.length - 1) / 2) * 82); });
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
    for (var i = 0; i <= 10; i++) gr.addColorStop(i / 10, 'rgba(255,255,255,' + Math.pow(1 - i / 10, 2.2).toFixed(3) + ')');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return c;
  }
  /* ---- Walls and floor for a picture, in the space of its camera ---------- */

  function strip(out, a, b, c, d) { out.push.apply(out, [].concat(a, b, c, c, b, d)); return out; }
  function sides(from, to) {
    var out = [];
    [-HALF, HALF].forEach(function (x) { strip(out, [x, -EYE, -from], [x, -EYE, -to], [x, 45, -from], [x, 45, -to]); });
    return out;
  }
  function floor(from, to, half) {
    return strip([], [-half, -EYE, -from], [half, -EYE, -from], [-half, -EYE, -to], [half, -EYE, -to]);
  }
  function ahead(d, half) {
    return strip([], [-half, -EYE, -d], [half, -EYE, -d], [-half, 60, -d], [half, 60, -d]);
  }

  /* ---- WebGL ------------------------------------------------------------- */

  var DUSK = 'vec3(.17,.27,.47)';
  var FOG = 'float z=exp(-max(distance(w,cam)-9.,0.)*.011);';

  // A picture's colour for a point is wherever its camera saw it. Where the
  // floor or a side wall runs out of the frame, the picture is folded back
  // along it (ahead = 0). A wall straight ahead is mirrored; ahead = 2 also
  // fades its top into the sky, and its dark outer houses until you are near (edge).
  var WALL_VS = '#version 300 es\nin vec3 a;uniform mat4 vp;uniform vec3 at;out vec3 q;void main(){q=a;gl_Position=vp*vec4(a+at,1.);}';
  var WALL_FS = '#version 300 es\nprecision highp float;in vec3 q;uniform sampler2D s;uniform float f,cy,ahead,a,edge,soft;out vec4 c;' +
    'void main(){float d=-q.z,m=max(abs(q.x)*f/.499,-q.y*f*1.7778/(.998-cy));if(ahead<.5&&d<m)d=2.*m-d;' +
    'vec2 t=vec2(.5+f*q.x/d,cy-f*1.7778*q.y/d);float k=a*(ahead>1.5?smoothstep(0.,.09,t.y)*mix(smoothstep(.36,.26,abs(t.x-.5)),1.,edge):1.);' +
    'k*=smoothstep(soft-.01,soft*1.8,-q.z);t.x=1.-abs(1.-abs(t.x));c=vec4(texture(s,abs(t)).rgb,1.)*k;}';

  var QUAD_VS = '#version 300 es\nin vec3 a;uniform mat4 vp;uniform vec3 o,u,v;uniform vec4 uvr;out vec2 t;out vec3 w;' +
    'void main(){w=o+u*a.x+v*a.y;t=vec2(mix(uvr.x,uvr.z,a.x),mix(uvr.w,uvr.y,a.y));gl_Position=vp*vec4(w,1.);}';
  // kind 0: a solid surface, with an optional hole for the window. 1: light (added). 2: lettering
  var QUAD_FS = '#version 300 es\nprecision highp float;in vec2 t;in vec3 w;uniform sampler2D s;uniform vec3 cam,tint;uniform vec4 hole;' +
    'uniform float kind;out vec4 c;void main(){vec4 p=texture(s,t);' + FOG +
    'if(kind>1.5){c=p*vec4(tint,1.)*z;return;}if(kind>.5){c=vec4(p.rgb*tint*p.a*z,0.);return;}' +
    'if(t.x>hole.x&&t.x<hole.z&&t.y>hole.y&&t.y<hole.w)discard;c=vec4(mix(' + DUSK + ',p.rgb*tint,z),1.);}';

  var GROUND_FS = '#version 300 es\nprecision highp float;in vec2 t;in vec3 w;uniform sampler2D s;uniform vec3 cam;out vec4 c;' +
    'void main(){' + FOG + 'float k=abs(mod(-w.z/4.6,2.)-1.);vec3 p=texture(s,vec2(w.x/15.+.5,k)).rgb;' +
    'p*=.97+.10*sin(w.z*.71+w.x*.9)*sin(w.z*.23-w.x*.4);c=vec4(mix(' + DUSK + ',p,z),1.);}';

  var SKY_VS = '#version 300 es\nin vec3 a;out vec2 n;void main(){n=a.xy*2.-1.;gl_Position=vec4(n,1.,1.);}';
  var SKY_FS = '#version 300 es\nprecision highp float;in vec2 n;uniform float ky,up;out vec4 c;' +
    'void main(){float e=n.y*ky+up;c=vec4(mix(vec3(.33,.51,.77),vec3(.10,.33,.68),smoothstep(-.05,.75,e)),1.);}';

  // Snow: a box of flakes that travels with the camera and wraps around it
  var SNOW_VS = '#version 300 es\nin vec3 a;uniform mat4 vp;uniform vec3 cam;uniform float time,px;out float k;' +
    'void main(){vec3 b=vec3(18.,11.,18.),v=vec3(.35*sin(time*.4+a.z*9.)+.25*sin(time*(.8+a.y)+a.x*40.),-(.95+.55*a.x)*time,.2*time);' +
    'vec3 p=mod(a*b+v-cam,b)-b*.5;gl_Position=vp*vec4(p+cam,1.);float d=length(p);' +
    'gl_PointSize=clamp(px*(.016+.018*a.y)/max(gl_Position.w,.1),1.2,px*.02);k=smoothstep(.7,2.2,d)*(1.-smoothstep(6.,9.,d));}';
  var SNOW_FS = '#version 300 es\nprecision mediump float;in float k;uniform float a;out vec4 c;' +
    'void main(){float r=length(gl_PointCoord-.5)*2.;c=vec4(.93,.96,1.,1.)*(1.-smoothstep(.25,1.,r))*k*a*.85;}';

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
    function texture(src) {
      var t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (aniso) gl.texParameteri(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      return t;
    }
    function mesh(points) {
      var vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      return { vao: vao, n: points.length / 3 };
    }
    function load(src) {
      var img = new Image();
      img.src = src;
      return img.decode().then(function () { return img; });
    }

    var P = {}, M = {}, T = {}, shops = [], keys, portrait = null, FLAKES = 900;

    function need(name) {
      return load(IMAGES + name + '.webp').then(function (img) { T[name] = texture(img); kick(); });
    }

    function build() {
      P.wall = program(WALL_VS, WALL_FS); P.quad = program(QUAD_VS, QUAD_FS); P.ground = program(QUAD_VS, GROUND_FS);
      P.sky = program(SKY_VS, SKY_FS); P.snow = program(SNOW_VS, SNOW_FS);
      M.near = mesh(sides(0.05, FIRST)); M.sides = mesh(sides(FIRST, OPEN.far));
      M.floor = mesh(floor(0.05, OPEN.far, HALF)); M.far = mesh(ahead(OPEN.far, 60));
      M.yard = mesh(floor(3.4, SQUARE.far, HALF)); M.square = mesh(ahead(SQUARE.far, HALF));
      M.quad = mesh([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0]);
      var seeds = [];
      for (var i = 0; i < FLAKES * 3; i++) seeds.push(Math.random());
      M.snow = mesh(seeds);
      T.glow = texture(paintGlow()); T.garland = texture(paintGarland());

      var font = document.fonts ? document.fonts.load('700 40px Jura', 'AaŻЯї').catch(function () {}) : Promise.resolve();
      return Promise.all([need('snow'), need('ground'), need('shops-1'), font]).then(function () {
        shops = stops.map(function (li, i) {
          var h = HOUSES[i % HOUSES.length], name = li.querySelector('.d').firstChild.textContent.trim().toUpperCase();
          var ratio = (h.sign[2] - h.sign[0]) / (h.sign[3] - h.sign[1]);
          return { house: h, side: sideOf(i), z: houseZ(i), sign: texture(paintSign(name, ratio, h.dark)) };
        });
        T.sign = texture(paintSign(payoff.getAttribute('data-sign'), 278 / 34));
        T.search = texture(paintSearch()); T.query = texture(paintQuery());
        // The rest arrives in walking order, while the opening still covers it
        stops.reduce(function (chain, li, i) {
          return chain.then(function () {
            var n = 'shops-' + HOUSES[i % HOUSES.length].pic;
            return Promise.all([T[n] ? 0 : need(n), load(li.getAttribute('data-img')).then(function (img) {
              shops[i].page = texture(img); shops[i].ratio = img.naturalWidth / img.naturalHeight; kick();
            })]);
          }).catch(function () {});
        }, Promise.resolve()).then(function () { return need('square'); }).catch(function () {});
      });
    }

    /* ---- Drawing ---- */

    function resize() {
      var w = stage.clientWidth, h = stage.clientHeight;
      var d = Math.min(window.devicePixelRatio || 1, w < 820 ? 2 : 1.5);
      // Keep very large monitors to a sane number of pixels
      d = Math.min(d, Math.sqrt(3.2e6 / (w * h)));
      var W = Math.round(w * d), H = Math.round(h * d);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      var p = w / h < 0.8;
      if (p !== portrait) { portrait = p; keys = buildKeys(p); }
    }

    function quad(tex, kind, o, eu, ev, tint, uv, hole) {
      var u = P.quad.u;
      gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1f(u.kind, kind);
      gl.uniform3fv(u.o, o); gl.uniform3fv(u.u, eu); gl.uniform3fv(u.v, ev);
      gl.uniform3fv(u.tint, tint); gl.uniform4fv(u.uvr, uv || [0, 0, 1, 1]); gl.uniform4fv(u.hole, hole || [2, 2, 2, 2]);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    function draw(t, sway, time, snow) {
      var cam = cameraAt(keys, t), aspect = canvas.width / canvas.height, free = smooth(t / 0.4);
      cam.x += sway * 0.25 * free; cam.yaw += sway * 0.02 * free;

      // The lens of the pictures, cropped like object-fit: cover. A phone gets
      // a wider one on the way, or the shop windows would not fit across it.
      var ky = 0.5 / F / RATIO;
      if (aspect > RATIO) ky *= RATIO / aspect;
      if (portrait) ky *= mix(mix(1, 1.3, smooth(t / 0.9)), 1.5, smooth(t - LAST + 1));
      var kx = ky * aspect, up = cam.rise;
      var pos = [cam.x, 0, cam.z], sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), n = 0.08, z = 160;
      var A = (z + n) / (n - z), B = 2 * z * n / (n - z);
      var fd = sy * pos[0] - cy * pos[2], rd = cy * pos[0] + sy * pos[2];
      var vp = new Float32Array([
        cy / kx, -up * sy / ky, -sy * A, sy,
        0, 1 / ky, 0, 0,
        sy / kx, up * cy / ky, cy * A, -cy,
        -rd / kx, up * fd / ky, fd * A + B, -fd]);

      function use(p) {
        gl.useProgram(p.p);
        gl.uniformMatrix4fv(p.u.vp, false, vp); gl.uniform1i(p.u.s, 0); gl.uniform3fv(p.u.cam, pos);
      }
      function wall(m, tex, horizon, at, kind, alpha) {
        if (!tex) return;
        gl.bindTexture(gl.TEXTURE_2D, tex); gl.bindVertexArray(m.vao);
        gl.uniform3f(P.wall.u.at, 0, 0, at); gl.uniform1f(P.wall.u.f, F); gl.uniform1f(P.wall.u.cy, horizon);
        gl.uniform1f(P.wall.u.ahead, kind); gl.uniform1f(P.wall.u.a, alpha);
        gl.drawArrays(gl.TRIANGLES, 0, m.n);
      }

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.activeTexture(gl.TEXTURE0);

      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(P.sky.p); gl.uniform1f(P.sky.u.ky, ky); gl.uniform1f(P.sky.u.up, up);
      gl.bindVertexArray(M.quad.vao); gl.drawArrays(gl.TRIANGLES, 0, 6);

      var opening = 1 - smooth((t - 0.12) / 0.38);     // how much of the opening picture is left
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      if (opening < 1) {
        use(P.wall); gl.uniform1f(P.wall.u.soft, 0);
        gl.uniform1f(P.wall.u.edge, smooth((t - LAST + 1.1) / 0.8));
        wall(M.square, T.square, SQUARE.horizon, END_Z, 2, 1);
        use(P.ground);
        gl.bindTexture(gl.TEXTURE_2D, T.ground); gl.bindVertexArray(M.quad.vao);
        gl.uniform3f(P.ground.u.o, -HALF, -EYE, 0); gl.uniform3f(P.ground.u.u, 2 * HALF, 0, 0); gl.uniform3f(P.ground.u.v, 0, 0, END_Z - 7);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        // The street's snow runs on into the square's
        use(P.wall); gl.uniform1f(P.wall.u.soft, 3.4);
        gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4);
        wall(M.yard, T.square, SQUARE.horizon, END_Z, 0, 1);
        gl.disable(gl.POLYGON_OFFSET_FILL);
        gl.uniform1f(P.wall.u.soft, 0);
        use(P.quad);
        street(t, cam.z);
      }

      // The opening picture: its first houses stay, the rest dissolves into the street
      use(P.wall);
      if (opening > 0) {
        gl.disable(gl.DEPTH_TEST);
        wall(M.far, T.snow, OPEN.horizon, 0, 1, opening);
        wall(M.sides, T.snow, OPEN.horizon, 0, 0, opening);
        wall(M.floor, T.snow, OPEN.horizon, 0, 0, opening);
      }
      if (cam.z > -FIRST - 1) wall(M.near, T.snow, OPEN.horizon, 0, 0, 1);

      if (snow > 0) {
        gl.enable(gl.DEPTH_TEST); gl.depthMask(false);
        use(P.snow); gl.uniform1f(P.snow.u.time, time); gl.uniform1f(P.snow.u.a, snow); gl.uniform1f(P.snow.u.px, canvas.height / ky / 2);
        gl.bindVertexArray(M.snow.vao); gl.drawArrays(gl.POINTS, 0, FLAKES);
        gl.depthMask(true);
      }
    }

    function part(x0, y0, x1, y1) { return [x0 / PX, y0 / PY, x1 / PX, y1 / PY]; }
    function put(tex, kind, p, tint, uv, hole) { quad(tex, kind, p[0], p[1], p[2], tint, uv, hole); }

    // One house. Returns a function that places things on its front, in the picture's own coordinates
    function house(h, side, z, width, camZ, open) {
      var tex = T['shops-' + h.pic];
      if (!tex || z - width > camZ + 1) return null;
      var m = width / (h.x[1] - h.x[0]), x0 = h.x[0], x1 = h.x[1], up = h.upper;
      function at(l, t, r, b, out) {       // left, top, right, bottom, metres into the street
        return [[side * (HALF - (out || 0)), -EYE + (h.base - b) * m, z + side * (l - (x0 + x1) / 2) * m],
          [0, 0, side * (r - l) * m], [0, (b - t) * m, 0]];
      }
      put(tex, 0, at(x0, 0, x1, h.base), [0.9, 0.9, 0.95], part(x0, 0, x1, h.base), open && part(h.win[0], h.win[1], h.win[2], h.win[3]));
      put(tex, 0, at(x0, -up, x1, 0), [0.8, 0.8, 0.88], part(x0, 0, x1, up));
      // Snowy ledges where the floors meet and under the roof, then the roof itself
      [[0, 0.16, 0.2], [-up, 0.34, 0.45]].forEach(function (l) {
        var y = l[0], deep = l[1] / m, under = at(x0, y, x1, y + deep * 0.4);
        put(T['shops-1'], 0, at(x0, y - deep * 0.6, x1, y + deep * 0.4, l[2]), [0.95, 0.95, 1], part(95, 201, 480, 222));
        quad(tex, 0, under[0], under[1], [-side * l[2], 0, 0], [0.3, 0.3, 0.36], part(x0, up - 6, x1, up - 2));
      });
      var top = at(x0, -up, x1, -up - 0.2 / m, 0.45);
      quad(T.ground, 0, top[0], top[1], [side * 3.4, 3.6, 0], [0.92, 0.97, 1.12], [0.03, 0, 0.2, 1]);
      return at;
    }

    function street(t, camZ) {
      gl.bindVertexArray(M.quad.vao);
      // Half-width houses close the gaps left by the stagger
      house(NARROW, 1, -(FIRST + UNIT / 4), UNIT / 2, camZ);
      house(NARROW, -1, END_Z + UNIT / 4, UNIT / 2, camZ);
      // Both sides carry on past the last client, to the far side of the square
      for (var n = 0; n < 2; n++) {
        house(HOUSES[n * 3], -1, END_Z - (n + 0.5) * UNIT, UNIT, camZ);
        house(HOUSES[n * 3 + 1], 1, END_Z - (n + 0.5) * UNIT, UNIT, camZ);
      }
      if (stops.length % 2) house(HOUSES[0], 1, houseZ(stops.length), UNIT, camZ);

      shops.forEach(function (s, i) {
        var h = s.house, at = house(h, s.side, s.z, UNIT, camZ, true);
        if (!at) return;
        var w = h.win, W = w[2] - w[0], H = w[3] - w[1];
        // A window brightens as you reach it, and stays lit behind you
        var on = mix(0.8, 1, smooth((t - i - 1 + 0.95) / 0.6));
        // The shop's own back wall, a step behind the glass, a shade darker than the page in front of it
        put(T['shops-' + h.pic], 0, at(w[0] - W * 0.25, w[1] - H * 0.3, w[2] + W * 0.25, w[3] + H * 0.12, -0.2),
          [on * 0.84, on * 0.84, on * 0.84], part(w[0] + W * 0.12, w[1] + H * 0.4, w[2] - W * 0.12, w[3] - H * 0.2));
        // Two spotlights in the ceiling, washing down that wall
        for (var b = 0; b < 2; b++) {
          var bx = w[0] + W * (0.27 + 0.46 * b);
          put(T.glow, 1, at(bx - W * 0.27, w[1], bx + W * 0.27, w[1] + H * 0.8, -0.19), [on * 0.3, on * 0.295, on * 0.28], [0, 0.5, 1, 1]);
        }
        if (s.page) {
          // The page stands in the window, as wide as fits. Every one of these reads from the top
          var pw = W * 0.92, ph = Math.min(H * 0.95, pw / 1.9), ar = pw / ph, x = w[0] + (W - pw) / 2, y = w[3] - H * 0.02 - (H - ph) * 0.3;
          var uv = s.ratio > ar ? [0.5 - ar / s.ratio / 2, 0, 0.5 + ar / s.ratio / 2, 1] : [0, 0, 1, s.ratio / ar];
          put(s.page, 0, at(x, y - ph, x + pw, y, -0.07), [on, on, on], uv);
        }
        put(s.sign, 2, at(h.sign[0], h.sign[1], h.sign[2], h.sign[3], 0.03), [1, 1, 1]);
      });

      // Light: windows on the snow in front of them, and strings of bulbs overhead
      gl.depthMask(false);
      shops.forEach(function (s) {
        if (s.z - UNIT > camZ + 1 || !T['shops-' + s.house.pic]) return;
        var z = s.z + windowAt(s.house, s.side), sd = s.side;
        quad(T.glow, 1, [sd * (HALF + 2.4), -EYE + 0.02, z + 3.4], [-sd * 7.4, 0, 0], [0, 0, -6.8], [0.32, 0.31, 0.29]);
        quad(T.glow, 1, [sd * (HALF - 0.05), -EYE - 0.6, z - sd * 3.6], [0, 0, sd * 7.2], [0, 4.6, 0], [0.13, 0.125, 0.115]);
      });
      for (var g = 0, z = END_Z + 2; z < -FIRST; z += UNIT * 0.8, g++) {
        quad(T.garland, 2, [-HALF, 4.6 + (g % 2) * 0.5, z], [2 * HALF, 0, 0], [0, 2.0, 0], [1, 1, 1]);
      }
      var mine = smooth((t - LAST + 1) / 0.7);
      if (T.square && mine > 0) {
        var px = SQUARE.far / F / PX, zz = END_Z - SQUARE.far + 0.03;
        [[T.sign, 361, 235, 639, 269], [T.search, 357, 283, 460, 412], [T.query, 545, 283, 648, 412]].forEach(function (q) {
          quad(q[0], 2, [(q[1] - 500) * px, (SQUARE.horizon * PY - q[4]) * px, zz],
            [(q[3] - q[1]) * px, 0, 0], [0, (q[4] - q[2]) * px, 0], [mine, mine, mine]);
        });
        quad(T.glow, 1, [-4.6, -EYE + 0.02, zz + 4.2], [9.2, 0, 0], [0, 0, -7], [0.29 * mine, 0.28 * mine, 0.26 * mine]);
      }
      gl.depthMask(true);
    }

    /* ---- Scroll drives everything ---- */

    // Snow falls for a while after the last thing the visitor did, then thins out
    var CALM = 15, FADE = 3;
    var now = -1, swayNow = 0, swayTo = 0, raf = 0, last = 0, ready = false, alive = true;
    var time = 0, flakes = 0, active = 0, drawn = 0;

    function kick() {
      active = performance.now();
      if (ready && alive && !raf) { last = 0; raf = requestAnimationFrame(tick); }
    }
    function tick(ms) {
      raf = 0;
      var want = timeAt(), box = root.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight) { now = want; return; }
      var dt = last ? Math.min(ms - last, 60) : 16; last = ms;
      now += (want - now) * (1 - Math.exp(-dt / 95));
      swayNow += (swayTo - swayNow) * (1 - Math.exp(-dt / 260));
      if (Math.abs(want - now) < 0.0006) now = want;
      if (Math.abs(swayTo - swayNow) < 0.002) swayNow = swayTo;
      var idle = (performance.now() - active) / 1000, moving = now !== want || swayNow !== swayTo;
      time += dt / 1000;
      flakes = Math.min(1, flakes + dt / 1500, clamp((CALM + FADE - idle) / FADE, 0, 1));
      // Falling snow alone does not need every frame
      if (moving || ms - drawn > 30 || !flakes) { draw(now, swayNow, time, flakes); drawn = ms; }
      if (moving || flakes > 0) raf = requestAnimationFrame(tick);
    }

    canvas.addEventListener('webglcontextlost', function () { alive = false; root.classList.remove('is-live'); });

    return build().then(function () {
      resize(); ready = true; now = timeAt(); draw(now, 0, 0, 0);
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
     Kept outside start() so the captions work even before the pictures do.   */

  // The first leg lasts until the headline has scrolled away, however tall it
  // is on this screen. The last stretch holds still in front of the last shop.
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
  function plain() { root.classList.add('is-plain'); }   // no walk: the still and a list
  WAKE.forEach(function (e) { window.addEventListener(e, wake, { passive: true }); });
  if (scrollY > 0) wake();
})();
