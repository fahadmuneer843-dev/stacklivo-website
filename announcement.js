/* Stacklivo announcement popup — shows latest active announcement from admin. */
(function () {
  'use strict';
  var KEY = 'stacklivo_announcement_seen';
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function safeUrl(v) {
    try {
      var u = new URL(String(v || ''), location.origin);
      return ['http:', 'https:'].indexOf(u.protocol) >= 0 ? u.href : '';
    } catch (e) { return ''; }
  }
  function mediaHtml(a) {
    var url = safeUrl(a.media_url);
    if (!url) return '';
    if (a.media_type === 'image') return '<img class="ann-media" src="' + esc(url) + '" alt="">';
    if (a.media_type === 'video') return '<video class="ann-media" src="' + esc(url) + '" controls playsinline preload="metadata"></video>';
    if (a.media_type === 'youtube') return '<iframe class="ann-frame" src="' + esc(url) + '" title="Announcement video" allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>';
    return '';
  }
  function show(a) {
    var overlay = document.createElement('div');
    overlay.className = 'ann-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', a.title || 'Announcement');
    var btn = '';
    var link = safeUrl(a.button_link);
    if (a.button_text && link) {
      btn = '<a class="ann-btn" href="' + esc(link) + '"' +
        (link.indexOf(location.origin) === 0 ? '' : ' target="_blank" rel="noopener"') +
        '>' + esc(a.button_text) + '</a>';
    }
    overlay.innerHTML =
      '<div class="ann-card">' +
      '<button class="ann-close" type="button" aria-label="Close announcement">&times;</button>' +
      mediaHtml(a) +
      '<div class="ann-body"><span class="ann-badge">📣 Announcement</span>' +
      (a.title ? '<h2 class="ann-title">' + esc(a.title) + '</h2>' : '') +
      (a.text ? '<p class="ann-text">' + esc(a.text) + '</p>' : '') +
      btn + '</div></div>';
    document.body.appendChild(overlay);
    requestAnimationFrame(function () { overlay.classList.add('show'); });
    function close() {
      try { localStorage.setItem(KEY, String(a.id) + ':' + String(a.updated_at)); } catch (e) {}
      overlay.classList.remove('show');
      document.removeEventListener('keydown', onKey);
      setTimeout(function () { overlay.remove(); }, 380);
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    overlay.querySelector('.ann-close').addEventListener('click', close);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    document.addEventListener('keydown', onKey);
  }
  function init() {
    fetch('/api/announcement')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        var a = data && data.announcement;
        if (!a) return;
        var seen = '';
        try { seen = localStorage.getItem(KEY) || ''; } catch (e) {}
        if (seen === String(a.id) + ':' + String(a.updated_at)) return;
        setTimeout(function () { show(a); }, 800);
      })
      .catch(function () { /* announcement must never break the website */ });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
