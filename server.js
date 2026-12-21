require('dotenv').config();
const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { pool, initDB } = require('./db');
const { registerAnalytics } = require('./analytics');
const { registerEmail } = require('./email-subscribe');

const app = express();
app.set('trust proxy', 1); // Required for Vercel & rate-limiting

const PORT = process.env.PORT || 5000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';

if (!ADMIN_PASSWORD) {
  console.error('❌ ADMIN_PASSWORD is not set in environment variables.');
  if (!process.env.VERCEL) {
    process.exit(1);
  }
}

// Security headers
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: blob: https:",
      "media-src 'self' https:",
      "connect-src 'self'",
      "frame-src https://www.google.com https://www.youtube-nocookie.com https://www.youtube.com",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'self'"
    ].join('; ')
  );
  next();
});

// CORS: same-origin/localhost + ALLOWED_ORIGINS only
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors((req, callback) => {
    const origin = req.headers.origin;
    let ok = !origin;
    if (origin && origin !== 'null') {
      try {
        const o = new URL(origin);
        ok =
          o.host === req.headers.host ||
          /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) ||
          allowedOrigins.includes(origin);
      } catch {
        ok = false;
      }
    }
    callback(null, { origin: ok, credentials: true });
  })
);
app.use(express.json({ limit: '32kb' }));

const safeEqual = (a, b) =>
  crypto.timingSafeEqual(
    crypto.createHash('sha256').update(String(a)).digest(),
    crypto.createHash('sha256').update(String(b)).digest()
  );

const isEmail = (v) =>
  typeof v === 'string' && v.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

const textField = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

const safeHttpUrl = (v) => {
  const value = textField(v, 300);
  if (!value) return '';
  try {
    const u = new URL(value);
    return ['http:', 'https:'].includes(u.protocol) ? u.href : null;
  } catch {
    return null;
  }
};

// =========================================================
// ADMIN SESSIONS (HMAC-SIGNED — WORKS ON VERCEL & LOCALHOST)
// =========================================================
const ADMIN_COOKIE = 'stacklivo_admin_session';
const ADMIN_SESSION_MS = 2 * 60 * 60 * 1000;

const cookiesOf = (req) =>
  Object.fromEntries(
    String(req.headers.cookie || '')
      .split(';')
      .map((x) => x.trim())
      .filter(Boolean)
      .map((x) => {
        const i = x.indexOf('=');
        return i < 0 ? [x, ''] : [x.slice(0, i), decodeURIComponent(x.slice(i + 1))];
      })
  );

const signSession = (expiry) => {
  const nonce = crypto.randomBytes(16).toString('base64url');
  const payload = `${expiry}.${nonce}`;
  const sig = crypto
    .createHmac('sha256', ADMIN_PASSWORD || 'fallback')
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
};

const adminSession = (req) => {
  if (!ADMIN_PASSWORD) return null;
  const token = cookiesOf(req)[ADMIN_COOKIE];
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [expiryStr, nonce, sig] = parts;
  const expiry = Number(expiryStr);
  if (!expiry || expiry <= Date.now()) return null;
  const expectedSig = crypto
    .createHmac('sha256', ADMIN_PASSWORD)
    .update(`${expiryStr}.${nonce}`)
    .digest('base64url');
  return safeEqual(sig, expectedSig) ? token : null;
};

const isHttps = (req) => req.secure || req.headers['x-forwarded-proto'] === 'https';
const setAdminCookie = (req, res, token, maxAge) =>
  res.setHeader(
    'Set-Cookie',
    `${ADMIN_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${
      isHttps(req) ? '; Secure' : ''
    }`
  );

const csrfOk = (req) => {
  if (req.headers['x-stacklivo-admin'] !== '1') return false;
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
};

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many login attempts. Please try again later.' }
});

