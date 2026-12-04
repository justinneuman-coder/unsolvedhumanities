// Shared copy helper. Tries the clipboard API, then a selected textarea, and tells the person
// the truth: "Copied" only when something was copied, otherwise how to copy by hand.
(function () {
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.UHScroll = function (el, opts) { if (el) el.scrollIntoView(Object.assign({ behavior: reduce ? 'auto' : 'smooth' }, opts || {})); };
  function fallback(ta) {
    if (!ta) return false;
    var d = ta.closest && ta.closest('details'); if (d) d.open = true;
    ta.focus(); ta.select();
    try { return document.execCommand('copy'); } catch (e) { return false; }
  }
  // text: what to copy. ta: a textarea holding it (optional). status: an element with role=status (optional).
  window.UHCopy = function (text, ta, status, okMsg) {
    var say = function (m) { if (status) { status.textContent = ''; setTimeout(function () { status.textContent = m; }, 30); } };
    var done = function (ok) {
      if (ok) say(okMsg || 'Copied.');
      else {
        if (ta) { var d = ta.closest && ta.closest('details'); if (d) d.open = true; ta.focus(); ta.select(); }
        say(ta ? 'Couldn’t copy automatically. The text is selected: press Ctrl+C (⌘C on a Mac), or long-press and choose Copy.' : 'Couldn’t copy automatically. Select the text and copy it by hand.');
      }
      return ok;
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return done(true); }, function () { return done(fallback(ta)); });
    }
    return Promise.resolve(done(fallback(ta)));
  };
})();
