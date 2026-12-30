'use strict';
// Email subscribers + admin notifications (Brevo or Resend).
// Visitors subscribe with their email only; every active subscriber
// receives every notification sent from the admin panel. Subscribe and
// the list work without an email service; sending is blocked honestly
// until the EMAIL_* values in .env are filled in (see EMAIL-SETUP.md).
// API keys stay on the server: never sent to the browser, never logged.
// A new subscriber (or one who unsubscribed and subscribes again) also
// gets one automatic welcome email when an email service is set up.
// Subscribing never depends on it: if no service is configured or the
// welcome email fails, the subscription is still saved as normal.
const crypto = require('crypto');
const { createPush } = require('./push-notifications');

const PUBLIC_PAGES = new Set([
  '/', '/index.html', '/about.html', '/blog.html', '/careers.html',
  '/contact.html', '/projects.html', '/web-development.html',
  '/mobile-app-development.html', '/ai-solutions.html', '/ui-ux-design.html'
]);
const MAX_RECIPIENTS = 1000;

const clean = (v, max) =>
  typeof v === 'string' ? v.replace(/[\0-\x1f\x7f]/g, ' ').trim().slice(0, max) : '';
const escapeHtml = (v) => String(v == null ? '' : v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const validEmail = (v) =>
  typeof v === 'string' && v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

function safeLink(v) {
  const value = clean(v, 500);
  if (!value) return '';
  try {
    const u = new URL(value);
    return ['http:', 'https:'].includes(u.protocol) ? u.href : null;
  } catch { return null; }
}

function mailConfig(env) {
  const e = env || process.env;
  let provider = clean(e.EMAIL_PROVIDER, 20).toLowerCase();
  if (!provider) provider = e.BREVO_API_KEY ? 'brevo' : e.RESEND_API_KEY ? 'resend' : '';
  const key = provider === 'brevo' ? String(e.BREVO_API_KEY || '')
    : provider === 'resend' ? String(e.RESEND_API_KEY || '') : '';
  const from = clean(e.EMAIL_FROM, 254).toLowerCase();
  const fromName = clean(e.EMAIL_FROM_NAME, 70) || 'Stacklivo Solution';
  let siteUrl = '';
  try {
    const u = new URL(clean(e.SITE_URL, 300));
    if (['http:', 'https:'].includes(u.protocol)) siteUrl = u.origin;
  } catch { /* not set yet */ }
  const missing = [];
  if (!['brevo', 'resend'].includes(provider)) missing.push('EMAIL_PROVIDER (brevo or resend)');
  else if (!key) missing.push(provider === 'brevo' ? 'BREVO_API_KEY' : 'RESEND_API_KEY');
  if (!validEmail(from)) missing.push('EMAIL_FROM');
  if (!siteUrl) missing.push('SITE_URL');
  return { provider, key, from, fromName, siteUrl, missing, configured: missing.length === 0 };
}

// Admin-only view of the config: never includes the key.
const publicConfig = (c) => ({
  configured: c.configured, provider: c.provider || '', from: c.from || '', missing: c.missing
});

function emailContent({ subject, message, link, unsubscribeUrl }) {
  const text = ['Hi,', '', message, ...(link ? ['', link] : []),
    '', '— Stacklivo Solution', '',
    'You are receiving this because you subscribed on our website.',
    'Unsubscribe: ' + unsubscribeUrl].join('\n');
  const html = '<!DOCTYPE html><html><body style="margin:0;background:#eef4ff;' +
    'font-family:Arial,Helvetica,sans-serif;color:#0f1f4b">' +
    '<div style="max-width:560px;margin:24px auto;background:#ffffff;border-radius:16px;padding:28px">' +
    '<p style="margin:0 0 4px;font-weight:bold;color:#0b5ce5">Stacklivo Solution</p>' +
    '<h1 style="font-size:20px;margin:0 0 16px">' + escapeHtml(subject) + '</h1>' +
    '<p style="margin:0 0 16px;line-height:1.6">' +
      escapeHtml(message).replace(/\n/g, '<br>') + '</p>' +
    (link ? '<p style="margin:0 0 20px"><a href="' + escapeHtml(link) +
      '" style="display:inline-block;background:#0b5ce5;color:#ffffff;text-decoration:none;' +
      'padding:11px 20px;border-radius:10px;font-weight:bold">Open link</a></p>' : '') +
    '<hr style="border:none;border-top:1px solid #dbe4f5;margin:20px 0 12px">' +
    '<p style="font-size:12px;color:#64748b;line-height:1.6;margin:0">' +
    'You are receiving this because you subscribed on our website. ' +
    '<a href="' + escapeHtml(unsubscribeUrl) + '" style="color:#0b5ce5">Unsubscribe</a></p>' +
    '</div></body></html>';
  return { text, html };
}

async function sendOne(config, recipient, content, subject, unsubscribeUrl, fetchImpl) {
  const doFetch = fetchImpl || fetch;
  // Account emails (password reset) pass no unsubscribe URL and must not
  // carry list headers; subscriber emails always pass one.
  const headers = unsubscribeUrl ? {
    'List-Unsubscribe': '<' + unsubscribeUrl + '>',
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click'
  } : {};
  let res;
  if (config.provider === 'resend') {
    res = await doFetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + config.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: config.fromName + ' <' + config.from + '>',
        to: [recipient.email], subject,
        html: content.html, text: content.text, headers
      })
    });
  } else {
    res = await doFetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': config.key, 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { email: config.from, name: config.fromName },
        to: [{ email: recipient.email }],
        subject, htmlContent: content.html, textContent: content.text, headers
      })
    });
  }
  if (!res.ok) throw new Error(config.provider + ' returned HTTP ' + res.status);
}