app.post('/api/admin/login', loginLimiter, (req, res) => {
  if (!csrfOk(req)) return res.status(403).json({ error: 'This request is not allowed.' });
  if (!ADMIN_PASSWORD) {
    return res.status(500).json({ error: 'ADMIN_PASSWORD is not configured on the server.' });
  }
  const password = (req.body || {}).password;
  if (typeof password !== 'string' || password.length > 500 || !safeEqual(password, ADMIN_PASSWORD)) {
    return res.status(401).json({ error: 'Incorrect password.' });
  }
  const token = signSession(Date.now() + ADMIN_SESSION_MS);
  setAdminCookie(req, res, token, ADMIN_SESSION_MS / 1000);
  res.setHeader('Cache-Control', 'no-store');
  res.json({ success: true });
});

app.post('/api/admin/logout', (req, res) => {
  if (!csrfOk(req)) return res.status(403).json({ error: 'This request is not allowed.' });
  setAdminCookie(req, res, '', 0);
  res.setHeader('Cache-Control', 'no-store');
  res.json({ success: true });
});

// The dashboard is never served without a valid server session.
app.get('/admin.html', (req, res) => {
  if (!adminSession(req)) return res.redirect(302, '/admin-login.html');
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'admin.html'));
});

// Default-deny static files: public pages/assets + SEO files only.
const BROWSER_JS = new Set([
  'about-page.js',
  'announcement.js',
  'blog-page.js',
  'careers-page.js',
  'chatbot.js',
  'contact-page.js',
  'contact.js',
  'footer.js',
  'script.js',
  'site-search.js',
  'sw.js', // service worker: push banners (was blocked, so it never loaded)
  'tracker.js',
  'web-dev.js'
]);
const PUBLIC_FILES = new Set(['robots.txt', 'sitemap.xml', 'manifest.json']);
const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.ico', '.avif']);
const PUBLIC_EXT = new Set([...IMAGE_EXT, '.html', '.css', '.mp4', '.webm', '.woff', '.woff2', '.ttf', '.otf']);

app.use((req, res, next) => {
  let p = req.path;
  try {
    for (let i = 0; i < 3; i++) {
      const d = decodeURIComponent(p);
      if (d === p) break;
      p = d;
    }
  } catch {
    return res.status(404).send('Not Found');
  }
  p = p.replace(/\\/g, '/');
  if (p === '/' || p.startsWith('/api/')) return next();
  if (p.includes('\0')) return res.status(404).send('Not Found');
  const parts = p.split('/').slice(1);
  if (!parts.length || parts.some((x) => !x || x === '.' || x === '..' || x.startsWith('.'))) {
    return res.status(404).send('Not Found');
  }
  const name = parts[parts.length - 1].toLowerCase();
  const ext = path.posix.extname(name);
  let ok = false;
  if (parts.length === 1) {
    ok = name !== 'admin.html' && (BROWSER_JS.has(name) || PUBLIC_FILES.has(name) || PUBLIC_EXT.has(ext));
  } else if (parts[0].toLowerCase() === 'images') {
    ok = IMAGE_EXT.has(ext);
  }
  if (!ok) return res.status(404).send('Not Found');
  next();
});

app.use(express.static(__dirname, { dotfiles: 'deny', index: 'index.html' }));

// Load the AI System Prompt and Knowledge Base
let systemInstruction = '';
try {
  const promptText = fs.readFileSync(
    path.join(__dirname, 'Stacklivo_AI_System_Prompt.txt'),
    'utf-8'
  );
  const knowledgeBase = fs.readFileSync(
    path.join(__dirname, 'Stacklivo_AI_Knowledge_Base.json'),
    'utf-8'
  );
  systemInstruction = `${promptText}\n\nOFFICIAL KNOWLEDGE BASE (JSON):\n${knowledgeBase}`;
  console.log('✅ System Prompt & Knowledge Base loaded successfully.');
} catch (err) {
  console.error('❌ Error loading prompt or knowledge base files:', err.message);
}

// =========================================================
// 1. AI CHATBOT API ROUTE
// =========================================================
const chatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  message: { error: 'Too many messages sent. Please try again later.' }
});

