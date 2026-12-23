/**
 * /sparta/le-cercle/cercle.js: countdowns and closed state of the Cercle pages.
 *
 * Load it in <head> (no defer), so a closed page never flashes open:
 *   <script src="/sparta/le-cercle/cercle.js" data-closes-at="2027-01-04T23:59:59+01:00"></script>
 *
 * - [data-countdown] elements are filled with days, hours, minutes and seconds left.
 * - At the deadline, <html> gets data-offer-state="closed": style.css hides [data-when-open], shows
 *   [data-when-closed], and [data-apply] links stop working.
 * - ?preview_state=closed shows the closed page before the deadline.
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var closesAt = Date.parse(document.currentScript.getAttribute('data-closes-at'));
  var previewClosed = new URLSearchParams(window.location.search).get('preview_state') === 'closed';
  var UNITS = [['jours', 86400], ['heures', 3600], ['min', 60], ['sec', 1]];
  var timer;

  function isClosed() { return previewClosed || Date.now() >= closesAt; }

  function disableLinks() {
    document.querySelectorAll('[data-apply]').forEach(function (link) {
      link.removeAttribute('href');
      link.setAttribute('aria-disabled', 'true');
    });
  }

  function tick() {
    if (isClosed()) {
      // Someone typing in the form at the deadline can finish: closing it would erase their answers
      var active = document.activeElement;
      if (active && active.matches('[data-tally-src]')) return;
      root.setAttribute('data-offer-state', 'closed');
      disableLinks();
      clearInterval(timer);
      return;
    }
    var left = Math.max(0, Math.floor((closesAt - Date.now()) / 1000));
    var values = UNITS.map(function (unit) {
      var value = Math.floor(left / unit[1]);
      left -= value * unit[1];
      return value;
    });
    document.querySelectorAll('[data-countdown]').forEach(function (box) {
      if (!box.children.length) {
        UNITS.forEach(function (unit) {
          var cell = document.createElement('span');
          var label = document.createElement('small');
          cell.className = 'cd-unit';
          label.textContent = unit[0];
          cell.append('', label);
          box.appendChild(cell);
        });
      }
      values.forEach(function (value, i) {
        box.children[i].firstChild.nodeValue = i ? String(value).padStart(2, '0') : String(value);
      });
    });
  }

  if (isClosed()) root.setAttribute('data-offer-state', 'closed');

  document.addEventListener('DOMContentLoaded', function () {
    timer = setInterval(tick, 1000);
    tick();

    // The floating button leaves while the form is on screen
    var bar = document.querySelector('.mobile-cta');
    var form = document.getElementById('candidature');
    if (bar && form && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        bar.classList.toggle('is-hidden', entries[0].isIntersecting);
      }).observe(form);
    }
  });
})();
