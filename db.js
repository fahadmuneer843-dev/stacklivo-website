const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT || 4000),
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE || 'test',
  ssl: { rejectUnauthorized: true },
  waitForConnections: true,
  connectionLimit: 5
});

let initialized = false;

async function initDB() {
  if (initialized) return;

  await pool.query(`
    CREATE TABLE IF NOT EXISTS leads (
      id BIGINT PRIMARY KEY,
      date VARCHAR(40),
      name VARCHAR(100),
      email VARCHAR(120),
      phone VARCHAR(30),
      service VARCHAR(80),
      message TEXT
    )
  `);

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

  // Keep analytics for 180 days only. Cleanup must never stop the website.
  try {
    const cutoff = Date.now() - 180 * 24 * 60 * 60 * 1000;
    await pool.query('DELETE FROM page_views WHERE ts < ?', [cutoff]);
    await pool.query('DELETE FROM analytics_events WHERE ts < ?', [cutoff]);
  } catch { /* ignore cleanup errors */ }

  initialized = true;
}

module.exports = { pool, initDB };