app.post('/api/chat', chatLimiter, async (req, res) => {
  try {
    if (!GEMINI_API_KEY) {
      return res.status(500).json({ error: 'GEMINI_API_KEY is not set on the server.' });
    }

    const { message, history = [] } = req.body || {};
    if (!message || typeof message !== 'string' || !message.trim() || message.length > 1000) {
      return res.status(400).json({ error: 'The message is empty or too long (maximum 1000 characters).' });
    }

    const contents = [];
    const recentHistory = Array.isArray(history) ? history.slice(-10) : [];

    for (const item of recentHistory) {
      if (item && (item.role === 'user' || item.role === 'model') && item.text) {
        contents.push({
          role: item.role,
          parts: [{ text: String(item.text).slice(0, 1000) }]
        });
      }
    }

    contents.push({
      role: 'user',
      parts: [{ text: message.trim() }]
    });

    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: systemInstruction }]
        },
        contents,
        generationConfig: {
          temperature: 0.6,
          maxOutputTokens: 500
        }
      })
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('Gemini API Error:', response.status);
      return res.status(500).json({
        error: 'The AI service is busy right now. Please try again later or contact us on WhatsApp (0327-7800839).'
      });
    }

    const reply =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      'Sorry, a reply could not be generated right now. Please try again.';

    res.json({ reply });
  } catch (error) {
    console.error('Chat API Error:', error.message);
    res.status(500).json({
      error: 'A server error occurred. Please contact us directly on WhatsApp (0327-7800839).'
    });
  }
});

// =========================================================
// 2. CONTACT FORM API ROUTE (SAVES TO MYSQL)
// =========================================================
const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: { error: 'Too many requests sent. Please try again later.' }
});

app.post('/api/contact', contactLimiter, async (req, res) => {
  try {
    await initDB();
    const { name, email, phone = '', service, subject, message, consent } = req.body || {};
    const finalService = String(service || subject || 'General Inquiry').trim();

    if (!name || !email || !message) {
      return res.status(400).json({ error: 'Please fill in your name, email, and message.' });
    }
    if (consent === false) {
      return res.status(400).json({ error: 'Please tick the consent checkbox before submitting.' });
    }
    if (
      typeof name !== 'string' ||
      typeof email !== 'string' ||
      typeof message !== 'string' ||
      !isEmail(email) ||
      name.trim().length < 2 ||
      message.trim().length < 2
    ) {
      return res.status(400).json({ error: 'Please enter a valid name, email, and message.' });
    }

    const cleanPhone =
      typeof phone === 'string' && /^[+0-9][0-9\s()-]{6,29}$/.test(phone.trim())
        ? phone.trim().slice(0, 30)
        : 'N/A';

    const newLead = {
      id: Date.now(),
      date: new Date().toISOString(),
      name: name.trim().slice(0, 100),
      email: email.trim().slice(0, 120),
      phone: cleanPhone,
      service: (finalService || 'General Inquiry').slice(0, 80),
      message: message.trim().slice(0, 1500)
    };

    await pool.query(
      'INSERT INTO leads (id, date, name, email, phone, service, message) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [newLead.id, newLead.date, newLead.name, newLead.email, newLead.phone, newLead.service, newLead.message]
    );

    console.log(`📩 New Lead Saved: ${newLead.name} (${newLead.service}) - ${newLead.phone}`);
    res.json({
      success: true,
      message: 'Thank you! Your inquiry has been received. Our team will contact you soon.'
    });
  } catch (err) {
    console.error('Contact API Error:', err.message);
    res.status(500).json({
      error: 'A server error occurred. Please contact us on WhatsApp (0327-7800839).'
    });
  }
});

// =========================================================
// 3. ADMIN PANEL API ROUTES (PASSWORD PROTECTED - MYSQL)
// =========================================================
const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: { error: 'Too many admin attempts. Please try again later.' }
});

const requireAdmin = (req, res, next) => {
  if (!adminSession(req)) return res.status(401).json({ error: 'Admin login is required.' });
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !csrfOk(req)) {
    return res.status(403).json({ error: 'This request is not allowed.' });
  }
  res.setHeader('Cache-Control', 'no-store');
  next();
};

// Visitor analytics (tracker + admin Visitors dashboard)
registerAnalytics(app, {
  pool,
  initDB,
  requireAdmin,
  adminLimiter,
  rateLimit,
  adminSession,
  secret: ADMIN_PASSWORD
});

