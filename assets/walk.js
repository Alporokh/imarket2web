/* =========================================================================
   imarket2web - the flight (home page hero)
   =========================================================================

   Scrolling flies the visitor from orbit over Europe into a space station.
   Every screen on its walls is a real client's real website, and the last
   one, in front of the big window over Poland, carries the visitor's name.
   The idea follows the "walk-in" pattern from
   github.com/Motionsites-AI/walk-in-skill (MIT): scroll sets one time value,
   and the camera, the lights and the captions all read it, so scrolling up
   plays everything backwards for free.

   How four pictures become a place: each picture is projected back out of the
   point it was "taken" from, onto simple walls (a tube with a doorway, a ring,
   a room). Standing at that point you see the picture itself; moving away
   from it you get true perspective. The corridor is one picture, repeated
   once per client. The screens are the pages' own screenshots, untouched.

   Cost, which matters because this page has to rank:
     - Nothing here runs or downloads until the visitor scrolls, taps, types
       or moves the pointer. Before that they see a still of the first frame.
     - Frames are drawn only while something changes. Standing still is free.
     - No library.

   The still stays, and the captions become a plain list of clients, when the
   visitor asks for reduced motion, has no WebGL2, has scripts off, or holds a
   phone sideways (under 520px there is no room for the captions).

   Content comes from the HTML: each <li data-img> in .walk-stops is one
   screen, in order, left and right in turn. To add a client, add an <li>.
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

  /* ---- The station, in metres ------------------------------------------- */

  var F = 2 / 3;              // every picture: focal length / picture width
  var RATIO = 16 / 9;
  var HALF = 2.13;            // half the corridor's width
  var DOOR = 9.33;            // corridor picture: distance to its doorway
  var NEAR = 2.84;            // ... and to where its walls leave the frame
  var UNIT = DOOR - NEAR;     // length of one module
  var SCREEN = { w: 3.1, h: 1.6, y: 0.24, at: 2.44 };   // at: metres into the module
  var MODULES = stops.length + 1;                       // the first one is the way in
  var END_Z = -MODULES * UNIT;
  var ROOM = 8.46;            // window picture: distance to the window
  var PORT = 7.9;             // docking port picture: distance to the ring
  var PORT_Z = 9;             // where that picture was taken from
  var ENTER = 0.7;            // time value at which the approach hands over
  var LAST = stops.length + 1;

  function sideOf(i) { return i % 2 ? 1 : -1; }
  function screenZ(i) { return -(i + 1) * UNIT - SCREEN.at; }

  /* ---- Small maths ------------------------------------------------------ */

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mix(a, b, k) { return a + (b - a) * k; }
  function smooth(k) { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }
  function norm(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function cross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

  /* ---- Camera: one key per time value ----------------------------------- */

  function lookKey(x, y, z, tx, ty, tz) {
    var dx = tx - x, dz = z - tz;
    return { x: x, y: y, z: z, yaw: Math.atan2(dx, dz), pitch: Math.atan2(ty - y, Math.hypot(dx, dz)) };
  }
  function buildKeys(portrait) {
    var keys = [{ x: 0, y: 0, z: PORT_Z, yaw: 0, pitch: 0 }];
    for (var i = 0; i < stops.length; i++) {
      var s = sideOf(i), z = screenZ(i);
      keys.push(portrait
        ? lookKey(-s * 1.35, 0.1, z + 2.7, s * HALF, -0.6, z + 0.02)
        : lookKey(-s * 1.0, 0.05, z + 2.75, s * HALF, -0.18, z - (s < 0 ? -0.35 : 0.5)));
    }
    keys.push({ x: 0, y: 0, z: END_Z - (portrait ? 1.6 : 0.4), yaw: 0, pitch: portrait ? -0.09 : -0.05 });
    return keys;
  }
  function cameraAt(keys, t) {
    var i, k;
    if (t < 1) { i = 0; k = clamp((t - ENTER) / (1 - ENTER), 0, 1); k = mix(k, smooth(k), 0.6); }
    else {
      i = Math.min(Math.floor(t), keys.length - 2);
      // Mostly eased, a little linear: the flight slows at a screen, never stalls.
      k = t - i; k = mix(k, smooth(k), 0.8);
    }
    var a = keys[i], b = keys[i + 1];
    // Look ahead down the corridor in between two screens
    var turn = i ? 1 - 0.75 * Math.sin(Math.PI * k) : 1;
    var yaw = i ? mix(a.yaw, b.yaw, k) * turn : b.yaw * smooth((k - 0.45) / 0.55);
    return { x: mix(a.x, b.x, i ? k : smooth((k - 0.6) / 0.4)), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k), yaw: yaw, pitch: mix(a.pitch, b.pitch, k) };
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
  // The visitor's own screen: their name over a search box
  function paintYours() {
    var c = sheet(1200, 440), g = c.getContext('2d');
    g.fillStyle = 'rgba(8,16,34,.62)'; g.strokeStyle = 'rgba(120,190,255,.9)'; g.lineWidth = 4;
    g.beginPath(); g.roundRect(4, 4, 1192, 432, 30); g.fill(); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    fitText(g, payoff.getAttribute('data-sign'), 1060, 124, 700);
    g.shadowColor = 'rgba(80,170,255,.95)'; g.shadowBlur = 34;
    g.fillStyle = '#fff'; g.fillText(payoff.getAttribute('data-sign'), 600, 146);
    g.shadowBlur = 0; g.beginPath(); g.roundRect(170, 262, 860, 112, 56); g.fill();
    g.strokeStyle = '#1668D8'; g.lineWidth = 9; g.beginPath(); g.arc(240, 314, 19, 0, 7); g.moveTo(254, 328); g.lineTo(270, 344); g.stroke();
    g.fillStyle = '#17171A'; g.textAlign = 'left';
    var q = payoff.getAttribute('data-query'); fitText(g, q, 690, 50, 600); g.fillText(q, 304, 322);
    return c;
  }
  function paintGlow() {
    var c = sheet(128, 128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (var i = 0; i <= 10; i++) gr.addColorStop(i / 10, 'rgba(255,255,255,' + Math.pow(1 - i / 10, 2.2).toFixed(3) + ')');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return c;
  }
  // The light a page throws on the room is the average colour of that page
  function averageOf(img) {
    var c = sheet(1, 1), g = c.getContext('2d');
    g.drawImage(img, 0, 0, 1, 1);
    var d = g.getImageData(0, 0, 1, 1).data;
    return [d[0] / 255, d[1] / 255, d[2] / 255];
  }

  /* ---- Walls: lists of triangles, in the space of the picture's camera ---- */

  function strip(out, a, b, c, d) { out.push.apply(out, [].concat(a, b, c, c, b, d)); }
  function tube(out, ring, from, to) {
    ring.forEach(function (p, i) {
      var q = ring[(i + 1) % ring.length];
      strip(out, [p[0], p[1], -from], [q[0], q[1], -from], [p[0], p[1], -to], [q[0], q[1], -to]);
    });
  }
  function octagon(l, r, b, t, cut) {
    return [[l + cut, b], [r - cut, b], [r, b + cut], [r, t - cut], [r - cut, t], [l + cut, t], [l, t - cut], [l, b + cut]];
  }
  function corridorWalls() {
    // Measured off the picture: the doorway's outer edge, then its opening
    var out = [], m = HALF / 213;
    var wall = [[-185, -240], [185, -240], [213, -205], [213, 172], [180, 240], [-180, 240], [-213, 172], [-213, -205]];
    var hole = [[-122, -193], [122, -193], [173, -142], [173, 142], [122, 194], [-122, 194], [-173, 142], [-173, -142]];
    wall = wall.map(function (p) { return [p[0] * m, p[1] * m]; });
    hole = hole.map(function (p) { return [p[0] * m, p[1] * m]; });
    tube(out, wall, NEAR, DOOR);
    wall.forEach(function (p, i) {
      var j = (i + 1) % 8;
      strip(out, [p[0], p[1], -DOOR], [wall[j][0], wall[j][1], -DOOR], [hole[i][0], hole[i][1], -DOOR], [hole[j][0], hole[j][1], -DOOR]);
    });
    return out;
  }
  function roomWalls() {
    var out = [], b = -2.5, t = 3.25;
    tube(out, [[-3, b], [3, b], [3, t], [-3, t]], 0.05, ROOM);
    strip(out, [-3, b, -ROOM], [3, b, -ROOM], [-3, t, -ROOM], [3, t, -ROOM]);
    return out;
  }
  function portWalls() {
    // [radius in the picture (part of its width), distance]: a stepped ring with
    // a hole in the middle, then the rest of the station and the sky behind it
    var steps = [[0.152, PORT + 1.05], [0.196, PORT + 0.6], [0.236, PORT + 0.1], [0.3, PORT], [0.41, PORT + 0.2], [0.44, PORT + 1.6], [0.6, PORT + 3.2]];
    var out = [], N = 64;
    for (var s = 0; s + 1 < steps.length; s++) for (var i = 0; i < N; i++) {
      var p = [];
      [s, s + 1].forEach(function (q) {
        [i, i + 1].forEach(function (n) {
          var a = n / N * Math.PI * 2, d = steps[q][1], r = steps[q][0] / F * d;
          p.push([Math.cos(a) * r, Math.sin(a) * r, -d]);
        });
      });
      strip(out, p[0], p[1], p[2], p[3]);
    }
    return out;
  }

  /* ---- WebGL ------------------------------------------------------------- */

  // Walls: the picture's colour for a point is wherever its camera saw it.
  // Where a wall runs out of the frame, the picture is folded back along it.
  var WALL_VS = '#version 300 es\nin vec3 a;uniform mat4 vp;uniform vec3 at;out vec3 q,w;void main(){q=a;w=a+at;gl_Position=vp*vec4(w,1.);}';
  var WALL_FS = '#version 300 es\nprecision highp float;in vec3 q,w;uniform sampler2D s;uniform vec3 cam,tint;uniform float f,dim,a;out vec4 c;' +
    'void main(){float d=-q.z,m=max(abs(q.x)*f/.499,abs(q.y)*f*1.7778/.497);if(d<m)d=2.*m-d;' +
    'vec2 t=vec2(.5+f*q.x/d,.5-f*1.7778*q.y/d);vec3 p=texture(s,t).rgb*tint;' +
    'float z=exp(-distance(w,cam)*dim);c=vec4(mix(vec3(.012,.03,.07),p,z),1.)*a;}';

  var QUAD_VS = '#version 300 es\nin vec3 a;uniform mat4 vp;uniform vec3 o,u,v;uniform vec4 uvr;out vec2 t,e;out vec3 w;' +
    'void main(){w=o+u*a.x+v*a.y;e=a.xy;t=vec2(mix(uvr.x,uvr.z,a.x),mix(uvr.w,uvr.y,a.y));gl_Position=vp*vec4(w,1.);}';
  var QUAD_FS = '#version 300 es\nprecision highp float;in vec2 t,e;in vec3 w;uniform sampler2D s;uniform vec3 cam,tint;uniform vec2 size;' +
    'uniform float kind,dim;out vec4 c;void main(){vec4 p=texture(s,t);float z=exp(-distance(w,cam)*dim);' +
    // 1: light (added). 2: a client screen, with round corners and a thin lit edge. 0: as painted
    'if(kind>1.5){vec2 h=size*.5,q=abs(e*size-h)-h+.05;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.05;float n=fwidth(d);' +
    'float in_=1.-smoothstep(-n,0.,d);float line=smoothstep(-.02-n,-.02,d);' +
    'c=vec4(mix(p.rgb*tint,vec3(.35,.68,1.)*(.25+tint*.75),line)*z,1.)*in_;return;}' +
    'if(kind>.5){c=vec4(p.rgb*tint*p.a*z,0.);return;}c=p*vec4(tint,1.)*tint.x;}';

  // A flat picture, placed on the stage like CSS would place it
  var FLAT_VS = '#version 300 es\nin vec3 a;uniform vec4 box;out vec2 t;void main(){t=vec2(a.x,1.-a.y);gl_Position=vec4(mix(box.xy,box.zw,a.xy),0.,1.);}';
  var FLAT_FS = '#version 300 es\nprecision highp float;in vec2 t;uniform sampler2D s;uniform float a,top;out vec4 c;' +
    'void main(){float k=a*mix(1.,smoothstep(0.,.22,t.y),top);c=vec4(texture(s,t).rgb*k,k);}';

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

    var WALL, QUAD, FLAT, M = {}, T = {}, screens = [], keys, portrait = null;

    function build() {
      WALL = program(WALL_VS, WALL_FS); QUAD = program(QUAD_VS, QUAD_FS); FLAT = program(FLAT_VS, FLAT_FS);
      M.corridor = mesh(corridorWalls()); M.room = mesh(roomWalls()); M.port = mesh(portWalls());
      M.quad = mesh([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0]);
      T.glow = texture(paintGlow());
      stops.forEach(function (li, i) {
        screens.push({ side: sideOf(i), z: screenZ(i), tex: T.glow, uv: [0.5, 0.5, 0.5, 0.5], light: [0.5, 0.6, 0.8] });
      });
      var font = document.fonts ? document.fonts.load('700 40px Jura', 'AaŻЯї').catch(function () {}) : Promise.resolve();
      return Promise.all(['orbit', 'port', 'corridor', 'window'].map(function (n) {
        return load(IMAGES + n + '.webp').then(function (img) { T[n] = texture(img); });
      }).concat(font)).then(function () {
        T.yours = texture(paintYours());
        // The screenshots arrive in order, behind the approach
        stops.reduce(function (chain, li, i) {
          return chain.then(function () { return load(li.getAttribute('data-img')); }).then(function (img) {
            // Crop to the screen's shape; every one of these pages reads from the top
            var s = screens[i], ar = SCREEN.w / SCREEN.h, ia = img.naturalWidth / img.naturalHeight;
            s.uv = ia > ar ? [0.5 - ar / ia / 2, 0, 0.5 + ar / ia / 2, 1] : [0, 0, 1, ia / ar];
            s.light = averageOf(img); s.tex = texture(img); kick();
          }).catch(function () {});
        }, Promise.resolve());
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

    function bind(tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); }

    // cx, cy: the point of the picture to keep in the middle. zoom 1 = object-fit: cover
    function flat(tex, cx, cy, zoom, alpha, top) {
      var aspect = canvas.width / canvas.height;
      var h = Math.max(1, aspect / RATIO) * zoom, w = h * RATIO / aspect;     // in half-stages
      var x = clamp((0.5 - cx) * 2 * w, 1 - w, w - 1), y = (cy - 0.5) * 2 * h;
      y = h >= 1 ? clamp(y, 1 - h, h - 1) : h - 1;                            // smaller than the stage: sit on the floor
      gl.useProgram(FLAT.p); gl.disable(gl.DEPTH_TEST);
      bind(tex); gl.uniform1i(FLAT.u.s, 0);
      gl.uniform4f(FLAT.u.box, x - w, y - h, x + w, y + h);
      gl.uniform1f(FLAT.u.a, alpha); gl.uniform1f(FLAT.u.top, top);
      gl.bindVertexArray(M.quad.vao); gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    function approach(t) {
      var k = clamp(t / ENTER, 0, 1), e = Math.pow(k, 1.6);
      var from = portrait ? 0.66 : 1, zoom = from * Math.pow(6.2 / from, e);
      flat(T['orbit'], mix(portrait ? 0.7 : 0.5, 0.713, smooth(k * 2.2)), mix(0.5, 0.508, smooth(k * 2.2)), zoom,
        1 - smooth((k - 0.72) / 0.28), portrait ? 1 - smooth((zoom - 0.9) / 0.4) : 0);
    }

    function draw(t, sway) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0.008, 0.02, 0.047, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (t > ENTER * 0.7) station(t, sway);
      if (t < ENTER) approach(t);
    }

    function station(t, sway) {
      var cam = cameraAt(keys, t), aspect = canvas.width / canvas.height;
      var free = smooth((t - ENTER) / 0.2);
      cam.x += sway * 0.12 * free; cam.yaw += sway * 0.02 * free;

      // The lens of the pictures, cropped like object-fit: cover. A phone needs
      // a wider one inside, or the screens would not fit across it.
      var ky = 0.5 / F / RATIO, wide = portrait ? mix(1, 1.58, smooth((t - ENTER) / 0.3)) : 1;
      if (aspect > RATIO) ky *= RATIO / aspect;
      ky *= wide;
      var kx = ky * aspect;

      var pos = [cam.x, cam.y, cam.z];
      var f = [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), -Math.cos(cam.yaw) * Math.cos(cam.pitch)];
      var r = norm(cross(f, [0, 1, 0])), u = cross(r, f), n = 0.08, z = 120;
      var A = (z + n) / (n - z), B = 2 * z * n / (n - z);
      var vp = new Float32Array([
        r[0] / kx, u[0] / ky, -f[0] * A, f[0],
        r[1] / kx, u[1] / ky, -f[1] * A, f[1],
        r[2] / kx, u[2] / ky, -f[2] * A, f[2],
        -dot(r, pos) / kx, -dot(u, pos) / ky, dot(f, pos) * A + B, -dot(f, pos)]);

      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
      gl.useProgram(WALL.p);
      gl.uniformMatrix4fv(WALL.u.vp, false, vp); gl.uniform1i(WALL.u.s, 0);
      gl.uniform3fv(WALL.u.cam, pos); gl.uniform1f(WALL.u.f, F); gl.uniform1f(WALL.u.a, 1);
      function walls(m, tex, at, tint, dim) {
        bind(tex); gl.bindVertexArray(m.vao);
        gl.uniform3f(WALL.u.at, 0, 0, at); gl.uniform3fv(WALL.u.tint, tint); gl.uniform1f(WALL.u.dim, dim);
        gl.drawArrays(gl.TRIANGLES, 0, m.n);
      }
      if (cam.z > -2) walls(M.port, T.port, PORT_Z, [1, 1, 1], 0);
      var here = -cam.z / UNIT;
      for (var i = Math.max(0, Math.floor(here) - 1); i < MODULES; i++) {
        walls(M.corridor, T.corridor, -i * UNIT + NEAR, i ? [1, 1, 1] : [1.12, 1, 0.9], 0.03);
      }
      walls(M.room, T.window, END_Z, [1.08, 1.08, 1.08], 0.012);

      gl.useProgram(QUAD.p);
      gl.uniformMatrix4fv(QUAD.u.vp, false, vp); gl.uniform1i(QUAD.u.s, 0); gl.uniform3fv(QUAD.u.cam, pos);
      gl.bindVertexArray(M.quad.vao);
      function quad(tex, kind, o, eu, ev, tint, uv, dim) {
        bind(tex); gl.uniform1f(QUAD.u.kind, kind); gl.uniform1f(QUAD.u.dim, dim || 0);
        gl.uniform3fv(QUAD.u.o, o); gl.uniform3fv(QUAD.u.u, eu); gl.uniform3fv(QUAD.u.v, ev);
        gl.uniform3fv(QUAD.u.tint, tint); gl.uniform4fv(QUAD.u.uvr, uv || [0, 0, 1, 1]);
        gl.uniform2f(QUAD.u.size, Math.hypot(eu[0], eu[1], eu[2]), Math.hypot(ev[0], ev[1], ev[2]));
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      for (i = stops.length - 1; i >= 0; i--) {
        var s = screens[i], w = SCREEN.w, h = SCREEN.h, sd = s.side;
        if (s.z > cam.z + 5) continue;
        // Screens come on as you reach them, and stay on behind you
        var on = mix(0.34, 1, smooth((t - i - 1 + 0.95) / 0.6));
        function light(k) { return s.light.map(function (c) { return (c * 0.7 + 0.12) * k * on; }); }
        gl.depthMask(false);
        quad(T.glow, 1, [sd * (HALF - 0.02), SCREEN.y - 1.75, s.z + sd * -2.9], [0, 0, sd * 5.8], [0, 3.5, 0], light(0.5), null, 0.05);
        quad(T.glow, 1, [sd * 2.4, -2.38, s.z + 2.6], [-sd * 4.2, 0, 0], [0, 0, -5.2], light(0.42), null, 0.05);
        quad(T.glow, 1, [-sd * (HALF - 0.02), -1.6, s.z - 3], [0, 0, 6], [0, 3.6, 0], light(0.16), null, 0.05);
        gl.depthMask(true);
        // The screen stands a hand's width off the wall
        quad(s.tex, 2, [sd * (HALF - 0.13), SCREEN.y - h / 2, s.z - sd * w / 2], [0, 0, sd * w], [0, h, 0], [on, on, on], s.uv, 0.025);
      }

      var mine = smooth((t - LAST + 0.6) / 0.5);
      if (mine > 0) {
        var W = portrait ? 1.75 : 2.3, H = W * 440 / 1200, zz = END_Z - (portrait ? 5.6 : 4.6), yy = portrait ? 0.35 : 0.22;
        gl.depthMask(false);
        quad(T.glow, 1, [-W * 0.8, yy - H * 1.1, zz - 0.05], [W * 1.6, 0, 0], [0, H * 2.2, 0], [0.1 * mine, 0.24 * mine, 0.5 * mine]);
        quad(T.yours, 0, [-W / 2, yy - H / 2, zz], [W, 0, 0], [0, H, 0], [mine, mine, mine]);
        gl.depthMask(true);
      }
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
     Kept outside start() so the captions work even before the pictures do.   */

  // The first leg lasts until the headline has scrolled away, however tall it
  // is on this screen. The last stretch holds still in front of the window.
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

  // Tabbing to a caption flies you to its screen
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
  function plain() { root.classList.add('is-plain'); }   // no flight: the still and a list
  WAKE.forEach(function (e) { window.addEventListener(e, wake, { passive: true }); });
  if (scrollY > 0) wake();
})();
