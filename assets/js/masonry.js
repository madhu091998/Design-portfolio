/* Masonry gallery: deals the cards left to right into the shortest column, so the reading order stays natural.
   Without this script the gallery falls back to CSS columns. */
(function () {
  var galleries = document.querySelectorAll(".gallery:not(.lead)"); /* .lead galleries use a plain grid: first picture full width */
  if (!galleries.length) return;
  function cols(g) {
    var w = window.innerWidth, max = +g.getAttribute("data-n") || 3;
    return Math.min(max, w <= 600 ? 1 : w <= 1180 ? 2 : 3);
  }
  function ratio(item) {
    var m = item.querySelector("img, video");
    var w = +m.getAttribute("width"), h = +m.getAttribute("height");
    return w && h ? h / w : 0.6;
  }
  function layout(g) {
    var n = cols(g);
    if (g._n === n) return;
    g._n = n;
    var items = g._items || (g._items = Array.prototype.slice.call(g.querySelectorAll(".g-item")));
    g.innerHTML = "";
    g.classList.add("is-masonry");
    var columns = [], heights = [];
    for (var i = 0; i < n; i++) {
      var c = document.createElement("div");
      c.className = "g-col";
      g.appendChild(c);
      columns.push(c);
      heights.push(0);
    }
    items.forEach(function (item) {
      var k = heights.indexOf(Math.min.apply(null, heights));
      columns[k].appendChild(item);
      heights[k] += ratio(item) + 0.12; /* the caption adds a little height */
    });
  }
  function all() { galleries.forEach(layout); }
  all();
  var t;
  window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(all, 100); });
})();
