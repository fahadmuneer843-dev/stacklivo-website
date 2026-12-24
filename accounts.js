'use strict';
// Stacklivo user accounts: signup, login, logout, forgot/reset password,
// account page data, and the admin Users tab.
//
// Security rules (never break these):
// - Passwords are stored ONLY as scrypt hashes with a random salt.
//   Plain passwords and hashes are never returned by any API, never shown
//   in the admin panel, and never included in the backup export.
// - The session cookie is HttpOnly + SameSite=Lax (+ Secure on HTTPS) and
//   carries an HMAC signature plus the user's token_version, so disabling,
//   deleting, or resetting the password kills existing sessions at once.
// - Every state-changing request needs the x-stacklivo-user header and a
//   same-host Origin (CSRF), and auth endpoints are rate limited.
// - Forgot password always answers the same generic message, and the
//   reset token is stored only as a SHA-256 hash with a 1-hour expiry.
const crypto = require('crypto');
const { mailConfig, sendOne } = require('./email-subscribe');

const USER_COOKIE = 'stacklivo_user_session';
const USER_SESSION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const RESET_MS = 60 * 60 * 1000; // 1 hour
// Bump this when terms.html / privacy.html change. Signup must send this
// exact version with consent ticked; the accepted version + date are stored.
const CONSENT_VERSION = '2026-12-24-v1';

const clean = (v, max) =>
  typeof v === 'string' ? v.replace(/[\0-\x1f\x7f]/g, ' ').trim().slice(0, max) : '';
const validEmail = (v) =>
  typeof v === 'string' && v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
const validPhone = (v) => {
  const digits = String(v || '').replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
};
const validPassword = (v) => typeof v === 'string' && v.length >= 8 && v.length <= 128;

// --- Password hashing (scrypt, random salt, constant-time verify) ---
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };
function hashPassword(password) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16);
    crypto.scrypt(password, salt, SCRYPT.keylen, SCRYPT, (err, key) => {
      if (err) return reject(err);
      resolve(
        ['scrypt', SCRYPT.N, SCRYPT.r, SCRYPT.p,
          salt.toString('base64url'), key.toString('base64url')].join('$')
      );
    });
  });
}
function verifyPassword(password, stored) {
  return new Promise((resolve) => {
    const parts = String(stored || '').split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') return resolve(false);
    const [, n, r, p, saltB64, keyB64] = parts;
    let salt, expected;
    try {
      salt = Buffer.from(saltB64, 'base64url');
      expected = Buffer.from(keyB64, 'base64url');
    } catch { return resolve(false); }
    if (!salt.length || !expected.length) return resolve(false);
    crypto.scrypt(
      String(password || ''), salt, expected.length,
      { N: Number(n) || SCRYPT.N, r: Number(r) || SCRYPT.r, p: Number(p) || SCRYPT.p },
      (err, key) => {
        if (err) return resolve(false);
        resolve(key.length === expected.length && crypto.timingSafeEqual(key, expected));
      }
    );
  });
}
// Verified against when the email does not exist, so login timing does
// not reveal whether an account exists.
let dummyHashPromise = null;
const dummyHash = () => (dummyHashPromise ||= hashPassword(crypto.randomBytes(24).toString('hex')));

const sha256 = (v) => crypto.createHash('sha256').update(String(v)).digest('hex');
const safeEqual = (a, b) =>
  crypto.timingSafeEqual(
    crypto.createHash('sha256').update(String(a)).digest(),
    crypto.createHash('sha256').update(String(b)).digest()
  );

// --- Session token: userId.expiry.tokenVersion.nonce.signature ---
function signUserSession(secret, userId, tokenVersion, expiry) {
  const nonce = crypto.randomBytes(12).toString('base64url');
  const payload = `${userId}.${expiry}.${tokenVersion}.${nonce}`;
  const sig = crypto.createHmac('sha256', secret).update('user:' + payload).digest('base64url');
  return `${payload}.${sig}`;
}
function parseUserSession(secret, token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 5) return null;
  const [userId, expiry, tokenVersion, nonce, sig] = parts;
  if (!/^\d+$/.test(userId) || !/^\d+$/.test(tokenVersion)) return null;
  if (!Number(expiry) || Number(expiry) <= Date.now()) return null;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`user:${userId}.${expiry}.${tokenVersion}.${nonce}`)
    .digest('base64url');
  if (!safeEqual(sig, expected)) return null;
  return { userId: Number(userId), tokenVersion: Number(tokenVersion) };
}