// Email subscribers + admin notifications (Brevo/Resend, see EMAIL-SETUP.md)
registerEmail(app, { pool, initDB, requireAdmin, adminLimiter, rateLimit });

app.get('/api/admin/leads', adminLimiter, requireAdmin, async (req, res) => {
  try {
    await initDB();
    const [leads] = await pool.query('SELECT * FROM leads ORDER BY id DESC');
    res.json({ leads });
  } catch (err) {
    console.error('Admin Get Leads Error:', err.message);
    res.status(500).json({ error: 'There was a problem loading the leads.' });
  }
});

app.delete('/api/admin/leads/:id', adminLimiter, requireAdmin, async (req, res) => {
  try {
    await initDB();
    const leadId = Number(req.params.id);
    await pool.query('DELETE FROM leads WHERE id = ?', [leadId]);
    res.json({ success: true });
  } catch (err) {
    console.error('Admin Delete Lead Error:', err.message);
    res.status(500).json({ error: 'The lead could not be deleted.' });
  }
});

// =========================================================
// 4. CAREER APPLICATIONS API (CV UPLOAD + ADMIN - MYSQL)
// =========================================================
const cvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 10, fieldSize: 4096 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const mimes = {
      '.pdf': ['application/pdf'],
      '.doc': ['application/msword', 'application/octet-stream'],
      '.docx': [
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/zip',
        'application/octet-stream'
      ]
    };
    if (mimes[ext] && mimes[ext].includes(file.mimetype)) return cb(null, true);
    return cb(new Error('Please upload a genuine PDF, DOC, or DOCX CV only.'));
  }
});

const validCvFile = (file) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const data = file.buffer;
  if (!data) return false;
  if (ext === '.pdf') return data.subarray(0, 5).toString() === '%PDF-';
  if (ext === '.doc')
    return data.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
  if (ext === '.docx')
    return (
      data.subarray(0, 2).toString() === 'PK' &&
      data.includes(Buffer.from('[Content_Types].xml')) &&
      data.includes(Buffer.from('word/'))
    );
  return false;
};

const careerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many applications sent. Please try again later.' }
});

