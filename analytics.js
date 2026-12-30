'use strict';
// First-party visitor analytics. No names, form contents, full IPs, or
// third-party services: location comes only from hosting request headers.
const crypto = require('crypto');

const PKT_MS = 5 * 60 * 60 * 1000; // Pakistan time (UTC+5, no DST)
const DAY_MS = 24 * 60 * 60 * 1000;
const EVENTS = new Set([
  'whatsapp_click', 'call_click', 'email_click', 'quote_click',
  'chatbot_open', 'contact_form_submit', 'career_form_submit',
  'github_click', 'project_click'
]);
const PUBLIC_PAGES = new Set([
  '/', '/index.html', '/about.html', '/blog.html', '/careers.html',
  '/contact.html', '/projects.html', '/web-development.html',
  '/mobile-app-development.html', '/ai-solutions.html', '/ui-ux-design.html'
]);

const clean = (v, max) => (typeof v === 'string' ? v.replace(/[\0-\x1f\x7f]/g, ' ').trim().slice(0, max) : '');
const cleanId = (v) => (/^[A-Za-z0-9_-]{8,64}$/.test(String(v || '')) ? String(v) : '');
const dayKey = (ts) => new Date(Number(ts) + PKT_MS).toISOString().slice(0, 10);
const hourOf = (ts) => new Date(Number(ts) + PKT_MS).getUTCHours();

function maskIp(ip) {
  const value = String(ip || '').replace(/^::ffff:/, '');
  if (/^\d+\.\d+\.\d+\.\d+$/.test(value)) return value.split('.').slice(0, 3).join('.') + '.x';
  if (value.includes(':')) return value.split(':').filter(Boolean).slice(0, 3).join(':') + ':x';
  return 'Unknown';
}

function isLocalIp(ip) {
  const v = String(ip || '').replace(/^::ffff:/, '');
  return v === '::1' || v === 'localhost' || /^127\./.test(v) ||
    /^10\./.test(v) || /^192\.168\./.test(v) || /^172\.(1[6-9]|2\d|3[01])\./.test(v);
}

function decodeHeader(v, max) {
  try { return clean(decodeURIComponent(String(v || '')), max); }
  catch { return clean(String(v || ''), max); }
}

function geoOf(req, ip) {
  if (isLocalIp(ip)) return { country: 'Local', region: 'Local', city: 'Local' };
  const h = req.headers || {};
  return {
    country: decodeHeader(h['x-vercel-ip-country'] || h['cf-ipcountry'], 60) || 'Unknown',
    region: decodeHeader(h['x-vercel-ip-country-region'], 80) || 'Unknown',
    city: decodeHeader(h['x-vercel-ip-city'], 80) || 'Unknown'
  };
}

function parseUa(ua) {
  const s = String(ua || '');
  const bot = /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|telegrambot|headless|lighthouse|pingdom|uptime|curl|wget|python-requests/i.test(s);
  const device = /ipad|tablet/i.test(s) ? 'Tablet' : /mobi|android|iphone|ipod/i.test(s) ? 'Mobile' : 'PC';
  const os = /windows/i.test(s) ? 'Windows' : /android/i.test(s) ? 'Android' :
    /iphone|ipad|ipod/i.test(s) ? 'iOS' : /mac os/i.test(s) ? 'macOS' :
    /linux/i.test(s) ? 'Linux' : 'Unknown';
  const browser = /edg\//i.test(s) ? 'Edge' : /opr\/|opera/i.test(s) ? 'Opera' :
    /samsungbrowser/i.test(s) ? 'Samsung Internet' : /firefox\//i.test(s) ? 'Firefox' :
    /chrome\/|crios\//i.test(s) ? 'Chrome' : /safari\//i.test(s) ? 'Safari' : 'Unknown';
  return { bot, device, os, browser };
}

function referrerHost(v) {
  const value = clean(v, 500);
  if (!value) return 'Direct';
  try { return new URL(value).hostname.slice(0, 100) || 'Direct'; }
  catch { return 'Direct'; }
}