// Safe public/admin view of a user: never includes password or hash.
const publicUser = (r) => ({
  id: Number(r.id),
  name: r.name || '',
  email: r.email || '',
  phone: r.phone || '',
  status: r.status === 'disabled' ? 'disabled' : 'active',
  joinedAt: Number(r.created_at || 0),
  lastLoginAt: r.last_login_at ? Number(r.last_login_at) : null,
  consentAt: r.terms_consent_at ? Number(r.terms_consent_at) : null,
  termsVersion: r.terms_version || ''
});

function validateSignup(body) {
  const b = body || {};
  const name = clean(b.name, 100);
  const email = clean(b.email, 254).toLowerCase();
  const phone = clean(b.phone, 30);
  if (name.length < 2) return { error: 'Please enter your full name.' };
  if (!validEmail(email)) return { error: 'Please enter a valid email address.' };
  if (!validPhone(phone)) return { error: 'Please enter a valid phone or WhatsApp number.' };
  if (!validPassword(b.password))
    return { error: 'Password must be at least 8 characters long.' };
  // One required tick: Terms + Privacy Policy + email updates consent.
  if (b.consent !== true || b.consentVersion !== CONSENT_VERSION)
    return { error: 'Please tick the box to agree to the Terms of Service, Privacy Policy and email updates.' };
  return { name, email, phone, password: b.password, consentVersion: CONSENT_VERSION };
}

