/* Stacklivo first-party visitor tracking.
   Records page and button statistics only. It never reads form values,
   names, phone numbers, passwords, or keystrokes. */
(() => {
  'use strict';
  try {
    if (/\/(admin|admin-login)\.html$/.test(location.pathname)) return;

    const makeId = () => {
      try {
        const bytes = new Uint8Array(16);
        crypto.getRandomValues(bytes);
        return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
      } catch {
        return Date.now().toString(36) + Math.random().toString(36).slice(2, 14);
      }
    };

    const cookie = (name) => {
      const found = document.cookie.split(';').map((x) => x.trim())
        .find((x) => x.startsWith(name + '='));
      return found ? decodeURIComponent(found.slice(name.length + 1)) : '';
    };

    let visitorId = cookie('stacklivo_vid');
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(visitorId)) {
      visitorId = makeId();
      document.cookie = 'stacklivo_vid=' + encodeURIComponent(visitorId) +
        '; Max-Age=' + 180 * 24 * 60 * 60 + '; Path=/; SameSite=Lax' +
        (location.protocol === 'https:' ? '; Secure' : '');
    }

    let sessionId = '';
    try {
      sessionId = sessionStorage.getItem('stacklivo_sid') || '';
      if (!/^[A-Za-z0-9_-]{8,64}$/.test(sessionId)) {
        sessionId = makeId();
        sessionStorage.setItem('stacklivo_sid', sessionId);
      }
    } catch {
      sessionId = makeId();
    }

    const viewId = makeId();
    const page = location.pathname || '/';
    const started = Date.now();
    let maxScroll = 0;
    let ended = false;

    const send = (url, data, beacon) => {
      try {
        const body = JSON.stringify(data);
        if (beacon && navigator.sendBeacon) {
          navigator.sendBeacon(url, new Blob([body], { type: 'application/json' }));
          return;
        }
        fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
          keepalive: true,
          credentials: 'same-origin'
        }).catch(() => {});
      } catch { /* tracking must never affect the page */ }
    };

    const params = new URLSearchParams(location.search);
    send('/api/analytics/view', {
      viewId,
      visitorId,
      sessionId,
      page,
      title: document.title || '',
      referrer: document.referrer || '',
      utmSource: params.get('utm_source') || '',
      utmMedium: params.get('utm_medium') || '',
      utmCampaign: params.get('utm_campaign') || '',
      language: navigator.language || '',
      screen: (screen.width || 0) + 'x' + (screen.height || 0),
      timezone: (Intl.DateTimeFormat().resolvedOptions().timeZone || '')
    });

    const event = (name, label) =>
      send('/api/analytics/event', { visitorId, sessionId, page, event: name, label: label || '' });

    document.addEventListener('click', (e) => {
      try {
        const el = e.target.closest && e.target.closest('a, button');
        if (!el) return;

        if (el.id === 'chatbotToggle' || el.classList.contains('chatbot-toggle-btn')) {
          const win = document.getElementById('chatbotWindow');
          const alreadyOpen = win && [...win.classList].some((c) => ['open', 'active', 'show', 'visible'].includes(c));
          if (!alreadyOpen) event('chatbot_open');
          return;
        }

        const href = String(el.getAttribute('href') || '');
        const text = String(el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80);
        if (/wa\.me\/|api\.whatsapp\.com/i.test(href)) event('whatsapp_click');
        else if (href.startsWith('tel:')) event('call_click');
        else if (href.startsWith('mailto:')) event('email_click');
        else if (/github\.com/i.test(href)) event('github_click', text);
        else if (el.classList.contains('btn-quote') || /get a quote|start (a )?project|free quote/i.test(text)) event('quote_click', text);
        else if (/projects\.html/i.test(href) && page !== '/projects.html') event('project_click', text);
      } catch { /* silent */ }
    }, true);

    document.addEventListener('submit', (e) => {
      // Only the form type is counted. No field or value is ever read.
      if (e.target.id === 'contactForm' || e.target.id === 'contactPageForm') event('contact_form_submit');
      else if (e.target.id === 'careerApplyForm') event('career_form_submit');
    }, true);

    const measureScroll = () => {
      const doc = document.documentElement;
      const total = Math.max(1, doc.scrollHeight - innerHeight);
      maxScroll = Math.max(maxScroll, Math.min(100, Math.round((scrollY / total) * 100)));
    };
    addEventListener('scroll', measureScroll, { passive: true });
    measureScroll();

    const endView = () => {
      if (ended) return;
      ended = true;
      measureScroll();
      send('/api/analytics/view-end', {
        viewId,
        visitorId,
        duration: Math.round((Date.now() - started) / 1000),
        scroll: maxScroll
      }, true);
    };
    addEventListener('pagehide', endView);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') endView();
    });
  } catch { /* silent */ }
})();