function cleanPage(v) {
  let p = clean(v, 120).split(/[?#]/)[0] || '/';
  if (!p.startsWith('/')) p = '/' + p;
  return PUBLIC_PAGES.has(p) ? p : '';
}

function periodStart(period, now) {
  if (period === 'all') return 0;
  const days = period === 'today' ? 1 : period === '7d' ? 7 : 30;
  const pktMidnight = Math.floor((now + PKT_MS) / DAY_MS) * DAY_MS - PKT_MS;
  return pktMidnight - (days - 1) * DAY_MS;
}

function topList(rows, field, limit = 8) {
  const counts = new Map();
  for (const r of rows) {
    const key = String(r[field] || 'Unknown') || 'Unknown';
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [...counts.entries()].map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, limit);
}

function aggregate(allRows, allEvents, options = {}) {
  const now = Number(options.now || Date.now());
  const period = ['today', '7d', '30d', 'all'].includes(options.period) ? options.period : '30d';
  const start = periodStart(period, now);
  const rowsAll = (allRows || []).filter((r) => !Number(r.is_bot));
  const eventsAll = (allEvents || []).filter((r) => !Number(r.is_bot));
  const rows = rowsAll.filter((r) => Number(r.ts) >= start);
  const events = eventsAll.filter((r) => Number(r.ts) >= start);
  const today = dayKey(now);
  const yesterday = dayKey(now - DAY_MS);
  const unique = new Set(rows.map((r) => r.visitor_id));
  const sessions = new Set(rows.map((r) => r.session_id));
  const durations = rows.map((r) => Number(r.duration_sec) || 0).filter((n) => n > 0);
  const sessionsByVisitor = new Map();
  for (const r of rows) {
    if (!sessionsByVisitor.has(r.visitor_id)) sessionsByVisitor.set(r.visitor_id, new Set());
    sessionsByVisitor.get(r.visitor_id).add(r.session_id);
  }
  const seenBefore = new Set(rowsAll.filter((r) => Number(r.ts) < start).map((r) => r.visitor_id));
  const returning = [...unique].filter(
    (id) => seenBefore.has(id) || (sessionsByVisitor.get(id) || new Set()).size > 1
  ).length;
  const eventCount = (name) => events.filter((e) => e.event_name === name).length;

  // Chart: hours for Today, calendar days otherwise (All shows last 30 days).
  let chart;
  if (period === 'today') {
    chart = Array.from({ length: 24 }, (_, h) => ({
      label: String(h).padStart(2, '0') + ':00',
      count: rows.filter((r) => hourOf(r.ts) === h).length
    }));
  } else {
    const days = period === '7d' ? 7 : 30;
    const chartStart = periodStart(days === 7 ? '7d' : '30d', now);
    chart = Array.from({ length: days }, (_, i) => {
      const key = dayKey(chartStart + i * DAY_MS + 1000);
      return { label: key.slice(5), count: rowsAll.filter((r) => dayKey(r.ts) === key).length };
    });
  }

  const q = String(options.q || '').trim().toLowerCase().slice(0, 100);
  const searched = rows.slice().sort((a, b) => Number(b.ts) - Number(a.ts)).filter((r) =>
    !q || [r.page, r.country, r.region, r.city, r.device, r.browser, r.os, r.referrer, r.masked_ip, r.utm_source, r.utm_campaign]
      .some((v) => String(v || '').toLowerCase().includes(q))
  );
  const perPage = 20;
  const pages = Math.max(1, Math.ceil(searched.length / perPage));
  const page = Math.min(pages, Math.max(1, Number(options.page) || 1));

  return {
    period,
    cards: {
      live: new Set(rowsAll.filter((r) => Number(r.ts) >= now - 5 * 60 * 1000).map((r) => r.visitor_id)).size,
      today: rowsAll.filter((r) => dayKey(r.ts) === today).length,
      yesterday: rowsAll.filter((r) => dayKey(r.ts) === yesterday).length,
      visits: rows.length,
      unique: unique.size,
      sessions: sessions.size,
      avgSeconds: durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : 0,
      returning,
      whatsapp: eventCount('whatsapp_click'),
      forms: eventCount('contact_form_submit')
    },
    chart,
    tops: {
      pages: topList(rows, 'page'),
      countries: topList(rows, 'country'),
      cities: topList(rows, 'city'),
      devices: topList(rows, 'device'),
      browsers: topList(rows, 'browser'),
      os: topList(rows, 'os'),
      referrers: topList(rows, 'referrer'),
      campaigns: topList(rows.filter((r) => r.utm_campaign || r.utm_source)
        .map((r) => ({ campaign: [r.utm_source, r.utm_medium, r.utm_campaign].filter(Boolean).join(' / ') })), 'campaign'),
      languages: topList(rows, 'language'),
      hours: topList(rows.map((r) => ({ hour: String(hourOf(r.ts)).padStart(2, '0') + ':00' })), 'hour'),
      events: topList(events, 'event_name', 10)
    },
    recent: searched.slice((page - 1) * perPage, page * perPage).map((r) => ({
      ts: Number(r.ts), page: r.page, country: r.country, region: r.region, city: r.city,
      device: r.device, browser: r.browser, os: r.os, referrer: r.referrer,
      maskedIp: r.masked_ip, duration: Number(r.duration_sec) || 0,
      scroll: Number(r.scroll_depth) || 0
    })),
    recentTotal: searched.length,
    page,
    pages,
    hasData: rowsAll.length > 0
  };
}

function csvCell(v) {
  let s = String(v == null ? '' : v);
  if (/^[=+\-@]/.test(s)) s = "'" + s; // stop spreadsheet formula injection
  return '"' + s.replace(/"/g, '""') + '"';
}

function registerAnalytics(app, deps) {
  const { pool, initDB, requireAdmin, adminLimiter, rateLimit, adminSession, secret } = deps;
  const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 300, message: { error: 'Too many requests.' } });

  const visitorMeta = (req) => {
    const ip = String(req.ip || req.socket?.remoteAddress || '');
    const ua = parseUa(req.headers['user-agent']);
    return {
      ...ua,
      ...geoOf(req, ip),
      maskedIp: maskIp(ip),
      ipHash: crypto.createHmac('sha256', String(secret || 'stacklivo')).update(ip).digest('hex')
    };
  };

  app.post('/api/analytics/view', limiter, async (req, res) => {
    try {
      if (adminSession(req)) return res.status(204).end(); // never count the admin
      const b = req.body || {};
      const viewId = cleanId(b.viewId), visitorId = cleanId(b.visitorId), sessionId = cleanId(b.sessionId);
      const page = cleanPage(b.page);
      if (!viewId || !visitorId || !sessionId || !page) return res.status(204).end();
      const m = visitorMeta(req);
      await initDB();
      await pool.query(
        `INSERT IGNORE INTO page_views
         (view_id, visitor_id, session_id, ts, page, title, referrer, utm_source, utm_medium,
          utm_campaign, device, browser, os, language, screen, timezone, country, region, city,
          masked_ip, ip_hash, is_bot)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [viewId, visitorId, sessionId, Date.now(), page, clean(b.title, 160), referrerHost(b.referrer),
         clean(b.utmSource, 80), clean(b.utmMedium, 80), clean(b.utmCampaign, 120), m.device,
         m.browser, m.os, clean(b.language, 30),
         /^\d{2,5}x\d{2,5}$/.test(String(b.screen || '')) ? b.screen : '',
         clean(b.timezone, 60), m.country, m.region, m.city, m.maskedIp, m.ipHash, m.bot ? 1 : 0]
      );
    } catch { /* analytics must never break the website */ }
    res.status(204).end();
  });

  app.post('/api/analytics/view-end', limiter, async (req, res) => {
    try {
      const b = req.body || {};
      const viewId = cleanId(b.viewId), visitorId = cleanId(b.visitorId);
      if (!viewId || !visitorId) return res.status(204).end();
      const duration = Math.min(3600, Math.max(0, Math.round(Number(b.duration) || 0)));
      const scroll = Math.min(100, Math.max(0, Math.round(Number(b.scroll) || 0)));
      await initDB();
      await pool.query(
        'UPDATE page_views SET duration_sec = ?, scroll_depth = ? WHERE view_id = ? AND visitor_id = ?',
        [duration, scroll, viewId, visitorId]
      );
    } catch { /* silent */ }
    res.status(204).end();
  });

  app.post('/api/analytics/event', limiter, async (req, res) => {
    try {
      if (adminSession(req)) return res.status(204).end();
      const b = req.body || {};
      const visitorId = cleanId(b.visitorId), sessionId = cleanId(b.sessionId);
      const page = cleanPage(b.page);
      if (!visitorId || !sessionId || !page || !EVENTS.has(b.event)) return res.status(204).end();
      const m = visitorMeta(req);
      await initDB();
      await pool.query(
        'INSERT INTO analytics_events (visitor_id, session_id, ts, event_name, page, label, is_bot) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [visitorId, sessionId, Date.now(), b.event, page, clean(b.label, 100), m.bot ? 1 : 0]
      );
    } catch { /* silent */ }
    res.status(204).end();
  });

  const loadRows = async () => {
    await initDB();
    const [views] = await pool.query('SELECT visitor_id,session_id,ts,page,referrer,utm_source,utm_medium,utm_campaign,device,browser,os,language,country,region,city,masked_ip,is_bot,duration_sec,scroll_depth FROM page_views WHERE ts >= ? ORDER BY ts DESC LIMIT 20000',
      [Date.now() - 180 * DAY_MS]);
    const [events] = await pool.query('SELECT visitor_id,session_id,ts,event_name,page,is_bot FROM analytics_events WHERE ts >= ? ORDER BY ts DESC LIMIT 20000',
      [Date.now() - 180 * DAY_MS]);
    return { views, events };
  };

  app.get('/api/admin/analytics', adminLimiter, requireAdmin, async (req, res) => {
    try {
      const { views, events } = await loadRows();
      res.json(aggregate(views, events, { period: req.query.period, q: req.query.q, page: req.query.page }));
    } catch (err) {
      console.error('Analytics API Error:', err.message);
      res.status(500).json({ error: 'Visitor data could not be loaded.' });
    }
  });

  app.get('/api/admin/analytics.csv', adminLimiter, requireAdmin, async (req, res) => {
    try {
      const { views } = await loadRows();
      const period = ['today', '7d', '30d', 'all'].includes(req.query.period) ? req.query.period : '30d';
      const start = periodStart(period, Date.now());
      const rows = views.filter((r) => !Number(r.is_bot) && Number(r.ts) >= start);
      const head = ['time_pkt', 'page', 'country', 'region', 'city', 'device', 'browser', 'os',
        'language', 'screen', 'referrer', 'utm_source', 'utm_medium', 'utm_campaign',
        'masked_ip', 'duration_sec', 'scroll_depth'];
      const lines = [head.join(',')].concat(rows.map((r) => [
        new Date(Number(r.ts) + PKT_MS).toISOString().replace('T', ' ').slice(0, 19),
        r.page, r.country, r.region, r.city, r.device, r.browser, r.os, r.language, r.screen,
        r.referrer, r.utm_source, r.utm_medium, r.utm_campaign, r.masked_ip, r.duration_sec, r.scroll_depth
      ].map(csvCell).join(',')));
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="stacklivo-visitors.csv"');
      res.send(lines.join('\r\n'));
    } catch (err) {
      console.error('Analytics CSV Error:', err.message);
      res.status(500).json({ error: 'Visitor data could not be exported.' });
    }
  });
}

module.exports = { registerAnalytics, aggregate, parseUa, maskIp, cleanPage, referrerHost, periodStart };
