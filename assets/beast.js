/* =========================================================================
   imarket2web - the city's animal steps out of the jungle
   =========================================================================
   Three pictures of the same size, drawn together in one WebGL canvas:
     .beast-city     the street with the jungle, no animal
     .beast-animal   the animal alone, where it ends up standing
     data-leaves     a small map. Red: how much a place trembles.
                     Green: the leaves in front of the animal.
   The animal starts small and dark behind the front leaves, comes forward,
   and stops on the stones. After that only the leaves and its breath move.

   data-foot (and data-foot-m for phones) is where its front paw stands, as
   fractions of the picture. Starts after the page has loaded, about 30
   frames a second, and rests off screen and in a hidden tab.
   ========================================================================= */

(function () {
  'use strict';

  var hero = document.querySelector('[data-beast]');
  if (!hero) return;
  var scene = hero.querySelector('.beast-scene'), canvas = scene.querySelector('canvas');
  function still() { hero.classList.remove('is-live'); hero.classList.add('is-still'); }
  if (!window.matchMedia('(prefers-reduced-motion: no-preference)').matches || !('IntersectionObserver' in window)) { still(); return; }

  var VERTEX = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
  var FRAGMENT = [
    'precision mediump float;',
    'varying vec2 v;uniform sampler2D city,beast,leaves;uniform float t,go,gust,ratio;uniform vec2 foot;',
    'vec4 animal(vec2 u){vec4 c=texture2D(beast,u);vec2 e=step(vec2(0.),u)*step(u,vec2(1.));return c*e.x*e.y;}',
    'void main(){',
    // Leaves: a slow sway, a quicker tremble, and a push from the animal passing
    '  float k=texture2D(leaves,v).r*smoothstep(foot.y+.05,foot.y-.06,v.y);',
    '  vec2 q=v*vec2(ratio,1.);',
    '  float slow=sin(t*.9+q.x*5.+q.y*3.)+.6*sin(t*1.45-q.x*9.+q.y*7.);',
    '  float fast=sin(t*5.1+q.x*46.+q.y*31.)*.5+sin(t*7.3-q.x*71.+q.y*58.)*.35;',
    '  float near=exp(-9.*dot((v-foot+vec2(0.,.28))*vec2(ratio,.8),(v-foot+vec2(0.,.28))*vec2(ratio,.8)));',
    '  float push=gust*near;',
    '  vec2 sway=vec2(slow*.0022+fast*(.0008+push*.0028)+push*slow*.004,slow*.0008+fast*(.0006+push*.0018))*k;',
    '  vec3 c=texture2D(city,v+sway).rgb;',
    '  float front=texture2D(leaves,v+sway).g;',
    // The animal: from the dark between the leaves on to the stones
    '  float size=mix(.66,1.,go);',
    '  vec2 at=foot+vec2(.022,-.105)*(1.-go);',
    '  float stride=sin(go*18.85)*(1.-smoothstep(.86,1.,go))*smoothstep(0.,.1,go);',
    '  float up=clamp((at.y-v.y)/.55,0.,1.);',
    '  vec2 a=v-at;',
    '  a.x-=stride*.0075*up;',
    '  a.y-=abs(stride)*.006*up;',
    '  float breath=sin(t*1.5)*smoothstep(.95,1.,go);',
    '  a.x/=1.+breath*.004*up;a.y/=1.+breath*.003;',
    '  vec4 b=animal(foot+a/size);',
    '  float lit=smoothstep(.05,.8,go);',
    '  float cover=front*(1.-smoothstep(.5,.92,go));',
    '  float seen=smoothstep(0.,.14,go);',
    // Its reflection in the wet stones
    '  vec2 r=vec2(v.x+sin(v.y*170.+t*1.6)*.0016,2.*at.y-v.y)-at;',
    '  vec4 m=animal(foot+r/size)*step(at.y,v.y);',
    '  float wet=.42*smoothstep(.62,1.,go)*(1.-smoothstep(0.,.2,v.y-at.y));',
    '  c=mix(c,m.rgb*.75,m.a*wet);',
    '  float shade=exp(-pow((v.x-at.x-.012)*ratio/.075,2.)-pow((v.y-at.y)/.014,2.));',
    '  c*=1.-.6*shade*lit;',
    '  c=mix(c,b.rgb*mix(.1,1.,lit),b.a*seen*(1.-cover));',
    '  gl_FragColor=vec4(c,1.);',
    '}'].join('\n');

  var gl, at = {}, visible = false, ready = false, raf = 0, last = 0, clock = 0;
  var WAIT = 0.9, WALK = 4.6;

  function load(src) {
    return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = src; });
  }
  function texture(unit, name, picture, alpha) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(function (s) { gl.texParameteri(gl.TEXTURE_2D, s[0], s[1]); });
    gl.texImage2D(gl.TEXTURE_2D, 0, alpha ? gl.RGBA : gl.RGB, alpha ? gl.RGBA : gl.RGB, gl.UNSIGNED_BYTE, picture);
    gl.uniform1i(at[name], unit);
  }
  function setUp(city, beast, leaves, foot) {
    gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
    if (!gl) return false;
    var program = gl.createProgram();
    [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]].forEach(function (s) {
      var shader = gl.createShader(s[0]); gl.shaderSource(shader, s[1]); gl.compileShader(shader); gl.attachShader(program, shader);
    });
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    ['city', 'beast', 'leaves', 't', 'go', 'gust', 'ratio', 'foot'].forEach(function (n) { at[n] = gl.getUniformLocation(program, n); });
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var p = gl.getAttribLocation(program, 'p'); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    // Same shape as the picture, so object-fit crops both the same way
    var width = Math.min(city.naturalWidth, Math.max(900, Math.round(scene.clientWidth * Math.min(window.devicePixelRatio || 1, 1.5))));
    canvas.width = width; canvas.height = Math.round(width * city.naturalHeight / city.naturalWidth);
    gl.viewport(0, 0, canvas.width, canvas.height);
    texture(0, 'city', city); texture(1, 'beast', beast, true); texture(2, 'leaves', leaves);
    gl.uniform1f(at.ratio, canvas.width / canvas.height);
    gl.uniform2f(at.foot, foot[0], foot[1]);
    return true;
  }
  function draw() {
    var x = Math.max(0, Math.min(1, (clock - WAIT) / WALK));
    var go = x < 1 ? 1 - Math.pow(1 - x, 1.7) * (1 + 0.7 * x) : 1;         // an even walk that slows to a stop
    var g = Math.max(0, Math.min(1, clock / WAIT)) * (1 - Math.max(0, Math.min(1, (clock - WAIT - WALK * 0.7) / 2.4)));
    gl.uniform1f(at.t, clock % 1256.637); gl.uniform1f(at.go, go); gl.uniform1f(at.gust, g);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function frame(ms) {
    raf = requestAnimationFrame(frame);
    if (ms - last < 30) return;
    clock += last ? Math.min(ms - last, 100) / 1000 : 0; last = ms;
    draw();
  }
  function update() {
    var run = ready && visible && !document.hidden;
    if (run && !raf) { last = 0; raf = requestAnimationFrame(frame); }
    if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  function start() {
    var city = scene.querySelector('.beast-city'), beast = scene.querySelector('.beast-animal');
    var phone = city.currentSrc.indexOf('-m.webp') > 0;
    var foot = scene.getAttribute(phone ? 'data-foot-m' : 'data-foot').split(' ').map(Number);
    Promise.all([load(city.currentSrc), load(beast.currentSrc), load(city.currentSrc.replace('.webp', '-leaves.webp'))]).then(function (p) {
      if (!setUp(p[0], p[1], p[2], foot)) { still(); return; }
      canvas.addEventListener('webglcontextlost', function () { ready = false; update(); still(); });
      ready = true; draw(); hero.classList.add('is-live');
      new IntersectionObserver(function (e) { visible = e[e.length - 1].isIntersecting; update(); }, { threshold: 0.2 }).observe(scene);
      document.addEventListener('visibilitychange', update);
    }).catch(still);
  }

  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start);
})();
