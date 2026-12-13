require('dotenv').config();
const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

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

// Writable directory: /tmp on Vercel (serverless), project folder locally
const dataDir = process.env.VERCEL ? '/tmp' : __dirname;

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
      "img-src 'self' data: blob: https://images.unsplash.com https://cdn.jsdelivr.net",
      "media-src 'self'",
      "connect-src 'self'",
      "frame-src https://www.google.com",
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
  'blog-page.js',
  'careers-page.js',
  'chatbot.js',
  'contact-page.js',
  'contact.js',
  'footer.js',
  'script.js',
  'site-search.js',
  'web-dev.js'
]);
const PUBLIC_FILES = new Set(['robots.txt', 'sitemap.xml']);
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
// 2. CONTACT FORM API ROUTE (FIXED FOR 4-FIELD & FULL FORMS)
// =========================================================
const leadsPath = path.join(dataDir, 'leads.json');

const readLeads = () => {
  const file = fs.existsSync(leadsPath) ? leadsPath : path.join(__dirname, 'leads.json');
  if (!fs.existsSync(file)) return [];
  const raw = fs.readFileSync(file, 'utf-8');
  return raw ? JSON.parse(raw) : [];
};

const writeLeads = (leads) => {
  fs.writeFileSync(leadsPath, JSON.stringify(leads, null, 2), 'utf-8');
};

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: { error: 'Too many requests sent. Please try again later.' }
});

