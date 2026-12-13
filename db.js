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

  initialized = true;
}

module.exports = { pool, initDB };