// One welcome email for a new or returning subscriber, through the same
// Brevo/Resend setup and unsubscribe link as admin notifications.
// Best effort only: returns false instead of throwing, so a missing
// email service or a provider problem can never break subscribing, and
// nothing about the keys, config or provider is shown to the visitor.
async function sendWelcomeEmail(subscriber) {
  const config = mailConfig();
  if (!config.configured) return false;
  const subject = 'Welcome to Stacklivo Solution';
  const message = 'Thank you for subscribing to Stacklivo Solution.\n\n' +
    'You will now receive our updates and notifications by email. ' +
    'If you did not subscribe, you can unsubscribe with the link below.';
  const unsubscribeUrl = config.siteUrl + '/api/email/unsubscribe?token=' +
    encodeURIComponent(subscriber.unsubscribe_token);
  try {
    await Promise.race([
      sendOne(config, subscriber,
        emailContent({ subject, message, link: config.siteUrl, unsubscribeUrl }),
        subject, unsubscribeUrl),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('welcome email timed out')), 8000).unref())
    ]);
    return true;
  } catch (err) {
    console.error('Welcome Email Error:', err.message); // server log only, no keys
    return false;
  }
}

function csvCell(v) {
  let s = String(v == null ? '' : v);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}

function filterSubscribers(rows, q, status) {
  const needle = clean(q, 120).toLowerCase();
  return rows.filter((r) =>
    (!['active', 'unsubscribed'].includes(status) || r.status === status) &&
    (!needle || (r.email + ' ' + r.source_page).toLowerCase().includes(needle)));
}

function subscriberStats(rows) {
  const active = rows.filter((r) => r.status === 'active').length;
  return { total: rows.length, active, unsubscribed: rows.length - active };
}

const publicRow = (r) => ({
  id: Number(r.id), email: r.email, status: r.status,
  sourcePage: r.source_page || '',
  createdAt: Number(r.created_at), updatedAt: Number(r.updated_at)
});

