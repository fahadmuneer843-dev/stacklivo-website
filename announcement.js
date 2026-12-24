/* Stacklivo announcement popup — reference design, latest active announcement. */
(function () {
  'use strict';
  /* Home page only, once per visitor per announcement version.
     Band karne ke baad dobara nahi dikhegi; nayi/edited announcement
     (naya id ya updated_at) phir ek bar dikhegi. */
  var path = location.pathname.replace(/\/+$/, '');
  if (path !== '' && path !== '/index.html') return;
  function seenKey(a) { return 'stacklivo_ann_seen_' + a.id + '_' + (a.updated_at || a.created_at || ''); }
  function alreadySeen(a) { try { return !!localStorage.getItem(seenKey(a)); } catch (e) { return false; } }
  function markSeen(a) { try { localStorage.setItem(seenKey(a), '1'); } catch (e) {} }
  var DEF_HEADING = 'A New Partnership, A Stronger Future!';
  var DEF_SUB = 'Stacklivo Solution is proud to announce its official partnership through a Memorandum of Understanding (MoU). Together, we aim to create new opportunities through technology and innovation.';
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
  function headingHtml(h) {
    h = String(h || DEF_HEADING);
    var i = h.indexOf(',');
    if (i > 0) return esc(h.slice(0, i + 1)) + ' <span class="ann-blue">' + esc(h.slice(i + 1).trim()) + '</span>';
    return esc(h);
  }
  function dateText(ts) {
    var d = new Date(Number(ts) || Date.now());
    if (isNaN(d)) d = new Date();
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  function photoHtml(a) {
    var url = safeUrl(a.photo_url || (a.media_type === 'image' ? a.media_url : ''));
    if (!url) return '<div class="ann-photo ann-placeholder"><span>S</span><strong>Stacklivo Solution</strong></div>';
    var zoom = Math.min(200, Math.max(100, Number(a.photo_zoom) || 100));
    var x = a.photo_x == null ? 50 : Math.min(100, Math.max(0, Number(a.photo_x)));
    var y = a.photo_y == null ? 50 : Math.min(100, Math.max(0, Number(a.photo_y)));
    var fit = a.photo_fit === 'cover' ? 'cover' : 'contain';
    return '<div class="ann-photo-wrap"><img class="ann-photo" src="' + esc(url) + '" alt="" style="object-fit:' + fit +
      ';object-position:' + x + '% ' + y + '%;transform:scale(' + (zoom / 100) + ');transform-origin:' + x + '% ' + y + '%"></div>';
  }
  function videoHtml(a) {
    var type = a.video_type || (a.media_type === 'video' || a.media_type === 'youtube' ? a.media_type : 'none');
    var url = safeUrl(a.video_url || (type !== 'none' ? a.media_url : ''));
    if (url && type === 'video') {
      var vt = /\.webm(\?|$)/i.test(url) ? 'video/webm' : 'video/mp4';
      return '<video class="ann-video" controls playsinline webkit-playsinline preload="metadata" muted autoplay><source src="' + esc(url) + '" type="' + vt + '"></video>' +
        '<button class="ann-video-tap" type="button" data-ann-tap hidden>▶ Video chalao</button>';
    }
    if (url && type === 'youtube') return '<iframe class="ann-frame" src="' + esc(url) + '" title="Announcement video" allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>';
    return '';
  }
  function show(a) {
    var overlay = document.createElement('div');
    overlay.className = 'ann-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', a.title || 'Announcement');
    var link = safeUrl(a.button_link);
    var btnText = a.button_text || 'View Details';
    var btn = link
      ? '<a class="ann-btn" href="' + esc(link) + '"' + (link.indexOf(location.origin) === 0 ? '' : ' target="_blank" rel="noopener"') + '>' + esc(btnText) + ' <span aria-hidden="true">→</span></a>'
      : '<button class="ann-btn" type="button" data-ann-close>' + esc(btnText) + ' <span aria-hidden="true">→</span></button>';
    var vid = videoHtml(a); var isVideo = !!vid;
    overlay.innerHTML =
      '<div class="ann-card">' +
      '<button class="ann-close" type="button" aria-label="Close announcement">&times;</button>' +
      '<div class="ann-top"><span class="ann-pill">📣 Announcement</span>' +
      '<h2 class="ann-heading">' + headingHtml(a.heading) + '</h2>' +
      '<p class="ann-subtitle">' + esc(a.subtitle || DEF_SUB) + '</p></div>' +
      '<div class="ann-inner"><div class="ann-media-stack">' + photoHtml(a) + (vid ? '<div class="ann-video-wrap">' + vid + '</div>' : '') + '</div>' +
      '<div class="ann-right"><span class="ann-date">📅 ' + esc(dateText(a.created_at)) + '</span>' +
      (a.title ? '<h3 class="ann-title">' + esc(a.title) + '</h3>' : '') +
      (a.text ? '<p class="ann-text">' + esc(a.text) + '</p>' : '') +
      '<div class="ann-actions">' +
      (isVideo ? '<button class="ann-watch" type="button" data-ann-watch><span class="ann-play">▶</span><span>Watch the Ceremony<small>Video</small></span></button>' : '<span class="ann-watch ann-watch-static"><span class="ann-play">🤝</span><span>Official Announcement<small>Stacklivo Solution</small></span></span>') +
      btn + '</div></div></div>' +
      '<div class="ann-footer"><span>🤝 Stronger Collaboration</span><span>💡 Greater Innovation</span><span>📈 A Bigger Impact</span></div>' +
      '</div>';
    document.body.appendChild(overlay);
    requestAnimationFrame(function () { overlay.classList.add('show'); });
    var av = overlay.querySelector('video.ann-video');
    var tap = overlay.querySelector('[data-ann-tap]');
    if (av) {
      var tryPlay = function () { var p = av.play(); if (p && p.catch) p.catch(function () { if (tap) tap.hidden = false; }); };
      av.addEventListener('canplay', tryPlay, { once: true });
      av.addEventListener('playing', function () { if (tap) tap.hidden = true; });
      av.addEventListener('error', function () { if (tap) { tap.hidden = false; tap.textContent = 'Video nahi chali — MP4 (H.264) video lagayein'; } }, true);
      if (tap) tap.addEventListener('click', function () { av.muted = false; tryPlay(); });
      tryPlay();
    }
    function close() {
      /* Ek bar dikh gayi — band karne ke baad dobara nahi ayegi. */
      markSeen(a);
      overlay.classList.remove('show');
      document.removeEventListener('keydown', onKey);
      setTimeout(function () { overlay.remove(); }, 380);
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    overlay.querySelector('.ann-close').addEventListener('click', close);
    var cb = overlay.querySelector('[data-ann-close]');
    if (cb) cb.addEventListener('click', close);
    var watch = overlay.querySelector('[data-ann-watch]');
    if (watch) watch.addEventListener('click', function () {
      var v = overlay.querySelector('video.ann-video');
      var f = overlay.querySelector('iframe.ann-frame');
      if (v) { v.muted = false; v.play(); v.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      else if (f) { try { var u = new URL(f.src); u.searchParams.set('autoplay', '1'); f.src = u.href; } catch (e) {} f.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    });
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    document.addEventListener('keydown', onKey);
  }
  function init() {
    fetch('/api/announcement')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        var a = data && data.announcement;
        if (!a || alreadySeen(a)) return;
        setTimeout(function () { markSeen(a); show(a); }, 800);
      })
      .catch(function () { /* announcement must never break the website */ });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