app.post('/api/contact', contactLimiter, (req, res) => {
  try {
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
    if (phone && (typeof phone !== 'string' || !/^[+0-9][0-9\s()-]{6,29}$/.test(phone.trim()))) {
      return res.status(400).json({ error: 'Please enter a valid phone number.' });
    }

    const leads = readLeads();
    const newLead = {
      id: Date.now(),
      date: new Date().toISOString(),
      name: name.trim().slice(0, 100),
      email: email.trim().slice(0, 120),
      phone: phone ? phone.trim().slice(0, 30) : 'N/A',
      service: finalService.slice(0, 80),
      message: message.trim().slice(0, 1500)
    };

    leads.push(newLead);
    writeLeads(leads);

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
// 3. ADMIN PANEL API ROUTES (PASSWORD PROTECTED)
// =========================================================
const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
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

app.get('/api/admin/leads', adminLimiter, requireAdmin, (req, res) => {
  try {
    const leads = readLeads().sort((a, b) => b.id - a.id);
    res.json({ leads });
  } catch (err) {
    console.error('Admin Get Leads Error:', err.message);
    res.status(500).json({ error: 'There was a problem loading the leads.' });
  }
});

app.delete('/api/admin/leads/:id', adminLimiter, requireAdmin, (req, res) => {
  try {
    const leadId = Number(req.params.id);
    const updated = readLeads().filter((item) => item.id !== leadId);
    writeLeads(updated);
    res.json({ success: true });
  } catch (err) {
    console.error('Admin Delete Lead Error:', err.message);
    res.status(500).json({ error: 'The lead could not be deleted.' });
  }
});

// =========================================================
// 4. CAREER APPLICATIONS API (CV UPLOAD + ADMIN)
// =========================================================
const applicationsPath = path.join(dataDir, 'applications.json');
const cvUploadDir = path.join(dataDir, 'uploads', 'cvs');
fs.mkdirSync(cvUploadDir, { recursive: true });

const readApplications = () => {
  const file = fs.existsSync(applicationsPath)
    ? applicationsPath
    : path.join(__dirname, 'applications.json');
  if (!fs.existsSync(file)) return [];
  const raw = fs.readFileSync(file, 'utf-8');
  return raw ? JSON.parse(raw) : [];
};

const writeApplications = (list) => {
  fs.writeFileSync(applicationsPath, JSON.stringify(list, null, 2), 'utf-8');
};

const cvUpload = multer({
  storage: multer.diskStorage({
    destination: cvUploadDir,
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `cv-${Date.now()}-${crypto.randomBytes(16).toString('hex')}${ext}`);
    }
  }),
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
  const data = fs.readFileSync(file.path);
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
  cvUpload.single('cv')(req, res, (uploadErr) => {
    if (uploadErr) {
      const msg =
        uploadErr.code === 'LIMIT_FILE_SIZE'
          ? 'The CV file is larger than 5MB. Please upload a smaller file.'
          : uploadErr.message || 'The CV could not be uploaded.';
      return res.status(400).json({ error: msg });
    }
    try {
      const { name, email, phone, role, portfolio, note } = req.body || {};
      if (!name || !email || !phone || !role) {
        if (req.file) fs.unlink(req.file.path, () => {});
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
        fs.unlink(req.file.path, () => {});
        return res
          .status(400)
          .json({ error: 'Please enter a valid email, phone number, and portfolio link (http/https).' });
      }
      if (!validCvFile(req.file)) {
        fs.unlink(req.file.path, () => {});
        return res.status(400).json({ error: 'The CV file is not a genuine PDF, DOC, or DOCX.' });
      }

      const applications = readApplications();
      const application = {
        id: Date.now(),
        date: new Date().toISOString(),
        name: String(name).trim().slice(0, 100),
        email: String(email).trim().slice(0, 120),
        phone: String(phone).trim().slice(0, 30),
        role: String(role).trim().slice(0, 80),
        portfolio: portfolioUrl,
        note: String(note || '').trim().slice(0, 1500),
        cvFile: req.file.filename,
        cvOriginalName: req.file.originalname.slice(0, 150),
        status: 'new'
      };
      applications.push(application);
      writeApplications(applications);

      console.log(`🧑‍💼 New Career Application: ${application.name} (${application.role})`);
      res.json({
        success: true,
        message: 'Your application has been received! Our team will review your CV and contact you.'
      });
    } catch (err) {
      if (req.file) fs.unlink(req.file.path, () => {});
      console.error('Career Apply Error:', err.message);
      res.status(500).json({ error: 'A server error occurred. Please try again.' });
    }
  });
});

app.get('/api/admin/applications', adminLimiter, requireAdmin, (req, res) => {
  try {
    const applications = readApplications().sort((a, b) => b.id - a.id);
    res.json({ applications });
  } catch (err) {
    console.error('Admin Applications Error:', err.message);
    res.status(500).json({ error: 'There was a problem loading the applications.' });
  }
});

app.get('/api/admin/applications/:id/cv', adminLimiter, requireAdmin, (req, res) => {
  const application = readApplications().find((a) => a.id === Number(req.params.id));
  if (!application || !application.cvFile) {
    return res.status(404).json({ error: 'CV not found.' });
  }
  const filePath = path.join(cvUploadDir, path.basename(application.cvFile));
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'The CV file is not on the server.' });
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  const downloadName = path
    .basename(String(application.cvOriginalName || application.cvFile))
    .replace(/[\r\n"]/g, '');
  res.download(filePath, downloadName);
});

app.patch('/api/admin/applications/:id/status', adminLimiter, requireAdmin, (req, res) => {
  const status = String((req.body || {}).status || '');
  if (!['new', 'shortlisted', 'rejected'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status.' });
  }
  const applications = readApplications();
  const application = applications.find((a) => a.id === Number(req.params.id));
  if (!application) return res.status(404).json({ error: 'Application not found.' });
  application.status = status;
  writeApplications(applications);
  res.json({ success: true, status });
});

app.delete('/api/admin/applications/:id', adminLimiter, requireAdmin, (req, res) => {
  const applications = readApplications();
  const application = applications.find((a) => a.id === Number(req.params.id));
  if (application && application.cvFile) {
    fs.unlink(path.join(cvUploadDir, path.basename(application.cvFile)), () => {});
  }
  writeApplications(applications.filter((a) => a.id !== Number(req.params.id)));
  res.json({ success: true });
});

// =========================================================
// 5. JOBS API (ADMIN CREATES/DELETES; JOBS SHOW ON WEBSITE)
// =========================================================
const jobsPath = path.join(dataDir, 'jobs.json');

const readJobs = () => {
  const file = fs.existsSync(jobsPath) ? jobsPath : path.join(__dirname, 'jobs.json');
  if (!fs.existsSync(file)) return [];
  const raw = fs.readFileSync(file, 'utf-8');
  return raw ? JSON.parse(raw) : [];
};

const writeJobs = (list) => {
  fs.writeFileSync(jobsPath, JSON.stringify(list, null, 2), 'utf-8');
};

const cleanJob = (body) => ({
  title: String(body.title || '').trim().slice(0, 100),
  department: String(body.department || 'General').trim().slice(0, 60),
  location: String(body.location || 'Multan, Pakistan').trim().slice(0, 80),
  type: String(body.type || 'Full Time').trim().slice(0, 40),
  description: String(body.description || '').trim().slice(0, 1000)
});

app.get('/api/jobs', (req, res) => {
  try {
    res.json({ jobs: readJobs() });
  } catch (err) {
    console.error('Jobs API Error:', err.message);
    res.status(500).json({ error: 'Jobs could not be loaded.' });
  }
});

app.post('/api/admin/jobs', adminLimiter, requireAdmin, (req, res) => {
  const job = cleanJob(req.body || {});
  if (!job.title) return res.status(400).json({ error: 'Job title is required.' });
  const jobs = readJobs();
  const newJob = { id: Date.now(), ...job };
  jobs.push(newJob);
  writeJobs(jobs);
  console.log(`💼 New Job Created: ${newJob.title}`);
  res.json({ success: true, job: newJob });
});

app.put('/api/admin/jobs/:id', adminLimiter, requireAdmin, (req, res) => {
  const jobs = readJobs();
  const index = jobs.findIndex((j) => j.id === Number(req.params.id));
  if (index === -1) return res.status(404).json({ error: 'Job not found.' });
  const job = cleanJob(req.body || {});
  if (!job.title) return res.status(400).json({ error: 'Job title is required.' });
  jobs[index] = { id: jobs[index].id, ...job };
  writeJobs(jobs);
  res.json({ success: true, job: jobs[index] });
});

app.delete('/api/admin/jobs/:id', adminLimiter, requireAdmin, (req, res) => {
  writeJobs(readJobs().filter((j) => j.id !== Number(req.params.id)));
  res.json({ success: true });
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