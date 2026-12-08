// UniZy Squad: milestone rewards section.
// Fills the progress bar as visitors scroll and unlocks each milestone in turn.
(function () {
  var sec = document.getElementById('milestones');
  if (!sec) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var header = document.querySelector('.site-header');
  var ladder = sec.querySelector('.ms-ladder');
  var track = sec.querySelector('.ms-track');
  var startRow = sec.querySelector('.ms-start');
  var items = Array.prototype.slice.call(sec.querySelectorAll('.ms-item'));
  var panels = Array.prototype.slice.call(sec.querySelectorAll('[data-unlock]'));
  var raf = 0;
  sec.classList.add('ms-animated');

  function centre(el) { var r = el.getBoundingClientRect(); return r.top + r.height / 2; }

  // Run the track from the start dot to the last milestone.
  function layout() {
    if (!sec.offsetParent) return;
    sec.style.setProperty('--hdr', (header ? header.offsetHeight : 0) + 'px');
    var base = ladder.getBoundingClientRect().top;
    var top = centre(startRow) - base;
    var bottom = centre(items[items.length - 1].querySelector('.ms-node')) - base;
    track.style.top = top + 'px';
    track.style.bottom = 'auto';
    track.style.height = Math.max(0, bottom - top) + 'px';
  }

  // The bar fills down to a line about two thirds of the way down the screen,
  // and each milestone unlocks as the bar reaches it.
  function update() {
    if (!sec.offsetParent) return;
    var line = window.innerHeight * 0.65;
    var t = track.getBoundingClientRect();
    var fill = Math.min(Math.max(line - t.top, 0), t.height);
    track.style.setProperty('--fill', fill + 'px');
    items.forEach(function (it) {
      var on = centre(it.querySelector('.ms-node')) <= line;
      it.classList.toggle('is-on', on);
      var step = it.getAttribute('data-step');
      panels.forEach(function (p) {
        if (p.getAttribute('data-unlock') === step) p.classList.toggle('is-on', on);
      });
    });
  }

  function refresh() { layout(); update(); }
  window.addEventListener('scroll', function () {
    if (!raf) raf = requestAnimationFrame(function () { raf = 0; update(); });
  }, { passive: true });
  window.addEventListener('resize', refresh);
  window.addEventListener('load', refresh);
  window.addEventListener('hashchange', function () { setTimeout(refresh, 0); });
  refresh();
})();
