const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT || 4000),
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE || 'test',
  ssl: { rejectUnauthorized: true },
  waitForConnections: true,
  // Serverless-safe: many warm instances each get a small pool, so total
  // connections stay bounded. Raise MYSQL_POOL_LIMIT only with a DB plan
  // that allows it. Queue is bounded too: overload fails fast, not hangs.
  connectionLimit: Math.min(20, Math.max(1, Number(process.env.MYSQL_POOL_LIMIT || (process.env.VERCEL ? 3 : 5)) || 3)),
  queueLimit: 50,
  connectTimeout: 10000,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,
  idleTimeout: 60000,
  maxIdle: 2
});

let initialized = false;
let initPromise = null;

async function initDB() {
  if (initialized) return;
  if (initPromise) return initPromise;
  initPromise = doInitDB().catch((err) => { initPromise = null; throw err; });
  return initPromise;
}

async function ensureProjectsSeeded() {
try {
  const [[c]] = await pool.query('SELECT COUNT(*) AS n FROM projects');
  if (!c.n) {
      console.log('Projects table empty — seeding default projects...');
    const seed = [
      ['RYDO — Ride-Hailing & Delivery','mobile','MOBILE APP','A multi-tier ride-hailing and delivery platform with passenger and rider Flutter apps, a React admin panel, and a Node.js and MySQL backend.','Flutter passenger & rider apps, React admin panel, Node.js Express & MySQL','https://github.com/fahadmuneer843-dev','images/mobile-operations-apps.jpg'],
      ['RoadGuard AI — Vision & Crowd Scanner','ai','AI / COMPUTER VISION','A real-time computer vision scanner and map dashboard for road hazards, potholes, vehicles, and motion-filtered human counting.','Python & FastAPI, OpenCV & YOLOv8, Map dashboard','https://github.com/fahadmuneer843-dev/ai-human-counter','images/ai-existing-system.jpg'],
      ['Stacklivo WA AI — AI Reply Dashboard','ai','AI ASSISTANT','A Gemini-powered AI auto-reply dashboard with controlled answers and a human handoff path when a conversation needs a person.','Node.js, Gemini AI, Human handoff','https://github.com/fahadmuneer843-dev','images/ai-chatbots.jpg'],
      ['PDFMaster & Image Compressor','web','WEB TOOLS','Fast browser-based document and image utilities, including an Image-to-PDF converter, a smart Image Compressor, and PDF tools.','HTML CSS & JavaScript, Image-to-PDF converter, Image compressor & PDF tools','https://github.com/fahadmuneer843-dev','cap-web.jpg'],
      ['Stacklivo Invoice Ultimate & POS','web','COMING SOON / PHASE 1','A full-stack invoice, inventory, double-entry accounting, and installment management system with payment reminders for grocery and retail POS.','Node.js, Express, MySQL, React','','cap-saas.jpg'],
      ['Stacklivo Share (Local Wi-Fi Transfer)','mobile','COMING SOON / PHASE 2','A cross-platform local network utility that discovers nearby devices and transfers files at high speed without internet.','Python, TCP/UDP Sockets, Flutter','','images/mobile-business-apps.jpg'],
      ['Stacklivo AI Project Price Estimator','ai','COMING SOON / PHASE 3','A smart web portal that calculates instant software cost, timeline, and feature breakdowns for clients, with an admin inquiry dashboard.','Next.js, Gemini API','price-calculator.html','images/ai-document-assistants.jpg']
    ];
    for (let i=0;i<seed.length;i++){ const p=seed[i];
      await pool.query('INSERT INTO projects (id,title,category,badge,description,tech,link,photo_url,sort_order,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)',[Date.now()+i,p[0],p[1],p[2],p[3],p[4],p[5],p[6],i,Date.now()]); }
  }
} catch(e){ console.error('Projects seed failed:', e.message); throw e; }
}

