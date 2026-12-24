/* Google review button: appears in every footer and updates it to the exact
   link saved in Admin > Settings, or the default Maps search. */
(function () {
  if (window.__stacklivoGoogleReview) return;
  window.__stacklivoGoogleReview = true;
  var DEFAULT_URL = 'https://www.google.com/maps/search/?api=1&query=Stacklivo+Solution+Bosan+Road+Basti+Nihal+Multan+59000';
  function starSvg() {
    return '<svg width="18" height="18" viewBox="0 0 24 24" fill="#f59e0b" aria-hidden="true" style="width:18px;height:18px;min-width:18px;flex:0 0 18px;display:block"><path d="M12 2l2.9 6.26 6.6.57-5 4.36 1.5 6.45L12 16.9 5.99 19.64 7.5 13.19l-5-4.36 6.6-.57z"/></svg>';
  }
  function addFooterButton() {
    var footer = document.querySelector('.site-footer');
    if (!footer || footer.querySelector('[data-google-review]')) return;
    var host = footer.querySelector('.footer-contact-news') || footer.querySelector('.footer-container');
    if (!host) return;
    var wrap = document.createElement('div');
    wrap.className = 'footer-google-review';
    wrap.innerHTML = '<p>Worked with Stacklivo Solution?</p>' +
      '<a class="google-review-btn" data-google-review href="' + DEFAULT_URL +
      '" target="_blank" rel="noopener noreferrer">' + starSvg() +
      '<span>Review us on Google</span></a>';
    host.appendChild(wrap);
  }
  function applyUrl(url) {
    document.querySelectorAll('[data-google-review]').forEach(function (a) { a.href = url; });
  }
  function init() {
    addFooterButton();
    fetch('/api/site-settings/google-review')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d && /^https:\/\//.test(d.url || '')) applyUrl(d.url); })
      .catch(function () { /* default link stays */ });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* =========================================================
   FOOTER NEWSLETTER SUBSCRIBE (real — email only)
   The visitor types an email, presses Subscribe, and it is
   saved on the server. No account, no extra fields. This is
   the only newsletter handler on every page.
========================================================= */
(function () {
  if (window.__stacklivoSubscribe) return;
  window.__stacklivoSubscribe = true;

  function status(text, ok) {
    var el = document.getElementById('newsletterStatus');
    if (!el) return;
    el.textContent = text;
    el.className = 'newsletter-status ' + (ok ? 'success' : 'error');
  }

  // Invisible honeypot for bots; real visitors never see or fill it.
  function honeypot(form) {
    var input = form.querySelector('input[name="website"]');
    if (!input) {
      input = document.createElement('input');
      input.type = 'text';
      input.name = 'website';
      input.tabIndex = -1;
      input.autocomplete = 'off';
      input.setAttribute('aria-hidden', 'true');
      input.style.cssText = 'position:absolute;left:-9999px;width:1px;height:1px;opacity:0';
      form.appendChild(input);
    }
    return input.value;
  }

  // --- Push banner notifications (optional, after subscribing) ---
  // Browsers only show the Allow prompt from a real tap, so after a
  // successful subscribe we offer one small button. Denied or unsupported:
  // the email subscription still works and we never ask again.
  function pushSupported() {
    return window.isSecureContext && 'serviceWorker' in navigator &&
      'PushManager' in window && 'Notification' in window;
  }

  function keyBytes(base64url) {
    var padded = (base64url + '==='.slice((base64url.length + 3) % 4))
      .replace(/-/g, '+').replace(/_/g, '/');
    var raw = atob(padded);
    var bytes = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return bytes;
  }

  async function turnOnPush(email) {
    var permission = await Notification.requestPermission();
    if (permission !== 'granted') return false;
    var registration = await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    var res = await fetch('/api/push/public-key');
    if (!res.ok) throw new Error('no key');
    var publicKey = (await res.json()).publicKey;
    var subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyBytes(publicKey)
      });
    }
    var saved = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email, subscription: subscription.toJSON() })
    });
    if (!saved.ok) throw new Error('not saved');
    return true;
  }

  function offerPush(email, message) {
    if (!pushSupported() || Notification.permission === 'denied') return;
    var el = document.getElementById('newsletterStatus');
    if (!el) return;
    if (Notification.permission === 'granted') {
      turnOnPush(email).then(function (on) {
        if (on) status(message + ' Notifications are on.', true);
      }).catch(function () { /* email still works */ });
      return;
    }
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = '🔔 Enable notifications';
    btn.style.cssText = 'display:inline-block;margin-top:8px;padding:7px 14px;border:none;' +
      'border-radius:999px;background:#0b5ce5;color:#fff;font-weight:bold;cursor:pointer;font-size:.82rem';
    btn.addEventListener('click', async function () {
      btn.disabled = true;
      try {
        var on = await turnOnPush(email);
        status(on ? message + ' Notifications are on.'
          : message + ' Notifications are off in your browser.', true);
      } catch (err) {
        status(message, true); // subscribed either way
      }
    });
    el.appendChild(document.createElement('br'));
    el.appendChild(btn);
  }

  document.addEventListener('submit', async function (e) {
    var form = e.target.closest && e.target.closest('#newsletterForm');
    if (!form) return;
    e.preventDefault();

    var input = form.querySelector('#newsletterEmail');
    var button = form.querySelector('button[type="submit"]');
    var email = input ? input.value.trim() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      status('Please enter a valid email address.', false);
      return;
    }
    if (button) button.disabled = true;
    status('Subscribing...', true);
    try {
      var res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email,
          website: honeypot(form),
          sourcePage: location.pathname
        })
      });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok) throw new Error(data.error || 'Subscribing failed. Please try again later.');
      form.reset();
      var message = data.message || 'Subscribed successfully. Thank you for joining!';
      status(message, true);
      offerPush(email, message);
    } catch (err) {
      status(err.message || 'Subscribing failed. Please try again later.', false);
    } finally {
      if (button) button.disabled = false;
    }
  });
})();
