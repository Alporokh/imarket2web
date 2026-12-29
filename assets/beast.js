/* =========================================================================
   imarket2web - a sunny portal opens and the city's animal comes out
   =========================================================================
   The page holds one picture, the empty street (.beast-city). This file adds
   the rest from files named after it and draws them in one WebGL canvas:
     paris-portal.webp   the same street with the portal and the jungle
     paris-leaves.webp   a small map. Red: how much a place trembles.
                         Green: leaves the animal has to climb over.
     jaguar.webp         the animal alone, where it ends up standing
   The portal bursts open, the jungle spills out of it, the animal climbs
   over the leaves and stops on the stones. After that the leaves, the
   sunlight and its breath keep moving. The loose leaves are plain images
   that fall with CSS.

   data-foot (data-foot-m for phones) is where the front paw stands, as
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
    'varying vec2 v;uniform sampler2D city,portal,beast,leaves;uniform float t,open,go,gust,ratio;uniform vec2 foot;',
    'float hash(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*437.58);}',
    'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}',
    'vec4 animal(vec2 u){vec4 c=texture2D(beast,u);vec2 e=step(vec2(0.),u)*step(u,vec2(1.));return c*e.x*e.y;}',
    'void main(){',
    '  vec2 q=v*vec2(ratio,1.);',
    '  vec2 heart=vec2(foot.x-.004,.33);',
    '  vec2 out_=(v-heart)*vec2(ratio,1.);',
    // The jungle comes out of the portal's heart and settles
    '  float grown=mix(.42,1.,open);',
    '  vec2 j=heart+(v-heart)/grown;',
    // Leaves: a slow sway, a quicker tremble, and a push while things come out
    '  float k=texture2D(leaves,j).r;',
    '  float air=smoothstep(foot.y+.03,foot.y-.06,j.y);',
    '  float slow=sin(t*.9+q.x*5.+q.y*3.)+.6*sin(t*1.45-q.x*9.+q.y*7.);',
    '  float fast=sin(t*5.1+q.x*46.+q.y*31.)*.5+sin(t*7.3-q.x*71.+q.y*58.)*.35;',
    '  float push=gust*exp(-4.*dot(out_,out_));',
    '  vec2 sway=vec2(slow*.0022+fast*(.0009+push*.003)+push*slow*.005,slow*.0008+fast*(.0006+push*.002))*k*air;',
    // Below the leaves the same light ripples in the wet stones
    '  sway.x+=sin(j.y*150.-t*1.7)*.0011*k*(1.-air);',
    '  vec3 c=texture2D(city,v).rgb;',
    '  vec3 p=texture2D(portal,j+sway).rgb;',
    '  float front=texture2D(leaves,j+sway).g;',
    // Sunlight: slow rays from the top of the portal, and a slight flicker
    '  float gold=clamp((min(p.r,p.g)-p.b)*2.6,0.,1.);',
    '  vec2 sun=(v-vec2(foot.x-.045,.05))*vec2(ratio,1.);',
    '  float rays=noise(vec2(atan(sun.x,sun.y+.02)*7.+t*.12,t*.16))*exp(-1.6*length(sun));',
    '  p*=1.+gold*(.05*sin(t*1.1)+.3*(rays-.2));',
    // The opening: a rough edge that runs outwards, burning gold
    '  float edge=length(out_*vec2(1.,.86))+(noise(q*9.+t*.4)-.5)*.16+(noise(q*31.)-.5)*.05;',
    '  float reach=open*open*1.75+open*.12-.04;',
    '  float in_=smoothstep(reach,reach-.05,edge);',
    // While the jungle is still small, its picture ends inside the frame: let it fade there
    '  vec2 rim=smoothstep(vec2(0.),vec2(.12),j)*smoothstep(vec2(0.),vec2(.12),1.-j);',
    '  in_*=mix(rim.x*rim.y,1.,smoothstep(.86,1.,open));',
    '  float burn=exp(-pow((edge-reach)/.045,2.))*smoothstep(0.,.06,open)*(1.-smoothstep(.7,1.,open));',
    '  float halo=exp(-3.2*length(out_))*(1.-smoothstep(.55,1.,open))*smoothstep(0.,.25,open);',
    '  c*=1.+halo*1.6*vec3(1.,.78,.4);c+=halo*.16*vec3(1.,.72,.3);',
    '  c=mix(c,p,in_);',
    '  c+=burn*vec3(1.,.74,.32)*.95+halo*in_*.35*vec3(1.,.85,.55);',
    // The animal: a dark shape against the sun, over the leaves, on to the stones
    '  float size=mix(.5,1.,go);',
    '  vec2 at=foot+vec2(.006,-.2)*(1.-go)*vec2(1.,1.);',
    '  float stride=sin(go*21.99)*(1.-smoothstep(.86,1.,go))*smoothstep(0.,.1,go);',
    '  float up=clamp((at.y-v.y)/(.55*size),0.,1.);',
    '  vec2 a=v-at;',
    '  a.x-=stride*.008*up*size;',
    '  a.y-=abs(stride)*.007*up*size;',
    '  float breath=sin(t*1.5)*smoothstep(.95,1.,go);',
    '  a.x/=1.+breath*.004*up;a.y/=1.+breath*.003;',
    '  vec4 b=animal(foot+a/size);',
    '  float lit=smoothstep(.1,.85,go);',
    '  float line=mix(.5,.95,smoothstep(.22,.8,go))+(noise(q*24.)-.5)*.07;',
    '  float cover=front*smoothstep(line-.03,line+.03,v.y);',
    '  float seen=smoothstep(0.,.12,go);',
    '  vec2 r=vec2(v.x+sin(v.y*170.+t*1.6)*.0016,2.*at.y-v.y)-at;',
    '  vec4 m=animal(foot+r/size)*step(at.y,v.y);',
    '  float wet=.6*smoothstep(.72,1.,go)*(1.-smoothstep(0.,.2,v.y-at.y));',
    '  c=mix(c,m.rgb*.8,m.a*wet);',
    '  float shade=exp(-pow((v.x-at.x-.012)*ratio/.075,2.)-pow((v.y-at.y)/.014,2.));',
    '  c*=1.-.6*shade*smoothstep(.6,.95,go);',
    '  c=mix(c,b.rgb*mix(vec3(.3,.22,.14),vec3(1.),lit),b.a*seen*(1.-cover));',
    '  gl_FragColor=vec4(c,1.);',
    '}'].join('\n');

  var gl, at = {}, visible = false, ready = false, raf = 0, last = 0, clock = 0;
  var OPEN = [0.5, 2.1], WALK = [1.9, 4.6];                             // when each part starts, and how long it takes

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
  function setUp(city, portal, leaves, beast, foot) {
    gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
    if (!gl) return false;
    var program = gl.createProgram();
    [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]].forEach(function (s) {
      var shader = gl.createShader(s[0]); gl.shaderSource(shader, s[1]); gl.compileShader(shader); gl.attachShader(program, shader);
    });
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    ['city', 'portal', 'leaves', 'beast', 't', 'open', 'go', 'gust', 'ratio', 'foot'].forEach(function (n) { at[n] = gl.getUniformLocation(program, n); });
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var p = gl.getAttribLocation(program, 'p'); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    // Same shape as the picture, so object-fit crops both the same way
    var width = Math.min(city.naturalWidth, Math.max(900, Math.round(scene.clientWidth * Math.min(window.devicePixelRatio || 1, 1.5))));
    canvas.width = width; canvas.height = Math.round(width * city.naturalHeight / city.naturalWidth);
    gl.viewport(0, 0, canvas.width, canvas.height);
    texture(0, 'city', city); texture(1, 'portal', portal); texture(2, 'leaves', leaves); texture(3, 'beast', beast, true);
    gl.uniform1f(at.ratio, canvas.width / canvas.height);
    gl.uniform2f(at.foot, foot[0], foot[1]);
    return true;
  }
  function part(p) { return Math.max(0, Math.min(1, (clock - p[0]) / p[1])); }
  function draw() {
    var o = part(OPEN), x = part(WALK);
    gl.uniform1f(at.t, clock % 1256.637);
    gl.uniform1f(at.open, 1 - Math.pow(1 - o, 2.6));                       // a burst that settles
    gl.uniform1f(at.go, x < 1 ? 1 - Math.pow(1 - x, 1.7) * (1 + 0.7 * x) : 1); // an even walk that slows to a stop
    gl.uniform1f(at.gust, Math.min(1, o * 3) * (1 - part([WALK[0] + WALK[1] * 0.7, 2.6])));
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
    hero.classList.toggle('is-resting', !run);
    if (run && !raf) { last = 0; raf = requestAnimationFrame(frame); }
    if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  function start() {
    var src = scene.querySelector('.beast-city').currentSrc, m = src.match(/^(.*\/)([^\/]+?)(-m)?\.webp/);
    var size = (m[3] || '') + '.webp', base = m[1] + m[2];
    var foot = scene.getAttribute(m[3] ? 'data-foot-m' : 'data-foot').split(' ').map(Number);
    Promise.all([load(src), load(base + '-portal' + size), load(base + '-leaves' + size), load(m[1] + scene.getAttribute('data-animal') + size)]).then(function (p) {
      if (!setUp(p[0], p[1], p[2], p[3], foot)) { still(); return; }
      canvas.addEventListener('webglcontextlost', function () { ready = false; update(); still(); });
      ready = true; draw(); hero.classList.add('is-live');
      new IntersectionObserver(function (e) { visible = e[e.length - 1].isIntersecting; if (visible) hero.classList.add('is-in'); update(); }, { threshold: 0.2 }).observe(scene);
      document.addEventListener('visibilitychange', update);
    }).catch(still);
  }

  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start);
})();