async function doInitDB() {

  await pool.query(`
    CREATE TABLE IF NOT EXISTS leads (
      id BIGINT PRIMARY KEY,
      date VARCHAR(40),
      name VARCHAR(100),
      email VARCHAR(120),
      phone VARCHAR(30),
      service VARCHAR(80),
      message TEXT,
      status VARCHAR(20) DEFAULT 'new',
      notes TEXT,
      follow_up_date VARCHAR(10),
      updated_at BIGINT
    )
  `);

  // Lead follow-up columns for databases made before this feature.
  // Safe migration: adds only what is missing, never drops data.
  for (const [column, def] of [
    ['status', "VARCHAR(20) DEFAULT 'new'"],
    ['notes', 'TEXT'],
    ['follow_up_date', 'VARCHAR(10)'],
    ['updated_at', 'BIGINT']
  ]) {
    try {
      await pool.query(`ALTER TABLE leads ADD COLUMN ${column} ${def}`);
    } catch { /* column already there */ }
  }
  try {
    await pool.query("UPDATE leads SET status = 'new' WHERE status IS NULL OR status = ''");
  } catch { /* ignore */ }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS applications (
      id BIGINT PRIMARY KEY,
      date VARCHAR(40),
      name VARCHAR(100),
      email VARCHAR(120),
      phone VARCHAR(30),
      role VARCHAR(80),
      portfolio VARCHAR(300),
      note TEXT,
      cv_name VARCHAR(150),
      cv_mime VARCHAR(100),
      cv_data LONGBLOB,
      status VARCHAR(20) DEFAULT 'new'
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS jobs (
      id BIGINT PRIMARY KEY,
      title VARCHAR(100),
      department VARCHAR(60),
      location VARCHAR(80),
      type VARCHAR(40),
      description TEXT
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS page_views (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      view_id VARCHAR(64) NOT NULL UNIQUE,
      visitor_id VARCHAR(64) NOT NULL,
      session_id VARCHAR(64) NOT NULL,
      ts BIGINT NOT NULL,
      page VARCHAR(120),
      title VARCHAR(160),
      referrer VARCHAR(100),
      utm_source VARCHAR(80),
      utm_medium VARCHAR(80),
      utm_campaign VARCHAR(120),
      device VARCHAR(20),
      browser VARCHAR(40),
      os VARCHAR(40),
      language VARCHAR(30),
      screen VARCHAR(20),
      timezone VARCHAR(60),
      country VARCHAR(60),
      region VARCHAR(80),
      city VARCHAR(80),
      masked_ip VARCHAR(60),
      ip_hash VARCHAR(64),
      is_bot TINYINT DEFAULT 0,
      duration_sec INT DEFAULT 0,
      scroll_depth INT DEFAULT 0,
      INDEX idx_views_ts (ts),
      INDEX idx_views_visitor (visitor_id),
      INDEX idx_views_page (page)
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS analytics_events (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      visitor_id VARCHAR(64) NOT NULL,
      session_id VARCHAR(64) NOT NULL,
      ts BIGINT NOT NULL,
      event_name VARCHAR(40),
      page VARCHAR(120),
      label VARCHAR(100),
      is_bot TINYINT DEFAULT 0,
      INDEX idx_events_ts (ts),
      INDEX idx_events_name (event_name)
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS email_subscribers (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      email VARCHAR(254) NOT NULL UNIQUE,
      status VARCHAR(20) DEFAULT 'active',
      source_page VARCHAR(120) DEFAULT '',
      unsubscribe_token VARCHAR(100) NOT NULL UNIQUE,
      consent_at BIGINT,
      created_at BIGINT NOT NULL,
      updated_at BIGINT NOT NULL,
      unsubscribed_at BIGINT NULL,
      INDEX idx_subscribers_status (status)
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS email_campaigns (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      created_at BIGINT NOT NULL,
      subject VARCHAR(150),
      message TEXT,
      link VARCHAR(500) DEFAULT '',
      provider VARCHAR(20),
      recipient_count INT DEFAULT 0,
      sent_count INT DEFAULT 0,
      failed_count INT DEFAULT 0,
      failures TEXT,
      push_recipient_count INT DEFAULT 0,
      push_sent_count INT DEFAULT 0,
      push_failed_count INT DEFAULT 0
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS subscriber_notifications (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      event_key VARCHAR(160) NOT NULL UNIQUE,
      status VARCHAR(30) DEFAULT 'sending',
      created_at BIGINT NOT NULL,
      updated_at BIGINT NOT NULL,
      subject VARCHAR(150), message TEXT, link VARCHAR(500) DEFAULT '',
      provider VARCHAR(30), recipient_count INT DEFAULT 0,
      sent_count INT DEFAULT 0, failed_count INT DEFAULT 0, failures TEXT,
      push_recipient_count INT DEFAULT 0, push_sent_count INT DEFAULT 0,
      push_failed_count INT DEFAULT 0
    )
  `);

  // Databases made before push notifications: add the counts, keep the rows.
  for (const column of ['push_recipient_count', 'push_sent_count', 'push_failed_count']) {
    try {
      await pool.query(`ALTER TABLE email_campaigns ADD COLUMN ${column} INT DEFAULT 0`);
    } catch { /* column already there */ }
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      endpoint VARCHAR(700) NOT NULL UNIQUE,
      email VARCHAR(254) NOT NULL,
      p256dh VARCHAR(200) NOT NULL,
      auth VARCHAR(100) NOT NULL,
      created_at BIGINT NOT NULL,
      updated_at BIGINT NOT NULL,
      INDEX idx_push_email (email)
    )
  `);

  // One VAPID key pair, generated by the server itself (see push-notifications.js).
  await pool.query(`
    CREATE TABLE IF NOT EXISTS push_vapid_keys (
      id TINYINT PRIMARY KEY,
      public_key VARCHAR(200) NOT NULL,
      private_key VARCHAR(200) NOT NULL,
      created_at BIGINT NOT NULL
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS projects (
      id BIGINT PRIMARY KEY, title VARCHAR(150), category VARCHAR(30) DEFAULT 'web',
      badge VARCHAR(60), description TEXT, tech VARCHAR(300), link VARCHAR(500),
      photo_url VARCHAR(600), photo_name VARCHAR(80), photo_mime VARCHAR(80),
      photo_data LONGBLOB, sort_order INT DEFAULT 0, created_at BIGINT
    )`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS chatbot_logs (
      id BIGINT AUTO_INCREMENT PRIMARY KEY, session_id VARCHAR(32), page VARCHAR(120),
      question TEXT, answer TEXT, created_at BIGINT,
      INDEX idx_chat_ts (created_at), INDEX idx_chat_session (session_id)
    )`);
  // User accounts (login/signup). Passwords are scrypt hashes only;
  // see accounts.js. Safe to create on existing databases.
  await pool.query(`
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
    )`);
  // Databases made before signup consent: add the consent columns, keep rows.
  for (const [column, def] of [
    ['terms_consent_at', 'BIGINT NULL'],
    ['terms_version', "VARCHAR(40) DEFAULT ''"],
    ['marketing_consent_at', 'BIGINT NULL']
  ]) {
    try {
      await pool.query(`ALTER TABLE users ADD COLUMN ${column} ${def}`);
      console.log(`Users: added missing column ${column}`);
    } catch (err) {
      if (!/duplicate column/i.test(err.message || ''))
        console.error(`Users: could not add column ${column}:`, err.message);
    }
  }

  // Team page (admin-managed). Seeded once from the members already shown
  // on the home page plus the founder; admin can edit/hide/delete any of
  // them. No invented bios: bio stays empty until admin writes one.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS team_members (
      id BIGINT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      role VARCHAR(100) DEFAULT '',
      bio TEXT,
      photo_url VARCHAR(600) DEFAULT '',
      photo_name VARCHAR(80), photo_mime VARCHAR(80), photo_data LONGBLOB,
      link VARCHAR(500) DEFAULT '',
      sort_order INT DEFAULT 0,
      active TINYINT DEFAULT 1,
      created_at BIGINT, updated_at BIGINT
    )`);
  try {
    // A previous cold-start race could seed the same people more than once:
    // several serverless instances saw an empty table at the same time and
    // there was no unique name+role constraint. Remove exact duplicates
    // (keeping the active/photo-bearing, earliest-sorted row), then make
    // the seed and future admin saves idempotent with a unique key.
    const [existingTeam] = await pool.query(
      `SELECT id,name,role,sort_order,active,
              (photo_name IS NOT NULL OR COALESCE(photo_url,'') <> '') AS has_photo
         FROM team_members
        ORDER BY active DESC, has_photo DESC, sort_order ASC, id ASC`);
    const seenTeamKeys = new Set();
    const duplicateTeamIds = [];
    for (const member of existingTeam) {
      const key = `${String(member.name || '').trim().toLowerCase()}|${String(member.role || '').trim().toLowerCase()}`;
      if (seenTeamKeys.has(key)) duplicateTeamIds.push(member.id);
      else seenTeamKeys.add(key);
    }
    if (duplicateTeamIds.length) {
      await pool.query(
        `DELETE FROM team_members WHERE id IN (${duplicateTeamIds.map(() => '?').join(',')})`,
        duplicateTeamIds);
      console.log(`Team: removed ${duplicateTeamIds.length} duplicate member row(s)`);
    }
    try {
      await pool.query(`ALTER TABLE team_members
        ADD COLUMN member_key VARCHAR(255)
        GENERATED ALWAYS AS (CONCAT(LOWER(TRIM(name)), '|', LOWER(TRIM(COALESCE(role, ''))))) STORED`);
    } catch (err) {
      if (!/duplicate column/i.test(err.message || ''))
        console.error('Team member_key column:', err.message);
    }
    try {
      await pool.query('CREATE UNIQUE INDEX uq_team_name_role ON team_members (member_key)');
    } catch (err) {
      if (!/duplicate|already exists/i.test(err.message || ''))
        console.error('Team unique index:', err.message);
    }

    const [[tc]] = await pool.query('SELECT COUNT(*) AS n FROM team_members');
    if (!tc.n) {
      const now = Date.now();
      const teamSeed = [
        ['Fahad Muneer', 'Founder & Owner', 'founder.jpg'],
        ['Muhammad Raza', 'Full-Stack Development', ''],
        ['Muhammad Abdullah', 'Head of Mobile App (Flutter)', ''],
        ['Yasir Abass', 'AI & Machine Learning', ''],
        ['Fatima Naveed', 'Head of UI/UX Design', '']
      ];
      for (let i = 0; i < teamSeed.length; i++) {
        // Fixed seed IDs + ON DUPLICATE KEY make concurrent cold starts safe.
        await pool.query(
          `INSERT INTO team_members (id,name,role,bio,photo_url,link,sort_order,active,created_at,updated_at)
           VALUES (?,?,?,?,?,?,?,?,?,?)
           ON DUPLICATE KEY UPDATE id = id`,
          [1001 + i, teamSeed[i][0], teamSeed[i][1], '', teamSeed[i][2], '', i, 1, now, now]);
      }
    }
    // Older seeds assigned founder/member placeholder photos to people
    // who are not Fahad. Clear only those stock URLs; uploaded photos and
    // real admin-supplied URLs are preserved.
    await pool.query(`UPDATE team_members SET photo_url=''
      WHERE LOWER(name) <> 'fahad muneer'
        AND (LOWER(photo_url) LIKE '%founder.jpg'
          OR LOWER(photo_url) REGEXP 'member[1-4]\\.jpg$')`);
  } catch (err) { console.error('Team seed:', err.message); }

  // Client reviews (admin-managed, real reviews only). Not seeded: the
  // static cards on the home page stay as fallback until the first active
  // admin review exists, then admin reviews replace them.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS client_reviews (
      id BIGINT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      company VARCHAR(120) DEFAULT '',
      city VARCHAR(80) DEFAULT '',
      rating DECIMAL(2,1) DEFAULT 5.0,
      text TEXT,
      photo_url VARCHAR(600) DEFAULT '',
      photo_name VARCHAR(80), photo_mime VARCHAR(80), photo_data LONGBLOB,
      project_link VARCHAR(500) DEFAULT '',
      sort_order INT DEFAULT 0,
      active TINYINT DEFAULT 1,
      created_at BIGINT, updated_at BIGINT
    )`);

  // Weekly automatic backup snapshots (JSON, no secrets/binary files).
  // Stored in the database so they survive Vercel's ephemeral filesystem;
  // admin lists/downloads/deletes them from the Backups tab.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS backup_snapshots (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      created_at BIGINT NOT NULL,
      trigger_type VARCHAR(20) DEFAULT 'auto',
      filename VARCHAR(120),
      size_bytes INT DEFAULT 0,
      counts TEXT,
      data LONGTEXT
    )`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS site_settings (
      setting_key VARCHAR(80) PRIMARY KEY,
      setting_value TEXT,
      updated_at BIGINT
    )`);

  await ensureProjectsSeeded().catch(() => {}); // logged inside; GET /api/projects retries
  await ensureAnnouncements();

  // Keep analytics for 180 days only. Cleanup must never stop the website.
  try {
    const cutoff = Date.now() - 180 * 24 * 60 * 60 * 1000;
    await pool.query('DELETE FROM page_views WHERE ts < ?', [cutoff]);
    await pool.query('DELETE FROM analytics_events WHERE ts < ?', [cutoff]);
  } catch { /* ignore cleanup errors */ }

  await ensureIndexes();
  initialized = true;
}

// Hot-path indexes for existing databases. Idempotent: duplicate-index
// errors are expected on later boots and ignored; a failed index never
// stops the site (queries still work, just slower).
async function ensureIndexes() {
  const indexes = [
    ['leads', 'idx_leads_status_id', 'status, id'],
    ['leads', 'idx_leads_followup', 'follow_up_date'],
    ['applications', 'idx_applications_status_id', 'status, id'],
    ['projects', 'idx_projects_sort_id', 'sort_order, id'],
    ['projects', 'idx_projects_photo_name', 'photo_name'],
    ['announcements', 'idx_ann_active_updated', 'active, updated_at, id'],
    ['announcements', 'idx_ann_media_name', 'media_name'],
    ['announcements', 'idx_ann_photo_name', 'photo_name'],
    ['announcements', 'idx_ann_video_name', 'video_name'],
    ['chatbot_logs', 'idx_chat_id_desc', 'id'],
    ['users', 'idx_users_status_id', 'status, id'],
    ['users', 'idx_users_reset_token', 'reset_token_hash'],
    ['email_subscribers', 'idx_subscribers_status_created', 'status, created_at'],
    ['email_campaigns', 'idx_campaigns_created', 'created_at'],
    ['page_views', 'idx_views_bot_ts', 'is_bot, ts'],
    ['analytics_events', 'idx_events_bot_ts', 'is_bot, ts'],
    ['team_members', 'idx_team_active_sort', 'active, sort_order, id'],
    ['team_members', 'idx_team_photo_name', 'photo_name'],
    ['client_reviews', 'idx_reviews_active_sort', 'active, sort_order, id'],
    ['client_reviews', 'idx_reviews_photo_name', 'photo_name'],
    ['backup_snapshots', 'idx_backups_created', 'created_at']
  ];
  for (const [table, name, cols] of indexes) {
    try { await pool.query(`CREATE INDEX ${name} ON ${table} (${cols})`); }
    catch (err) {
      if (!/duplicate|already exists/i.test(err.message || ''))
        console.error(`Index ${name}:`, err.message);
    }
  }
}

// --- Announcements: bulletproof table/column setup ---
// Older versions created this table without heading/subtitle/photo_*/video_*
// columns. On some MySQL hosts (e.g. TiDB) ALTER ... ADD LONGBLOB can fail;
// the old code swallowed that error and the next SELECT of the missing
// column crashed with 500. Now: check INFORMATION_SCHEMA, add only what is
// missing, log real errors, and report which columns actually exist so
// queries can adapt instead of crashing.
const ANNOUNCEMENT_COLUMNS = {
  id: 'BIGINT PRIMARY KEY', title: 'VARCHAR(150)', heading: 'VARCHAR(200)',
  subtitle: 'VARCHAR(500)', text: 'TEXT', button_text: 'VARCHAR(60)',
  button_link: 'VARCHAR(500)', media_type: "VARCHAR(20) DEFAULT 'none'",
  media_url: 'VARCHAR(600)', media_name: 'VARCHAR(80)', media_mime: 'VARCHAR(80)',
  media_data: 'LONGBLOB', photo_url: 'VARCHAR(600)', photo_name: 'VARCHAR(80)',
  photo_mime: 'VARCHAR(80)', photo_data: 'LONGBLOB',
  photo_zoom: 'INT DEFAULT 100', photo_x: 'INT DEFAULT 50',
  photo_y: 'INT DEFAULT 50', photo_fit: "VARCHAR(10) DEFAULT 'contain'",
  video_type: "VARCHAR(20) DEFAULT 'none'", video_url: 'VARCHAR(600)',
  video_name: 'VARCHAR(80)', video_mime: 'VARCHAR(80)', video_data: 'LONGBLOB',
  active: 'TINYINT DEFAULT 1', created_at: 'BIGINT', updated_at: 'BIGINT'
};
let annPromise = null;
let annColumns = null;

async function ensureAnnouncements() {
  if (annColumns) return annColumns;
  if (annPromise) return annPromise;
  annPromise = (async () => {
    const defs = Object.entries(ANNOUNCEMENT_COLUMNS).map(([n, d]) => `${n} ${d}`).join(',\n      ');
    await pool.query(`CREATE TABLE IF NOT EXISTS announcements (\n      ${defs}\n    )`);
    let existing = new Set();
    try {
      const [rows] = await pool.query(
        `SELECT COLUMN_NAME AS name FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'announcements'`);
      existing = new Set(rows.map((r) => String(r.name).toLowerCase()));
    } catch (err) {
      console.error('Announcements column check failed:', err.message);
    }
    for (const [name, def] of Object.entries(ANNOUNCEMENT_COLUMNS)) {
      if (name === 'id' || existing.has(name)) continue;
      try {
        await pool.query(`ALTER TABLE announcements ADD COLUMN ${name} ${def}`);
        existing.add(name);
        console.log(`Announcements: added missing column ${name}`);
      } catch (err) {
        // Do not crash: queries adapt to the columns that exist.
        console.error(`Announcements: could not add column ${name}:`, err.message);
      }
    }
    annColumns = existing.size ? existing : new Set(Object.keys(ANNOUNCEMENT_COLUMNS));
    return annColumns;
  })().catch((err) => { annPromise = null; throw err; });
  return annPromise;
}

module.exports = { pool, initDB, ensureAnnouncements, ensureProjectsSeeded };