function registerEmail(app, deps) {
  const { pool, initDB, requireAdmin, adminLimiter, rateLimit } = deps;
  const subscribeLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, max: 15,
    message: { error: 'Too many subscribe attempts. Please try again later.' }
  });
  const push = createPush({ pool, initDB });
  push.registerRoutes(app, rateLimit);
  const loadSubscribers = async () => {
    await initDB();
    const [rows] = await pool.query('SELECT id,email,status,source_page,consent_at,created_at,updated_at,unsubscribed_at FROM email_subscribers ORDER BY created_at DESC LIMIT 1000');
    return rows;
  };

  // Email only: pressing Subscribe in the footer is the consent.
  app.post('/api/subscribe', subscribeLimiter, async (req, res) => {
    try {
      const b = req.body || {};
      if (clean(b.website, 200)) return res.json({ success: true }); // honeypot: save nothing
      const email = clean(b.email, 254).toLowerCase();
      const page = PUBLIC_PAGES.has(clean(b.sourcePage, 120)) ? clean(b.sourcePage, 120) : '/';
      if (!validEmail(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });

      await initDB();
      const now = Date.now();
      const [existing] = await pool.query('SELECT * FROM email_subscribers WHERE email = ?', [email]);
      let welcomeFor = null; // only a new or returning subscriber gets one
      if (existing.length) {
        const wasActive = existing[0].status === 'active';
        await pool.query(
          `UPDATE email_subscribers SET status = 'active', source_page = ?,
           consent_at = ?, updated_at = ?, unsubscribed_at = NULL WHERE email = ?`,
          [page, now, now, email]);
        if (!wasActive) welcomeFor = existing[0];
      } else {
        const token = crypto.randomBytes(32).toString('base64url');
        await pool.query(
          `INSERT INTO email_subscribers
           (email, status, source_page, unsubscribe_token, consent_at, created_at, updated_at)
           VALUES (?, 'active', ?, ?, ?, ?, ?)`,
          [email, page, token, now, now, now]);
        welcomeFor = { email, unsubscribe_token: token };
      }
      // Saved first. The welcome email is best effort, and the reply below
      // only says they subscribed, never that an email was sent.
      if (welcomeFor) await sendWelcomeEmail(welcomeFor);
      res.json({ success: true, message: 'Subscribed successfully. Thank you for joining!' });
    } catch (err) {
      console.error('Subscribe Error:', err.message);
      res.status(500).json({ error: 'Subscribing failed right now. Please try again later.' });
    }
  });

  const unsubscribePage = (res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.type('html').send('<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>Unsubscribed — Stacklivo Solution</title></head>' +
      '<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#060d20;' +
      'color:#f1f5f9;font-family:Arial,Helvetica,sans-serif;padding:20px">' +
      '<main style="max-width:420px;background:#0d1836;border-radius:16px;padding:30px;text-align:center">' +
      '<h1 style="font-size:22px;margin:0 0 12px">You are unsubscribed</h1>' +
      '<p style="color:#94a3b8;line-height:1.6">You will not receive more notification emails ' +
      'from Stacklivo Solution. You can subscribe again any time from our website.</p>' +
      '<p><a href="/" style="color:#38bdf8">Back to the website</a></p></main></body></html>');
  };
  const unsubscribe = async (req, res) => {
    try {
      const token = clean(req.query.token || (req.body || {}).token, 100);
      if (/^[A-Za-z0-9_-]{30,100}$/.test(token)) {
        await initDB();
        const now = Date.now();
        const [people] = await pool.query(
          'SELECT * FROM email_subscribers WHERE unsubscribe_token = ?', [token]);
        await pool.query(
          `UPDATE email_subscribers SET status = 'unsubscribed', unsubscribed_at = ?, updated_at = ?
           WHERE unsubscribe_token = ?`, [now, now, token]);
        if (people.length) await push.removeForEmail(people[0].email); // banners stop too
      }
    } catch (err) {
      console.error('Unsubscribe Error:', err.message);
      return res.status(500).type('html').send('<!DOCTYPE html><html lang="en"><body ' +
        'style="font-family:Arial,sans-serif;padding:30px"><h1>Please try again</h1>' +
        '<p>Unsubscribing failed right now. Please open this link again in a few minutes.</p></body></html>');
    }
    unsubscribePage(res); // same page for every token: reveals nothing
  };
  app.get('/api/email/unsubscribe', unsubscribe);
  app.post('/api/email/unsubscribe', unsubscribe);

  app.get('/api/admin/subscribers', adminLimiter, requireAdmin, async (req, res) => {
    try {
      const rows = await loadSubscribers();
      const [campaigns] = await pool.query(
        'SELECT * FROM email_campaigns ORDER BY created_at DESC LIMIT 20');
      const activeEmails = new Set(rows.filter((r) => r.status === 'active').map((r) => r.email));
      const pushDevices = push.activeDevices(await push.loadDevices(), activeEmails).length;
      res.json({
        subscribers: filterSubscribers(rows, req.query.q, req.query.status).map(publicRow),
        stats: subscriberStats(rows),
        email: publicConfig(mailConfig()),
        pushDevices,
        campaigns: campaigns.map((c) => ({
          id: Number(c.id), createdAt: Number(c.created_at),
          subject: c.subject, link: c.link || '', provider: c.provider,
          recipients: Number(c.recipient_count), sent: Number(c.sent_count),
          failed: Number(c.failed_count),
          pushDevices: Number(c.push_recipient_count) || 0,
          pushSent: Number(c.push_sent_count) || 0,
          pushFailed: Number(c.push_failed_count) || 0,
          failures: (() => { try { return JSON.parse(c.failures || '[]'); } catch { return []; } })()
        }))
      });
    } catch (err) {
      console.error('Admin Subscribers Error:', err.message);
      res.status(500).json({ error: 'Subscribers could not be loaded.' });
    }
  });

  app.get('/api/admin/subscribers.csv', adminLimiter, requireAdmin, async (req, res) => {
    try {
      const rows = filterSubscribers(await loadSubscribers(), req.query.q, req.query.status);
      const lines = [['email', 'status', 'source_page', 'subscribed_at'].join(',')]
        .concat(rows.map((r) => [r.email, r.status, r.source_page,
          new Date(Number(r.created_at)).toISOString()].map(csvCell).join(',')));
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="stacklivo-subscribers.csv"');
      res.send(lines.join('\r\n'));
    } catch (err) {
      console.error('Subscribers CSV Error:', err.message);
      res.status(500).json({ error: 'Subscribers could not be exported.' });
    }
  });

  app.delete('/api/admin/subscribers/:id', adminLimiter, requireAdmin, async (req, res) => {
    try {
      await initDB();
      const [people] = await pool.query(
        'SELECT * FROM email_subscribers WHERE id = ?', [Number(req.params.id)]);
      await pool.query('DELETE FROM email_subscribers WHERE id = ?', [Number(req.params.id)]);
      if (people.length) await push.removeForEmail(people[0].email);
      res.json({ success: true });
    } catch (err) {
      console.error('Admin Delete Subscriber Error:', err.message);
      res.status(500).json({ error: 'The subscriber could not be deleted.' });
    }
  });

  // Automatic update notification (announcement/project/job). Dedupe log:
  // one event_key can only send once; edits/retries return duplicate:true.
  // If email is not configured yet the event is honestly queued in the log
  // (status queued_email) and push still goes out; after Brevo/Resend is
  // added, saving/activating again sends only the queued email, no repeat push.
  async function notifySubscribers({ eventKey, subject, message, link, req } = {}) {
    const key = clean(eventKey, 160);
    subject = clean(subject, 150);
    message = typeof message === 'string' ? message.trim().slice(0, 5000) : '';
    if (!key || !subject || !message) return { skipped: true, reason: 'missing-fields' };
    const config = mailConfig();
    const base = config.siteUrl || 'https://stacklivo-website.vercel.app';
    let absLink = '';
    if (link) {
      const raw = clean(link, 500);
      absLink = /^https?:\/\//i.test(raw) ? (safeLink(raw) || '') :
        (/^\/[A-Za-z0-9._~!$&'()*+,;=:@%/-]*$/.test(raw) ? base + raw : '');
    }
    if (!absLink) absLink = base;
    await initDB();
    const now = Date.now();
    let emailOnlyRetry = false;
    try {
      await pool.query(
        `INSERT INTO subscriber_notifications
         (event_key,status,created_at,updated_at,subject,message,link,provider)
         VALUES (?,'sending',?,?,?,?,?,?)`,
        [key, now, now, subject, message, absLink, config.configured ? config.provider : 'queued']);
    } catch (err) {
      if (err.code !== 'ER_DUP_ENTRY') throw err;
      const [[old]] = await pool.query(
        'SELECT * FROM subscriber_notifications WHERE event_key = ?', [key]);
      if (!old || old.status !== 'queued_email' || !config.configured || Number(old.sent_count) > 0) {
        return { duplicate: true, status: old ? old.status : 'unknown' };
      }
      emailOnlyRetry = true;
      await pool.query(
        "UPDATE subscriber_notifications SET status='sending', provider=?, updated_at=? WHERE event_key=?",
        [config.provider, now, key]);
    }
    try {
      const rows = await loadSubscribers();
      const active = rows.filter((r) => r.status === 'active');
      const devices = emailOnlyRetry ? [] : push.activeDevices(
        await push.loadDevices(), new Set(active.map((r) => r.email)));
      const recipients = config.configured ? active.slice(0, MAX_RECIPIENTS) : [];
      const failures = []; let sent = 0;
      for (let i = 0; i < recipients.length; i += 5) {
        const batch = recipients.slice(i, i + 5);
        const results = await Promise.allSettled(batch.map(async (r) => {
          const unsubscribeUrl = config.siteUrl + '/api/email/unsubscribe?token=' +
            encodeURIComponent(r.unsubscribe_token);
          await sendOne(config, r,
            emailContent({ subject, message, link: absLink, unsubscribeUrl }),
            subject, unsubscribeUrl);
        }));
        results.forEach((result, j) => {
          if (result.status === 'fulfilled') sent++;
          else failures.push({ email: batch[j].email,
            error: clean(result.reason && result.reason.message, 160) });
        });
        if (i + 5 < recipients.length) await new Promise((r) => setTimeout(r, 300));
      }
      const pushResult = emailOnlyRetry
        ? { devices: 0, sent: 0, failed: 0 }
        : await push.sendToDevices(devices, { title: subject, body: message, link: absLink }, req);
      const status = config.configured ? 'sent' : 'queued_email';
      await pool.query(
        `UPDATE subscriber_notifications SET status=?, updated_at=?, provider=?,
         recipient_count=?, sent_count=?, failed_count=?, failures=?,
         push_recipient_count=push_recipient_count+?,
         push_sent_count=push_sent_count+?, push_failed_count=push_failed_count+?
         WHERE event_key=?`,
        [status, Date.now(), config.configured ? config.provider : 'queued (email not set up)',
         recipients.length, sent, failures.length, JSON.stringify(failures.slice(0, 100)),
         pushResult.devices, pushResult.sent, pushResult.failed, key]);
      await pool.query(
        `INSERT INTO email_campaigns
         (created_at, subject, message, link, provider, recipient_count, sent_count,
          failed_count, failures, push_recipient_count, push_sent_count, push_failed_count)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [Date.now(), subject, message, absLink,
         config.configured ? config.provider : 'queued (email not set up)',
         recipients.length, sent, failures.length, JSON.stringify(failures.slice(0, 100)),
         pushResult.devices, pushResult.sent, pushResult.failed]);
      return { success: true, status, emailConfigured: config.configured,
        missing: config.missing, recipients: recipients.length, sent,
        failed: failures.length, push: pushResult };
    } catch (err) {
      await pool.query(
        "UPDATE subscriber_notifications SET status='failed', updated_at=? WHERE event_key=?",
        [Date.now(), key]).catch(() => {});
      throw err;
    }
  }

  app.post('/api/admin/subscribers/send', adminLimiter, requireAdmin, async (req, res) => {
    try {
      const b = req.body || {};
      const subject = clean(b.subject, 150);
      const message = typeof b.message === 'string'
        ? b.message.replace(/[\0-\x08\x0b\x0c\x0e-\x1f\x7f]/g, ' ').trim().slice(0, 5000) : '';
      const link = safeLink(b.link);
      if (!subject || !message) return res.status(400).json({ error: 'Subject and message are both required.' });
      if (link === null) return res.status(400).json({ error: 'The link must be a full http or https address.' });

      // Email and push banners are independent: push still goes out with
      // no Brevo/Resend key, and email still goes out with no devices.
      const config = mailConfig();
      const rows = await loadSubscribers();
      const active = rows.filter((r) => r.status === 'active');
      const devices = push.activeDevices(await push.loadDevices(),
        new Set(active.map((r) => r.email)));
      const recipients = config.configured ? active : [];
      if (!config.configured && !devices.length) {
        return res.status(503).json({
          error: 'Email sending is not set up yet and no device has turned notifications on. ' +
            'Missing in .env: ' + config.missing.join(', ') +
            '. See EMAIL-SETUP.md. Subscribing still works.'
        });
      }
      if (!recipients.length && !devices.length) {
        return res.status(400).json({ error: 'There are no active subscribers yet.' });
      }
      if (recipients.length > MAX_RECIPIENTS || devices.length > MAX_RECIPIENTS) {
        return res.status(400).json({
          error: 'This would reach ' + recipients.length + ' emails and ' + devices.length +
            ' devices; the safe limit per send is ' + MAX_RECIPIENTS + '.'
        });
      }

      const failures = [];
      let sent = 0;
      for (let i = 0; i < recipients.length; i += 5) { // small batches, gentle on provider limits
        const batch = recipients.slice(i, i + 5);
        const results = await Promise.allSettled(batch.map(async (r) => {
          const unsubscribeUrl = config.siteUrl + '/api/email/unsubscribe?token=' +
            encodeURIComponent(r.unsubscribe_token);
          await sendOne(config, r,
            emailContent({ subject, message, link, unsubscribeUrl }),
            subject, unsubscribeUrl);
        }));
        results.forEach((result, j) => {
          if (result.status === 'fulfilled') sent++;
          else failures.push({ email: batch[j].email, error: clean(result.reason && result.reason.message, 160) });
        });
        if (i + 5 < recipients.length) await new Promise((r) => setTimeout(r, 300));
      }

      const pushResult = await push.sendToDevices(devices,
        { title: subject, body: message, link }, req);

      await pool.query(
        `INSERT INTO email_campaigns
         (created_at, subject, message, link, provider,
          recipient_count, sent_count, failed_count, failures,
          push_recipient_count, push_sent_count, push_failed_count)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [Date.now(), subject, message, link,
         config.configured ? config.provider : 'push only',
         recipients.length, sent, failures.length, JSON.stringify(failures.slice(0, 100)),
         pushResult.devices, pushResult.sent, pushResult.failed]);
      res.json({
        success: true, emailConfigured: config.configured,
        recipients: recipients.length, sent, failed: failures.length,
        failures: failures.slice(0, 20), push: pushResult
      });
    } catch (err) {
      console.error('Admin Send Email Error:', err.message);
      res.status(500).json({ error: 'The email could not be sent. Check the database and email service, then try again.' });
    }
  });
  return { notifySubscribers };
}

module.exports = {
  registerEmail, mailConfig, sendOne, sendWelcomeEmail, emailContent,
  filterSubscribers, subscriberStats
};
