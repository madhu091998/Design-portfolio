/* Plays the Lottie icons in any [data-lottie] box. Each box takes its animation from window.LOTTIE_ICONS
   (assets/visual-craft/lottie/icons.js) and loops only while it is on screen. With reduced motion the
   icons show their finished frame and stay still. Needs assets/js/vendor/lottie_light.min.js first. */
(function () {
  "use strict";
  var L = window.lottie, DATA = window.LOTTIE_ICONS;
  if (!L || !DATA) return;
  var still = false;
  try { still = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  var boxes = [].slice.call(document.querySelectorAll("[data-lottie]"));
  var anims = [];
  boxes.forEach(function (box, i) {
    var data = DATA[box.getAttribute("data-lottie")];
    if (!data) return;
    var a = L.loadAnimation({
      container: box, renderer: "svg", loop: true, autoplay: false,
      animationData: JSON.parse(JSON.stringify(data)),
      rendererSettings: { preserveAspectRatio: "xMidYMid meet", progressiveLoad: true }
    });
    a.addEventListener("DOMLoaded", function () { a.goToAndStop(still ? a.totalFrames - 1 : 0, true); });
    anims[i] = a;
  });
  if (still) return;
  if (!("IntersectionObserver" in window)) { anims.forEach(function (a) { a && a.play(); }); return; }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      var a = anims[boxes.indexOf(en.target)];
      if (!a) return;
      if (en.isIntersecting) a.play(); else a.pause();
    });
  }, { threshold: 0.1 });
  boxes.forEach(function (b) { io.observe(b); });
})();
