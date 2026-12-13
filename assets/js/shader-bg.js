/* Animated shader backgrounds for project tiles and gallery cards.
   A <canvas class="shader" data-shader="verdant"> inside a tile's .art draws a slowly flowing,
   domain-warped gradient with film grain. The CSS gradient underneath stays as the fallback
   when WebGL isn't available. Pauses off screen; a single still frame under reduced motion. */
(function () {
  "use strict";

  var PALETTES = {
    // Jify: pale mint to deep green, with a warm glow in the top-left
    verdant: {
      deep: [0.13, 0.40, 0.35], mid: [0.47, 0.75, 0.64], pale: [0.86, 0.95, 0.91], warm: [1.0, 0.95, 0.85]
    },
    // Paper: an almost-white card with a slow, faint drift of light and fine grain
    paper: {
      deep: [0.905, 0.91, 0.90], mid: [0.95, 0.952, 0.946], pale: [0.995, 0.995, 0.99], warm: [1.0, 0.985, 0.962], grain: 0.055
    }
  };

  var VERT = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
  var FRAG = [
    "precision mediump float;",
    "uniform vec2 r;uniform float t,gr;uniform vec3 cd,cm,cp,cw;",
    "float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}",
    "float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);",
    " return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}",
    "float fbm(vec2 p){float v=0.,a=.55;for(int k=0;k<3;k++){v+=a*n(p);p=p*1.9+vec2(1.7,9.2);a*=.45;}return v;}",
    // interleaved gradient noise: an even, pattern-free grain
    "float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}",
    "void main(){",
    " vec2 uv=gl_FragCoord.xy/r;",
    " vec2 p=uv*vec2(r.x/r.y,1.)*.85;",
    " float T=t*.06;",
    " vec2 q=vec2(fbm(p+vec2(T,-T*.6)),fbm(p+vec2(5.2,1.3)-vec2(T*.8,T*.4)));",
    " float f=fbm(p+1.7*q+vec2(1.7,9.2));",
    // lighter towards the top-left, deeper towards the bottom-right
    " float d=dot(uv-vec2(0.,1.),vec2(.7071,-.7071));",
    " float k=clamp(f*1.15-.08+(.75-d)*.55,0.,1.);",
    " vec3 col=mix(cd,cm,smoothstep(.12,.62,k));",
    " col=mix(col,cp,smoothstep(.55,.98,k));",
    " col=mix(col,cw,smoothstep(.55,0.,length((uv-vec2(.03,.97))*vec2(r.x/r.y,1.)))*.55);",
    // soft glow behind the phone
    " col=mix(col,vec3(1.),smoothstep(.45,0.,length((uv-vec2(.5,.6))*vec2(r.x/r.y*.75,1.)))*.18);",
    // film grain, re-seeded each frame
    " float g=ign(gl_FragCoord.xy+floor(fract(t*.37)*64.)*vec2(17.,29.))-.5;",
    " col+=g*gr;",
    " gl_FragColor=vec4(col,1.);",
    "}"
  ].join("\n");

  function setup(cv) {
    var pal = PALETTES[cv.getAttribute("data-shader")];
    if (!pal) return;
    var gl = cv.getContext("webgl", { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
    if (!gl) return;
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; }
    var vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;
    var pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
    gl.useProgram(pr);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var uR = gl.getUniformLocation(pr, "r"), uT = gl.getUniformLocation(pr, "t");
    gl.uniform3fv(gl.getUniformLocation(pr, "cd"), pal.deep);
    gl.uniform3fv(gl.getUniformLocation(pr, "cm"), pal.mid);
    gl.uniform3fv(gl.getUniformLocation(pr, "cp"), pal.pale);
    gl.uniform3fv(gl.getUniformLocation(pr, "cw"), pal.warm);
    gl.uniform1f(gl.getUniformLocation(pr, "gr"), pal.grain || 0.065);

    var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    var seed = Math.random() * 40, onScreen = false, raf = 0, last = 0;

    function size() {
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      var w = Math.max(1, Math.round(cv.clientWidth * dpr)), h = Math.max(1, Math.round(cv.clientHeight * dpr));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
      gl.uniform2f(uR, w, h);
    }
    function draw(now) {
      gl.uniform1f(uT, seed + now / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function loop(now) {
      raf = 0;
      if (!onScreen) return;
      if (now - last >= 1000 / 30) { last = now; draw(now); }
      raf = requestAnimationFrame(loop);
    }
    function start() { if (!raf && !still) raf = requestAnimationFrame(loop); }

    size(); draw(still ? 0 : performance.now());
    cv.classList.add("on");
    if ("ResizeObserver" in window) new ResizeObserver(function () { size(); draw(performance.now()); }).observe(cv);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { onScreen = es[0].isIntersecting; if (onScreen) start(); }, { rootMargin: "100px" }).observe(cv);
    } else { onScreen = true; start(); }
  }

  function init() { var cs = document.querySelectorAll("canvas.shader[data-shader]"); for (var i = 0; i < cs.length; i++) setup(cs[i]); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
