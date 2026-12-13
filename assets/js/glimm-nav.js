/* Page transitions with glimm: a band of the site's orange sweeps across the screen when a link
   opens another page here. The band starts on the click, the next page loads underneath it, and
   the new page picks the band up where the old one left it, so it reads as one sweep.
   Needs assets/js/vendor/glimm.js first. Skipped for reduced motion, without WebGL, for links to
   other sites, same-page anchors, new-tab and modifier clicks, downloads, and any link with
   data-glimm-skip. Links back to the homepage sweep the other way. */
(function () {
  "use strict";
  var G = window.glimm;
  if (!G) return;
  try { if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return; } catch (e) {}

  var KEY = "glimm-handoff";
  var SWEEP_MS = 1000;   // a full crossing
  var HOLD = 0.5;        // how far the band gets on the old page while the next one loads
  var palette = G.accentChain(["#FFC94D", "#F2711C", "#D53E09"]);

  var ctrl = null, sweeping = false, dir = "ltr";

  function dark() { return document.documentElement.getAttribute("data-theme") === "dark"; }

  function shader(direction) {
    if (ctrl) { ctrl.setDirection(direction); return ctrl; }
    var cv = document.createElement("canvas");
    cv.setAttribute("aria-hidden", "true");
    cv.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;z-index:9999;pointer-events:none;";
    (document.body || document.documentElement).appendChild(cv);
    ctrl = G.createShader({ canvas: cv, direction: direction, palette: palette, brightness: dark() ? 0.85 : 1 });
    if (!ctrl) cv.remove();
    return ctrl;
  }

  function save(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  function take(k) { try { var v = sessionStorage.getItem(k); sessionStorage.removeItem(k); return v; } catch (e) { return null; } }

  // The new page: carry on from where the band was when the old page went away
  var hand = take(KEY);
  if (hand) {
    try { hand = JSON.parse(hand); } catch (e) { hand = null; }
    if (hand && Date.now() - hand.t < 2500 && shader(hand.dir || "ltr")) {
      ctrl.setAlpha(1);
      ctrl.setProgress(Math.min(0.9, hand.p || 0));
      G.playSweep(ctrl, { sweepMs: SWEEP_MS, outroMs: 220, midpoint: 1, easing: "easeOutCubic", direction: hand.dir || "ltr" });
    }
  }

  function internal(a, e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;
    if (a.hasAttribute("download") || a.hasAttribute("data-glimm-skip")) return null;
    var tgt = a.getAttribute("target");
    if (tgt && tgt !== "_self") return null;
    var raw = a.getAttribute("href");
    if (!raw || raw.charAt(0) === "#") return null;
    var url;
    try { url = new URL(a.href, location.href); } catch (err) { return null; }
    if (!/^(https?|file):$/.test(url.protocol) || url.origin !== location.origin) return null;
    if (url.pathname === location.pathname && url.search === location.search) return null; // same page
    return url.href;
  }

  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    var href = internal(a, e);
    if (!href) return;
    // back to the homepage sweeps right to left, everything else left to right
    dir = a.closest(".crumbs") || a.classList.contains("cs-foot-more") || a.hasAttribute("data-glimm-back") ? "rtl" : "ltr";
    if (!shader(dir)) return;
    e.preventDefault();
    sweeping = true;
    ctrl.setAlpha(1);
    ctrl.setProgress(0);
    var start = performance.now();
    (function run(now) {
      if (!sweeping) return;
      var k = Math.min(1, (now - start) / (SWEEP_MS * HOLD));
      ctrl.setProgress(HOLD * (1 - Math.pow(1 - k, 2)));
      if (k < 1) requestAnimationFrame(run);
    })(start);
    // Start loading right away; the band keeps moving until the new page takes over
    requestAnimationFrame(function () { location.href = href; });
  });

  // Leaving: note where the band is so the next page can continue it
  window.addEventListener("pagehide", function () {
    if (sweeping && ctrl) save(KEY, JSON.stringify({ p: ctrl.getProgress(), dir: dir, t: Date.now() }));
  });
  // Coming back through the browser's back/forward cache: clear the band that was left mid-sweep
  window.addEventListener("pageshow", function (e) {
    if (e.persisted && ctrl) { sweeping = false; ctrl.setAlpha(0); ctrl.setProgress(0); }
  });
})();