const USERS_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(254) NOT NULL UNIQUE,
    phone VARCHAR(30) DEFAULT '',
    password_hash VARCHAR(255) NOT NULL,
    status VARCHAR(20) DEFAULT 'active',
    token_version INT DEFAULT 1,
    reset_token_hash VARCHAR(64) NULL,
    reset_expires_at BIGINT NULL,
    last_login_at BIGINT NULL,
    terms_consent_at BIGINT NULL,
    terms_version VARCHAR(40) DEFAULT '',
    marketing_consent_at BIGINT NULL,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    INDEX idx_users_status (status)
  )`;

function registerAccounts(app, deps) {
  const { pool, initDB, requireAdmin, adminLimiter, rateLimit, secret, isHttps } = deps;
  const sessionSecret = secret || process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || 'stacklivo-user-secret';

  const cookiesOf = (req) =>
    Object.fromEntries(
      String(req.headers.cookie || '')
        .split(';').map((x) => x.trim()).filter(Boolean)
        .map((x) => {
          const i = x.indexOf('=');
          if (i < 0) return [x, ''];
          try { return [x.slice(0, i), decodeURIComponent(x.slice(i + 1))]; }
          catch { return [x.slice(0, i), '']; }
        })
    );

  // CSRF: custom header (a cross-site form cannot set it) + same-host Origin.
  const csrfOk = (req) => {
    if (req.headers['x-stacklivo-user'] !== '1') return false;
    const origin = req.headers.origin;
    if (!origin) return true;
    try { return new URL(origin).host === req.headers.host; }
    catch { return false; }
  };
  const requireCsrf = (req, res, next) =>
    csrfOk(req) ? next() : res.status(403).json({ error: 'This request is not allowed.' });

  const setUserCookie = (req, res, token, maxAgeSec) =>
    res.setHeader(
      'Set-Cookie',
      `${USER_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSec}${
        isHttps(req) ? '; Secure' : ''
      }`
    );
  const startSession = (req, res, user) =>
    setUserCookie(
      req, res,
      signUserSession(sessionSecret, user.id, user.token_version || 1, Date.now() + USER_SESSION_MS),
      USER_SESSION_MS / 1000
    );

  // Loads the logged-in user from the cookie; disabled/deleted users and
  // stale token versions (after disable/reset) are rejected.
  async function currentUser(req) {
    const parsed = parseUserSession(sessionSecret, cookiesOf(req)[USER_COOKIE]);
    if (!parsed) return null;
    await initDB();
    const [[user]] = await pool.query(
      'SELECT id, name, email, phone, status, token_version, last_login_at, terms_consent_at, terms_version, created_at FROM users WHERE id = ?',
      [parsed.userId]
    );
    if (!user || user.status === 'disabled') return null;
    if (Number(user.token_version || 1) !== parsed.tokenVersion) return null;
    return user;
  }

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, max: 20,
    message: { error: 'Too many attempts. Please try again later.' }
  });
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, max: 10,
    message: { error: 'Too many login attempts. Please try again later.' }
  });
  const forgotLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, max: 5,
    message: { error: 'Too many requests. Please try again later.' }
  });

  // The signup consent tick includes email updates, so the new user is
  // added to the subscribers list. Never blocks signup.
  async function subscribeUser(email) {
    const now = Date.now();
    const token = crypto.randomBytes(24).toString('base64url');
    await pool.query(
      `INSERT INTO email_subscribers
         (email, status, source_page, unsubscribe_token, consent_at, created_at, updated_at, unsubscribed_at)
       VALUES (?, 'active', '/account.html', ?, ?, ?, ?, NULL)
       ON DUPLICATE KEY UPDATE status = 'active', consent_at = VALUES(consent_at),
         updated_at = VALUES(updated_at), unsubscribed_at = NULL`,
      [email, token, now, now, now]
    );
  }

  app.post('/api/auth/signup', authLimiter, requireCsrf, async (req, res) => {
    try {
      const v = validateSignup(req.body);
      if (v.error) return res.status(400).json({ error: v.error });
      await initDB();
      const [[existing]] = await pool.query('SELECT id FROM users WHERE email = ?', [v.email]);
      if (existing)
        return res.status(409).json({ error: 'An account with this email already exists. Please log in.' });
      const passwordHash = await hashPassword(v.password);
      const now = Date.now();
      let result;
      try {
        [result] = await pool.query(
          `INSERT INTO users (name, email, phone, password_hash, status, token_version, last_login_at,
             terms_consent_at, terms_version, marketing_consent_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'active', 1, ?, ?, ?, ?, ?, ?)`,
          [v.name, v.email, v.phone, passwordHash, now, now, v.consentVersion, now, now, now]
        );
      } catch (err) {
        if (err && (err.code === 'ER_DUP_ENTRY' || /duplicate/i.test(err.message || '')))
          return res.status(409).json({ error: 'An account with this email already exists. Please log in.' });
        throw err;
      }
      const user = { id: result.insertId, name: v.name, email: v.email, phone: v.phone,
        status: 'active', token_version: 1, created_at: now, last_login_at: now,
        terms_consent_at: now, terms_version: v.consentVersion };
      try { await subscribeUser(v.email); }
      catch (err) { console.error('Account auto-subscribe:', err.message); }
      startSession(req, res, user);
      res.setHeader('Cache-Control', 'no-store');
      res.status(201).json({ success: true, user: publicUser(user) });
    } catch (err) {
      console.error('Signup Error:', err.message);
      res.status(500).json({ error: 'Your account could not be created. Please try again.' });
    }
  });

  app.post('/api/auth/login', loginLimiter, requireCsrf, async (req, res) => {
    try {
      const email = clean((req.body || {}).email, 254).toLowerCase();
      const password = (req.body || {}).password;
      if (!validEmail(email) || typeof password !== 'string' || password.length > 128)
        return res.status(401).json({ error: 'Incorrect email or password.' });
      await initDB();
      const [[user]] = await pool.query(
        'SELECT id, name, email, phone, password_hash, status, token_version, last_login_at, terms_consent_at, terms_version, created_at FROM users WHERE email = ?',
        [email]
      );
      const ok = await verifyPassword(password, user ? user.password_hash : await dummyHash());
      if (!user || !ok) return res.status(401).json({ error: 'Incorrect email or password.' });
      if (user.status === 'disabled')
        return res.status(403).json({ error: 'This account has been disabled. Please contact Stacklivo Solution.' });
      const now = Date.now();
      await pool.query('UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?', [now, now, user.id]);
      user.last_login_at = now;
      startSession(req, res, user);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ success: true, user: publicUser(user) });
    } catch (err) {
      console.error('Login Error:', err.message);
      res.status(500).json({ error: 'Login failed. Please try again.' });
    }
  });

  app.post('/api/auth/logout', requireCsrf, (req, res) => {
    setUserCookie(req, res, '', 0);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true });
  });

  app.get('/api/auth/me', async (req, res) => {
    try {
      const user = await currentUser(req);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ user: user ? publicUser(user) : null });
    } catch (err) {
      console.error('Auth Me Error:', err.message);
      res.status(500).json({ error: 'Could not load your account.' });
    }
  });

  // Update own name/phone (email and password stay unchanged here).
  app.patch('/api/auth/profile', authLimiter, requireCsrf, async (req, res) => {
    try {
      const user = await currentUser(req);
      if (!user) return res.status(401).json({ error: 'Please log in first.' });
      const name = clean((req.body || {}).name, 100);
      const phone = clean((req.body || {}).phone, 30);
      if (name.length < 2) return res.status(400).json({ error: 'Please enter your full name.' });
      if (!validPhone(phone)) return res.status(400).json({ error: 'Please enter a valid phone or WhatsApp number.' });
      await pool.query('UPDATE users SET name = ?, phone = ?, updated_at = ? WHERE id = ?',
        [name, phone, Date.now(), user.id]);
      res.json({ success: true, user: publicUser({ ...user, name, phone }) });
    } catch (err) {
      console.error('Profile Update Error:', err.message);
      res.status(500).json({ error: 'Your profile could not be saved.' });
    }
  });

  // Forgot password: same generic answer whether the email exists or not.
  app.post('/api/auth/forgot', forgotLimiter, requireCsrf, async (req, res) => {
    const generic = {
      success: true,
      message: 'If an account exists with this email, we have sent a password reset link to it. Please check your inbox, spam and promotions folders. The link works for 1 hour.'
    };
    try {
      const email = clean((req.body || {}).email, 254).toLowerCase();
      if (!validEmail(email)) return res.json(generic);
      await initDB();
      const [[user]] = await pool.query(
        "SELECT id, name, email, status FROM users WHERE email = ?", [email]
      );
      if (user && user.status !== 'disabled') {
        const token = crypto.randomBytes(32).toString('base64url');
        await pool.query(
          'UPDATE users SET reset_token_hash = ?, reset_expires_at = ?, updated_at = ? WHERE id = ?',
          [sha256(token), Date.now() + RESET_MS, Date.now(), user.id]
        );
        const config = mailConfig();
        const siteUrl = config.siteUrl ||
          `${isHttps(req) ? 'https' : 'http'}://${req.headers.host}`;
        const resetUrl = `${siteUrl}/account.html?reset=${encodeURIComponent(token)}`;
        if (config.configured) {
          const subject = 'Reset your Stacklivo Solution password';
          const text = [
            `Hi ${user.name || 'there'},`, '',
            'We received a request to reset your Stacklivo Solution account password.',
            'Open this link within 1 hour to choose a new password:', '', resetUrl, '',
            'If you did not ask for this, you can ignore this email. Your password will stay the same.',
            '', '— Stacklivo Solution'
          ].join('\n');
          const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
          const html = '<!DOCTYPE html><html><body style="margin:0;background:#eef4ff;' +
            'font-family:Arial,Helvetica,sans-serif;color:#0f1f4b">' +
            '<div style="max-width:560px;margin:24px auto;background:#ffffff;border-radius:16px;padding:28px">' +
            '<p style="margin:0 0 4px;font-weight:bold;color:#0b5ce5">Stacklivo Solution</p>' +
            '<h1 style="font-size:20px;margin:0 0 16px">Reset your password</h1>' +
            `<p style="margin:0 0 16px;line-height:1.6">Hi ${esc(user.name || 'there')}, we received a request ` +
            'to reset your Stacklivo Solution account password. This link works for 1 hour.</p>' +
            `<p style="margin:0 0 20px"><a href="${esc(resetUrl)}" style="display:inline-block;` +
            'background:#0b5ce5;color:#ffffff;text-decoration:none;padding:11px 20px;border-radius:10px;' +
            'font-weight:bold">Choose a new password</a></p>' +
            '<p style="font-size:12px;color:#64748b;line-height:1.6;margin:0">' +
            'If you did not ask for this, ignore this email. Your password will stay the same.</p>' +
            '</div></body></html>';
          try {
            await Promise.race([
              sendOne(config, { email: user.email }, { text, html }, subject, ''),
              new Promise((_, reject) =>
                setTimeout(() => reject(new Error('reset email timed out')), 8000).unref())
            ]);
          } catch (err) {
            console.error('Reset Email Error:', err.message); // log only, answer stays generic
          }
        } else {
          console.error('Reset email not sent: email service is not configured (see EMAIL-SETUP.md).');
        }
      }
      res.json(generic);
    } catch (err) {
      console.error('Forgot Password Error:', err.message);
      res.json(generic);
    }
  });

  app.post('/api/auth/reset', authLimiter, requireCsrf, async (req, res) => {
    try {
      const token = clean((req.body || {}).token, 200);
      const password = (req.body || {}).password;
      if (!token || !validPassword(password))
        return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      await initDB();
      const [[user]] = await pool.query(
        'SELECT id, status, reset_expires_at FROM users WHERE reset_token_hash = ?',
        [sha256(token)]
      );
      if (!user || user.status === 'disabled' || !user.reset_expires_at ||
          Number(user.reset_expires_at) <= Date.now())
        return res.status(400).json({ error: 'This reset link is invalid or has expired. Please request a new one.' });
      const passwordHash = await hashPassword(password);
      await pool.query(
        `UPDATE users SET password_hash = ?, reset_token_hash = NULL, reset_expires_at = NULL,
           token_version = token_version + 1, updated_at = ? WHERE id = ?`,
        [passwordHash, Date.now(), user.id]
      );
      setUserCookie(req, res, '', 0); // old sessions are dead; log in again
      res.json({ success: true, message: 'Your password has been changed. Please log in.' });
    } catch (err) {
      console.error('Reset Password Error:', err.message);
      res.status(500).json({ error: 'Your password could not be changed. Please try again.' });
    }
  });

  // --- Admin Users tab (name/email/phone/joined/last login/status only) ---
  app.get('/api/admin/users', adminLimiter, requireAdmin, async (req, res) => {
    try {
      await initDB();
      const [rows] = await pool.query(
        `SELECT id, name, email, phone, status, last_login_at, terms_consent_at, terms_version, created_at
         FROM users ORDER BY id DESC LIMIT 1000`
      );
      const q = clean(req.query.q, 120).toLowerCase();
      const status = clean(req.query.status, 20).toLowerCase();
      const users = rows.map(publicUser).filter((u) =>
        (!['active', 'disabled'].includes(status) || u.status === status) &&
        (!q || `${u.name} ${u.email} ${u.phone}`.toLowerCase().includes(q)));
      res.json({ users, total: rows.length });
    } catch (err) {
      console.error('Admin Users Error:', err.message);
      res.status(500).json({ error: 'There was a problem loading the users.' });
    }
  });

  app.patch('/api/admin/users/:id/status', adminLimiter, requireAdmin, async (req, res) => {
    try {
      await initDB();
      const userId = Number(req.params.id);
      const status = clean((req.body || {}).status, 20).toLowerCase();
      if (!Number.isSafeInteger(userId) || userId <= 0 || !['active', 'disabled'].includes(status))
        return res.status(400).json({ error: 'Invalid user or status.' });
      // Bumping token_version logs the user out everywhere immediately.
      const [result] = await pool.query(
        'UPDATE users SET status = ?, token_version = token_version + 1, updated_at = ? WHERE id = ?',
        [status, Date.now(), userId]
      );
      if (!result.affectedRows) return res.status(404).json({ error: 'User not found.' });
      const [[user]] = await pool.query(
        'SELECT id, name, email, phone, status, last_login_at, terms_consent_at, terms_version, created_at FROM users WHERE id = ?',
        [userId]
      );
      res.json({ success: true, user: publicUser(user) });
    } catch (err) {
      console.error('Admin User Status Error:', err.message);
      res.status(500).json({ error: 'The user status could not be saved.' });
    }
  });

  app.delete('/api/admin/users/:id', adminLimiter, requireAdmin, async (req, res) => {
    try {
      await initDB();
      const userId = Number(req.params.id);
      if (!Number.isSafeInteger(userId) || userId <= 0)
        return res.status(400).json({ error: 'Invalid user.' });
      const [result] = await pool.query('DELETE FROM users WHERE id = ?', [userId]);
      if (!result.affectedRows) return res.status(404).json({ error: 'User not found.' });
      res.json({ success: true });
    } catch (err) {
      console.error('Admin User Delete Error:', err.message);
      res.status(500).json({ error: 'The user could not be deleted.' });
    }
  });

  return { currentUser };
}

module.exports = {
  registerAccounts, hashPassword, verifyPassword, validateSignup, CONSENT_VERSION,
  signUserSession, parseUserSession, publicUser, USERS_TABLE_SQL, USER_COOKIE
};
