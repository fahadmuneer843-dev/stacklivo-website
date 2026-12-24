'use strict';
// Real browser push notifications (the banner on top of a phone or PC),
// alongside email. A visitor who subscribes in the footer can tap
// "Enable notifications"; only then, and only if they tap Allow, is their
// device saved here, linked to their subscriber email. No account.
//
// VAPID keys need no manual setup: they are generated once and kept in
// MySQL (private key server-side only, never sent to a browser), unless
// VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY in .env override them.
// Push needs a live HTTPS website (localhost works for testing).
// web-push v4 is ESM-only: a top-level require() crashes the whole
// server on Vercel (ERR_REQUIRE_ESM, every API 500). Load it lazily
// with dynamic import(), cached; if it fails, push alone is off and
// the rest of the site keeps working.
let webPushPromise = null;
function loadWebPush() {
  if (!webPushPromise) {
    webPushPromise = import('web-push')
      .then((m) => m.default || m)
      .catch((err) => { webPushPromise = null; throw err; });
  }
  return webPushPromise;
}

const clean = (v, max) =>
  typeof v === 'string' ? v.replace(/[\0-\x1f\x7f]/g, ' ').trim().slice(0, max) : '';
const validEmail = (v) =>
  typeof v === 'string' && v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

// A push endpoint is an https URL on the browser maker's push service,
// and the keys are short base64url strings. Anything else is refused.
function validSubscription(s) {
  if (!s || typeof s !== 'object') return null;
  const endpoint = clean(s.endpoint, 700);
  const keys = s.keys || {};
  const p256dh = clean(keys.p256dh, 200);
  const auth = clean(keys.auth, 100);
  try {
    const u = new URL(endpoint);
    if (u.protocol !== 'https:') return null;
    // Only real browser push services — never an arbitrary https URL,
    // so a stored endpoint cannot make the server call internal/other hosts.
    const host = u.hostname.toLowerCase();
    const okHost = host === 'fcm.googleapis.com' ||
      host === 'updates.push.services.mozilla.com' ||
      host === 'web.push.apple.com' ||
      host.endsWith('.notify.windows.com') ||
      host.endsWith('.push.apple.com');
    if (!okHost) return null;
  } catch { return null; }
  if (!/^[A-Za-z0-9_-]{40,200}$/.test(p256dh)) return null;
  if (!/^[A-Za-z0-9_-]{10,100}$/.test(auth)) return null;
  return { endpoint, p256dh, auth };
}

