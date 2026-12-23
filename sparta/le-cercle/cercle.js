/**
 * /sparta/le-cercle/cercle.js: countdowns and closed state of the Cercle pages.
 *
 * Load it in <head> (no defer), so a closed page never flashes open:
 *   <script src="/sparta/le-cercle/cercle.js" data-closes-at="2027-01-04T23:59:59+01:00"></script>
 *
 * - [data-countdown] elements are filled with days, hours, minutes and seconds left.
 * - At the deadline, <html> gets data-offer-state="closed": style.css hides [data-when-open], shows
 *   [data-when-closed], and [data-apply] links stop working.
 * - data-switch-at (optional): a first phase before it. data-offer-state is "early" until then, "open"
 *   after; [data-phase="early|open"] elements show only in their phase, and the countdowns target the end
 *   of the current phase.
 * - [data-commitment-for="ID"] checkbox: the payment button #ID stays disabled until it is ticked.
 * - ?preview_state=early|open|closed shows that state (display only: the edge script keeps the real dates).
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var closesAt = Date.parse(document.currentScript.getAttribute('data-closes-at'));
  var switchAt = Date.parse(document.currentScript.getAttribute('data-switch-at'));   // NaN without a first phase
  var preview = new URLSearchParams(window.location.search).get('preview_state');
  var UNITS = [['jours', 86400], ['heures', 3600], ['min', 60], ['sec', 1]];
  var timer;

  function currentState() {
    if (preview === 'closed' || preview === 'open' || (preview === 'early' && switchAt)) return preview;
    if (Date.now() >= closesAt) return 'closed';
    return Date.now() < switchAt ? 'early' : 'open';
  }

  function disableLinks() {
    document.querySelectorAll('[data-apply]').forEach(function (link) {
      link.removeAttribute('href');
      link.setAttribute('aria-disabled', 'true');
    });
  }

  function tick() {
    var state = currentState();
    var previous = root.getAttribute('data-offer-state');
    if (state === 'closed') {
      // Someone typing in the form at the deadline can finish: closing it would erase their answers
      var active = document.activeElement;
      if (active && active.matches('[data-tally-src]')) return;
      root.setAttribute('data-offer-state', 'closed');
      disableLinks();
      clearInterval(timer);
      return;
    }
    root.setAttribute('data-offer-state', state);
    // A payment popup still open on the previous phase's price: start again with the current one
    if (previous === 'early' && state === 'open' && document.querySelector('.awx-overlay')) window.location.reload();
    var target = state === 'early' ? switchAt : closesAt;
    var left = Math.max(0, Math.floor((target - Date.now()) / 1000));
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

  // The browser may restore a ticked box when the visitor comes back from the payment page
  function syncCommitments() {
    document.querySelectorAll('[data-commitment-for]').forEach(function (box) {
      var button = document.getElementById(box.getAttribute('data-commitment-for'));
      button.disabled = !box.checked;
      button.dataset.commitment = box.checked ? 'accepted' : '';
    });
  }
  document.addEventListener('change', syncCommitments);
  window.addEventListener('pageshow', syncCommitments);

  root.setAttribute('data-offer-state', currentState());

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