app.post('/api/careers/apply', careerLimiter, (req, res) => {
  cvUpload.single('cv')(req, res, async (uploadErr) => {
    if (uploadErr) {
      const msg =
        uploadErr.code === 'LIMIT_FILE_SIZE'
          ? 'The CV file is larger than 5MB. Please upload a smaller file.'
          : uploadErr.message || 'The CV could not be uploaded.';
      return res.status(400).json({ error: msg });
    }
    try {
      await initDB();
      const { name, email, phone, role, portfolio, note } = req.body || {};
      if (!name || !email || !phone || !role) {
        return res.status(400).json({ error: 'Please fill in all required fields.' });
      }
      if (!req.file) {
        return res.status(400).json({ error: 'Uploading a CV is required (PDF, DOC, or DOCX).' });
      }
      const portfolioUrl = safeHttpUrl(portfolio);
      if (
        ![name, email, phone, role].every((v) => typeof v === 'string') ||
        !isEmail(email) ||
        !/^[+0-9][0-9\s()-]{6,29}$/.test(phone.trim()) ||
        name.trim().length < 2 ||
        portfolioUrl === null
      ) {
        return res
          .status(400)
          .json({ error: 'Please enter a valid email, phone number, and portfolio link (http/https).' });
      }
      if (!validCvFile(req.file)) {
        return res.status(400).json({ error: 'The CV file is not a genuine PDF, DOC, or DOCX.' });
      }

      const application = {
        id: Date.now(),
        date: new Date().toISOString(),
        name: String(name).trim().slice(0, 100),
        email: String(email).trim().slice(0, 120),
        phone: String(phone).trim().slice(0, 30),
        role: String(role).trim().slice(0, 80),
        portfolio: portfolioUrl,
        note: String(note || '').trim().slice(0, 1500),
        cvOriginalName: req.file.originalname.slice(0, 150),
        status: 'new'
      };

      await pool.query(
        `INSERT INTO applications
         (id, date, name, email, phone, role, portfolio, note, cv_name, cv_mime, cv_data, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          application.id,
          application.date,
          application.name,
          application.email,
          application.phone,
          application.role,
          application.portfolio,
          application.note,
          application.cvOriginalName,
          req.file.mimetype || 'application/octet-stream',
          req.file.buffer,
          application.status
        ]
      );

      console.log(`🧑‍💼 New Career Application: ${application.name} (${application.role})`);
      res.json({
        success: true,
        message: 'Your application has been received! Our team will review your CV and contact you.'
      });
    } catch (err) {
      console.error('Career Apply Error:', err.message);
      res.status(500).json({ error: 'A server error occurred. Please try again.' });
    }
  });
});

app.get('/api/admin/applications', adminLimiter, requireAdmin, async (req, res) => {
  try {
    await initDB();
    const [applications] = await pool.query(
      'SELECT id, date, name, email, phone, role, portfolio, note, cv_name AS cvOriginalName, status FROM applications ORDER BY id DESC'
    );
    res.json({ applications });
  } catch (err) {
    console.error('Admin Applications Error:', err.message);
    res.status(500).json({ error: 'There was a problem loading the applications.' });
  }
});

app.get('/api/admin/applications/:id/cv', adminLimiter, requireAdmin, async (req, res) => {
  try {
    await initDB();
    const [rows] = await pool.query(
      'SELECT cv_name, cv_mime, cv_data FROM applications WHERE id = ?',
      [Number(req.params.id)]
    );
    if (!rows.length || !rows[0].cv_data) {
      return res.status(404).json({ error: 'CV not found.' });
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', rows[0].cv_mime || 'application/octet-stream');
    const downloadName = path
      .basename(String(rows[0].cv_name || 'cv.pdf'))
      .replace(/[\r\n"]/g, '');
    res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);
    res.send(rows[0].cv_data);
  } catch (err) {
    console.error('Admin CV Download Error:', err.message);
    res.status(500).json({ error: 'The CV file could not be downloaded.' });
  }
});

app.patch('/api/admin/applications/:id/status', adminLimiter, requireAdmin, async (req, res) => {
  try {
    await initDB();
    const status = String((req.body || {}).status || '');
    if (!['new', 'shortlisted', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status.' });
    }
    const [result] = await pool.query('UPDATE applications SET status = ? WHERE id = ?', [
      status,
      Number(req.params.id)
    ]);
    if (!result.affectedRows) return res.status(404).json({ error: 'Application not found.' });
    res.json({ success: true, status });
  } catch (err) {
    console.error('Admin Status Update Error:', err.message);
    res.status(500).json({ error: 'Status could not be updated.' });
  }
});

app.delete('/api/admin/applications/:id', adminLimiter, requireAdmin, async (req, res) => {
  try {
    await initDB();
    await pool.query('DELETE FROM applications WHERE id = ?', [Number(req.params.id)]);
    res.json({ success: true });
  } catch (err) {
    console.error('Admin Delete Application Error:', err.message);
    res.status(500).json({ error: 'The application could not be deleted.' });
  }
});

// =========================================================
// 5. JOBS API (ADMIN CREATES/DELETES; JOBS SHOW ON WEBSITE - MYSQL)
// =========================================================
const cleanJob = (body) => ({
  title: String(body.title || '').trim().slice(0, 100),
  department: String(body.department || 'General').trim().slice(0, 60),
  location: String(body.location || 'Multan, Pakistan').trim().slice(0, 80),
  type: String(body.type || 'Full Time').trim().slice(0, 40),
  description: String(body.description || '').trim().slice(0, 1000)
});

app.get('/api/jobs', async (req, res) => {
  try {
    await initDB();
    const [jobs] = await pool.query('SELECT * FROM jobs ORDER BY id DESC');
    res.json({ jobs });
  } catch (err) {
    console.error('Jobs API Error:', err.message);
    res.status(500).json({ error: 'Jobs could not be loaded.' });
  }
});

app.post('/api/admin/jobs', adminLimiter, requireAdmin, async (req, res) => {
  try {
    await initDB();
    const job = cleanJob(req.body || {});
    if (!job.title) return res.status(400).json({ error: 'Job title is required.' });
    const newJob = { id: Date.now(), ...job };
    await pool.query(
      'INSERT INTO jobs (id, title, department, location, type, description) VALUES (?, ?, ?, ?, ?, ?)',
      [newJob.id, newJob.title, newJob.department, newJob.location, newJob.type, newJob.description]
    );
    console.log(`💼 New Job Created: ${newJob.title}`);
    res.json({ success: true, job: newJob });
  } catch (err) {
    console.error('Admin Create Job Error:', err.message);
    res.status(500).json({ error: 'The job could not be created.' });
  }
});

app.put('/api/admin/jobs/:id', adminLimiter, requireAdmin, async (req, res) => {
  try {
    await initDB();
    const job = cleanJob(req.body || {});
    if (!job.title) return res.status(400).json({ error: 'Job title is required.' });
    const id = Number(req.params.id);
    const [result] = await pool.query(
      'UPDATE jobs SET title = ?, department = ?, location = ?, type = ?, description = ? WHERE id = ?',
      [job.title, job.department, job.location, job.type, job.description, id]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Job not found.' });
    res.json({ success: true, job: { id, ...job } });
  } catch (err) {
    console.error('Admin Edit Job Error:', err.message);
    res.status(500).json({ error: 'The job could not be updated.' });
  }
});

app.delete('/api/admin/jobs/:id', adminLimiter, requireAdmin, async (req, res) => {
  try {
    await initDB();
    await pool.query('DELETE FROM jobs WHERE id = ?', [Number(req.params.id)]);
    res.json({ success: true });
  } catch (err) {
    console.error('Admin Delete Job Error:', err.message);
    res.status(500).json({ error: 'The job could not be deleted.' });
  }
});

// =========================================================
// 5. ANNOUNCEMENTS (ADMIN POST -> POPUP ON WEBSITE OPEN)
// Media files are stored in MySQL (like CVs) so they also
// work on Vercel; each file gets a random name and is only
// served through /api/announcement/media/:name
// =========================================================
const annUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024, files: 1, fields: 10, fieldSize: 8192 }
});

const ANN_IMAGE = {
  '.jpg': ['image/jpeg'], '.jpeg': ['image/jpeg'],
  '.png': ['image/png'], '.webp': ['image/webp'], '.gif': ['image/gif']
};
const ANN_VIDEO = { '.mp4': ['video/mp4'], '.webm': ['video/webm'] };

const annMagicOk = (buf, ext) => {
  if (!buf || buf.length < 12) return false;
  const hex = (a, b) => buf.subarray(a, b).toString('hex');
  if (ext === '.jpg' || ext === '.jpeg') return hex(0, 3) === 'ffd8ff';
  if (ext === '.png') return hex(0, 8) === '89504e470d0a1a0a';
  if (ext === '.gif') return ['474946383761', '474946383961'].includes(hex(0, 6));
  if (ext === '.webp') return buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP';
  if (ext === '.mp4') return buf.subarray(4, 8).toString() === 'ftyp';
  if (ext === '.webm') return hex(0, 4) === '1a45dfa3';
  return false;
};

const cleanHttpUrl = (v) => {
  const s = String(v || '').trim().slice(0, 600);
  if (!s) return '';
  try {
    const u = new URL(s);
    return ['http:', 'https:'].includes(u.protocol) ? u.href : null;
  } catch { return null; }
};

// Accept a YouTube watch/share/shorts link and turn it into an embed URL,
// or a direct image/video URL. Returns {type,url} or null when invalid.
const cleanMediaUrl = (v) => {
  const s = String(v || '').trim().slice(0, 600);
  if (!s) return { type: 'none', url: '' };
  const url = cleanHttpUrl(s);
  if (!url) return null;
  const u = new URL(url);
  const host = u.hostname.replace(/^www\./, '');
  let ytId = '';
  if (host === 'youtube.com' || host === 'm.youtube.com') {
    ytId = u.searchParams.get('v') || (u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{6,})/) || [])[1] || '';
  } else if (host === 'youtu.be') {
    ytId = u.pathname.slice(1).split('/')[0];
  }
  if (ytId && /^[\w-]{6,20}$/.test(ytId)) {
    return { type: 'youtube', url: `https://www.youtube-nocookie.com/embed/${ytId}` };
  }
  const ext = path.posix.extname(u.pathname).toLowerCase();
  if (ANN_IMAGE[ext]) return { type: 'image', url };
  if (ANN_VIDEO[ext]) return { type: 'video', url };
  return null;
};

const cleanAnnouncement = (body) => ({
  title: String(body.title || '').trim().slice(0, 150),
  text: String(body.text || '').trim().slice(0, 2000),
  button_text: String(body.button_text || '').trim().slice(0, 60),
  button_link: cleanHttpUrl(body.button_link),
  active: body.active === '0' || body.active === 0 || body.active === false ? 0 : 1
});

const publicAnnouncement = (row) => row && ({
  id: row.id,
  title: row.title || '',
  text: row.text || '',
  button_text: row.button_text || '',
  button_link: row.button_link || '',
  media_type: row.media_type || 'none',
  media_url: row.media_name ? `/api/announcement/media/${row.media_name}` : (row.media_url || ''),
  active: !!row.active,
  updated_at: row.updated_at
});

// Latest active announcement for the website popup.
app.get('/api/announcement', async (req, res) => {
  try {
    await initDB();
    const [rows] = await pool.query(
      `SELECT id,title,text,button_text,button_link,media_type,media_url,media_name,active,updated_at
       FROM announcements WHERE active = 1 ORDER BY updated_at DESC, id DESC LIMIT 1`
    );
    res.setHeader('Cache-Control', 'no-store');
    res.json({ announcement: publicAnnouncement(rows[0]) || null });
  } catch (err) {
    console.error('Announcement API Error:', err.message);
    res.json({ announcement: null }); // popup must never break the website
  }
});

// Uploaded announcement photo/video, served by its random name only.
app.get('/api/announcement/media/:name', async (req, res) => {
  try {
    await initDB();
    const name = String(req.params.name || '');
    if (!/^[a-f0-9]{32}\.(jpg|png|webp|gif|mp4|webm)$/.test(name)) return res.status(404).send('Not Found');
    const [rows] = await pool.query(
      'SELECT media_mime, media_data FROM announcements WHERE media_name = ? LIMIT 1', [name]
    );
    if (!rows.length || !rows[0].media_data) return res.status(404).send('Not Found');
    res.setHeader('Content-Type', rows[0].media_mime || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(rows[0].media_data);
  } catch (err) {
    console.error('Announcement Media Error:', err.message);
    res.status(404).send('Not Found');
  }
});

app.get('/api/admin/announcements', adminLimiter, requireAdmin, async (req, res) => {
  try {
    await initDB();
    const [rows] = await pool.query(
      `SELECT id,title,text,button_text,button_link,media_type,media_url,media_name,active,created_at,updated_at
       FROM announcements ORDER BY updated_at DESC, id DESC`
    );
    res.json({ announcements: rows.map(publicAnnouncement) });
  } catch (err) {
    console.error('Admin Announcements Error:', err.message);
    res.status(500).json({ error: 'Announcements could not be loaded.' });
  }
});

// Create or update (multipart: fields + optional media file).
const saveAnnouncement = async (req, res) => {
  try {
    await initDB();
    const body = req.body || {};
    const ann = cleanAnnouncement(body);
    if (!ann.title && !ann.text) return res.status(400).json({ error: 'Title ya text lazmi hai.' });
    if (ann.button_link === null) return res.status(400).json({ error: 'Button link sahi http/https URL hona chahiye.' });
    if (ann.button_text && !ann.button_link) return res.status(400).json({ error: 'Button text ke saath button link bhi dein.' });

    const id = req.params.id ? Number(req.params.id) : Date.now();
    let existing = null;
    if (req.params.id) {
      const [rows] = await pool.query('SELECT * FROM announcements WHERE id = ?', [id]);
      if (!rows.length) return res.status(404).json({ error: 'Announcement not found.' });
      existing = rows[0];
    }

    let media = existing
      ? { type: existing.media_type, url: existing.media_url, name: existing.media_name, mime: existing.media_mime, data: existing.media_data }
      : { type: 'none', url: '', name: null, mime: null, data: null };

    if (body.remove_media === '1') media = { type: 'none', url: '', name: null, mime: null, data: null };

    if (req.file) {
      const ext = path.extname(req.file.originalname).toLowerCase();
      const isImage = !!ANN_IMAGE[ext];
      const allowed = isImage ? ANN_IMAGE[ext] : ANN_VIDEO[ext];
      if (!allowed || !allowed.includes(req.file.mimetype) || !annMagicOk(req.file.buffer, ext)) {
        return res.status(400).json({ error: 'Sirf asal JPG/PNG/WebP/GIF photo ya MP4/WebM video upload karein.' });
      }
      const max = isImage ? 5 * 1024 * 1024 : 50 * 1024 * 1024;
      if (req.file.size > max) {
        return res.status(400).json({ error: isImage ? 'Photo 5MB se bari hai.' : 'Video 50MB se bari hai.' });
      }
      media = {
        type: isImage ? 'image' : 'video',
        url: '',
        name: crypto.randomBytes(16).toString('hex') + (ext === '.jpeg' ? '.jpg' : ext),
        mime: req.file.mimetype,
        data: req.file.buffer
      };
    } else if (String(body.media_url || '').trim()) {
      const cleaned = cleanMediaUrl(body.media_url);
      if (!cleaned) return res.status(400).json({ error: 'Media URL YouTube link ya direct photo/video (.jpg/.png/.mp4) link hona chahiye.' });
      media = { type: cleaned.type, url: cleaned.url, name: null, mime: null, data: null };
    }

    const now = Date.now();
    if (existing) {
      await pool.query(
        `UPDATE announcements SET title=?,text=?,button_text=?,button_link=?,media_type=?,media_url=?,
         media_name=?,media_mime=?,media_data=?,active=?,updated_at=? WHERE id=?`,
        [ann.title, ann.text, ann.button_text, ann.button_link, media.type, media.url,
         media.name, media.mime, media.data, ann.active, now, id]
      );
    } else {
      await pool.query(
        `INSERT INTO announcements (id,title,text,button_text,button_link,media_type,media_url,
         media_name,media_mime,media_data,active,created_at,updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [id, ann.title, ann.text, ann.button_text, ann.button_link, media.type, media.url,
         media.name, media.mime, media.data, ann.active, now, now]
      );
    }
    res.json({ success: true, announcement: publicAnnouncement({ id, ...ann, media_type: media.type, media_url: media.url, media_name: media.name, updated_at: now }) });
  } catch (err) {
    console.error('Save Announcement Error:', err.message);
    res.status(500).json({ error: 'Announcement save nahi ho saki.' });
  }
};

const annUploadHandler = (req, res, next) => {
  annUpload.single('media')(req, res, (err) => {
    if (err) return res.status(400).json({ error: 'File bohat bari hai (photo 5MB, video 50MB max).' });
    next();
  });
};
app.post('/api/admin/announcements', adminLimiter, requireAdmin, annUploadHandler, saveAnnouncement);
app.put('/api/admin/announcements/:id', adminLimiter, requireAdmin, annUploadHandler, saveAnnouncement);

app.delete('/api/admin/announcements/:id', adminLimiter, requireAdmin, async (req, res) => {
  try {
    await initDB();
    // Deleting the row also deletes its uploaded photo/video (stored in the row).
    await pool.query('DELETE FROM announcements WHERE id = ?', [Number(req.params.id)]);
    res.json({ success: true });
  } catch (err) {
    console.error('Delete Announcement Error:', err.message);
    res.status(500).json({ error: 'Announcement delete nahi ho saki.' });
  }
});

app.use((req, res) => res.status(404).json({ error: 'Not Found' }));
app.use((err, req, res, next) => {
  console.error('Server Error:', err.message);
  if (res.headersSent) return next(err);
  res.status(err.type === 'entity.too.large' ? 413 : 400).json({ error: 'Invalid request.' });
});

// Start locally; export app for Vercel serverless
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`🚀 Stacklivo Website, AI & Admin running on http://localhost:${PORT}`);
  });
}

module.exports = app;