function createPush(deps) {
  const { pool, initDB } = deps;
  let cachedKeys = null;

  // Subject tells push services who is sending: .env first, then the
  // live site address, then the sender email, then this request's host.
  function subject(req) {
    const e = process.env;
    const given = clean(e.VAPID_SUBJECT, 300);
    if (/^(https:\/\/|mailto:)/.test(given)) return given;
    try {
      const u = new URL(clean(e.SITE_URL, 300));
      if (u.protocol === 'https:') return u.origin;
    } catch { /* not set */ }
    const from = clean(e.EMAIL_FROM, 254).toLowerCase();
    if (validEmail(from)) return 'mailto:' + from;
    const host = clean(req && req.headers && req.headers.host, 200);
    return 'https://' + (host || 'localhost');
  }

  async function vapidKeys() {
    const envPublic = clean(process.env.VAPID_PUBLIC_KEY, 200);
    const envPrivate = clean(process.env.VAPID_PRIVATE_KEY, 200);
    if (envPublic && envPrivate) return { publicKey: envPublic, privateKey: envPrivate };
    if (cachedKeys) return cachedKeys;
    await initDB();
    const [rows] = await pool.query('SELECT * FROM push_vapid_keys WHERE id = 1');
    if (rows.length) {
      cachedKeys = { publicKey: rows[0].public_key, privateKey: rows[0].private_key };
      return cachedKeys;
    }
    const webPush = await loadWebPush();
    const keys = webPush.generateVAPIDKeys();
    // INSERT IGNORE + re-read: two servers starting together keep one pair.
    await pool.query(
      'INSERT IGNORE INTO push_vapid_keys (id, public_key, private_key, created_at) VALUES (1, ?, ?, ?)',
      [keys.publicKey, keys.privateKey, Date.now()]);
    const [saved] = await pool.query('SELECT * FROM push_vapid_keys WHERE id = 1');
    cachedKeys = saved.length
      ? { publicKey: saved[0].public_key, privateKey: saved[0].private_key }
      : keys;
    return cachedKeys;
  }

  const loadDevices = async () => {
    await initDB();
    const [rows] = await pool.query(
      'SELECT * FROM push_subscriptions ORDER BY created_at DESC LIMIT 10000');
    return rows;
  };
  // Only devices of people who are still active email subscribers.
  const activeDevices = (devices, activeEmails) =>
    devices.filter((d) => activeEmails.has(d.email));

  async function removeForEmail(email) {
    await pool.query('DELETE FROM push_subscriptions WHERE email = ?', [email]);
  }

  function registerRoutes(app, rateLimit) {
    const limiter = rateLimit({
      windowMs: 15 * 60 * 1000, max: 30,
      message: { error: 'Too many notification requests. Please try again later.' }
    });

    app.get('/api/push/public-key', limiter, async (req, res) => {
      try {
        const keys = await vapidKeys();
        res.json({ publicKey: keys.publicKey }); // public key only, ever
      } catch (err) {
        console.error('Push Public Key Error:', err.message);
        res.status(500).json({ error: 'Notifications are not available right now.' });
      }
    });

    app.post('/api/push/subscribe', limiter, async (req, res) => {
      try {
        const b = req.body || {};
        if (clean(b.website, 200)) return res.json({ success: true }); // honeypot
        const email = clean(b.email, 254).toLowerCase();
        const sub = validSubscription(b.subscription);
        if (!validEmail(email) || !sub) {
          return res.status(400).json({ error: 'This notification subscription is not valid.' });
        }
        await initDB();
        const [people] = await pool.query(
          'SELECT * FROM email_subscribers WHERE email = ?', [email]);
        if (!people.length || people[0].status !== 'active') {
          return res.status(400).json({ error: 'Please subscribe with this email first.' });
        }
        const now = Date.now();
        const [existing] = await pool.query(
          'SELECT * FROM push_subscriptions WHERE endpoint = ?', [sub.endpoint]);
        if (existing.length) {
          await pool.query(
            `UPDATE push_subscriptions SET email = ?, p256dh = ?, auth = ?, updated_at = ?
             WHERE endpoint = ?`,
            [email, sub.p256dh, sub.auth, now, sub.endpoint]);
        } else {
          await pool.query(
            `INSERT INTO push_subscriptions
             (endpoint, email, p256dh, auth, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [sub.endpoint, email, sub.p256dh, sub.auth, now, now]);
        }
        res.json({ success: true });
      } catch (err) {
        console.error('Push Subscribe Error:', err.message);
        res.status(500).json({ error: 'Notifications could not be turned on right now.' });
      }
    });
  }

  // Send one banner to every given device. Dead devices (404/410: the
  // browser threw the subscription away) are deleted, not retried forever.
  async function sendToDevices(devices, content, req) {
    const result = { devices: devices.length, sent: 0, failed: 0, removed: 0 };
    if (!devices.length) return result;
    let webPush;
    try { webPush = await loadWebPush(); }
    catch (err) {
      console.error('Push unavailable:', err.message);
      return { devices: devices.length, sent: 0, failed: devices.length, removed: 0 };
    }
    const keys = await vapidKeys();
    const payload = JSON.stringify({
      title: clean(content.title, 120) || 'Stacklivo Solution',
      body: clean(content.body, 300),
      link: clean(content.link, 500),
      icon: '/logo-192.png'
    });
    for (let i = 0; i < devices.length; i += 10) {
      const batch = devices.slice(i, i + 10);
      const results = await Promise.allSettled(batch.map((d) =>
        webPush.sendNotification(
          { endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } },
          payload,
          { vapidDetails: { subject: subject(req), publicKey: keys.publicKey, privateKey: keys.privateKey },
            TTL: 24 * 60 * 60, timeout: 10000 })));
      for (let j = 0; j < results.length; j++) {
        if (results[j].status === 'fulfilled') { result.sent++; continue; }
        const code = results[j].reason && results[j].reason.statusCode;
        if (code === 404 || code === 410) {
          result.removed++;
          try {
            await pool.query('DELETE FROM push_subscriptions WHERE endpoint = ?', [batch[j].endpoint]);
          } catch { /* cleanup must not stop the send */ }
        } else {
          result.failed++;
          console.error('Push Send Error:', code || (results[j].reason && results[j].reason.message));
        }
      }
    }
    return result;
  }

  return { registerRoutes, loadDevices, activeDevices, removeForEmail, sendToDevices, vapidKeys };
}

module.exports = { createPush, validSubscription };
