require('dotenv').config()
const express = require('express')
const cors    = require('cors')
const path    = require('path')

const authRoutes         = require('./routes/auth')
const userRoutes         = require('./routes/users')
const jobRoutes          = require('./routes/jobs')
const applicationRoutes  = require('./routes/applications')
const candidateRoutes    = require('./routes/candidates')
const resumeRoutes       = require('./routes/resume')
const screeningRoutes    = require('./routes/screening')
const notificationRoutes = require('./routes/notifications')
const auditRoutes        = require('./routes/audit')
const retrainRoutes      = require('./routes/retrain')

const app  = express()
const PORT = process.env.PORT || 5000

// ── CORS ──────────────────────────────────────────────────────────────────────
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',')
  : [
      'http://localhost:5173',
      'http://localhost:5174',
      'http://localhost:5175',
      'https://resume-screening-system-theta.vercel.app',
      'https://resume-screening-system-git-main-joyishimwe.vercel.app',
      'https://resume-screening-system-bijstcgpy-joyishimwe.vercel.app'
    ]

app.use(cors({ origin: allowedOrigins, credentials: true }))
app.use(express.json())
app.use('/uploads', express.static(path.join(__dirname, 'uploads')))

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api/auth',          authRoutes)
app.use('/api/users',         userRoutes)
app.use('/api/jobs',          jobRoutes)
app.use('/api/applications',  applicationRoutes)
app.use('/api/candidates',    candidateRoutes)
app.use('/api/resume',        resumeRoutes)
app.use('/api/screening',     screeningRoutes)
app.use('/api/notifications', notificationRoutes)
app.use('/api/audit',         auditRoutes)
app.use('/api/retrain',       retrainRoutes)

app.get('/api/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }))

// ── Start ─────────────────────────────────────────────────────────────────────
app.listen(PORT, async () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`)

  // Auto-create all tables if missing
  try {
    const pool = require('./db/connection')

    await pool.query(`CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      full_name VARCHAR(100) NOT NULL,
      email VARCHAR(100) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      phone VARCHAR(20),
      role ENUM('admin','recruiter') DEFAULT 'recruiter',
      department VARCHAR(100),
      is_active TINYINT(1) DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`)

    await pool.query(`CREATE TABLE IF NOT EXISTS candidates (
      id INT AUTO_INCREMENT PRIMARY KEY,
      full_name VARCHAR(100) NOT NULL,
      email VARCHAR(100) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      phone VARCHAR(20),
      address VARCHAR(255),
      date_of_birth DATE,
      gender ENUM('male','female','other'),
      education ENUM('high_school','a2','diploma','bachelor','master','phd'),
      field_of_study VARCHAR(100),
      skills TEXT,
      experience INT DEFAULT 0,
      resume_path VARCHAR(255),
      resume_text LONGTEXT,
      is_active TINYINT(1) DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`)

    await pool.query(`CREATE TABLE IF NOT EXISTS jobs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(150) NOT NULL,
      description TEXT NOT NULL,
      required_skills TEXT NOT NULL,
      required_experience INT DEFAULT 0,
      required_education VARCHAR(100),
      required_field_of_study VARCHAR(100),
      location VARCHAR(100),
      job_type ENUM('full_time','part_time','contract','internship') DEFAULT 'full_time',
      deadline DATETIME NOT NULL,
      status ENUM('open','closed') DEFAULT 'open',
      created_by INT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (created_by) REFERENCES users(id)
    )`)

    await pool.query(`CREATE TABLE IF NOT EXISTS applications (
      id INT AUTO_INCREMENT PRIMARY KEY,
      candidate_id INT NOT NULL,
      job_id INT NOT NULL,
      resume_path VARCHAR(255),
      resume_text LONGTEXT,
      status ENUM('pending','shortlisted','not_shortlisted') DEFAULT 'pending',
      auto_applied TINYINT(1) DEFAULT 0,
      match_score DECIMAL(5,2) DEFAULT 0,
      screened_at TIMESTAMP NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (candidate_id) REFERENCES candidates(id),
      FOREIGN KEY (job_id) REFERENCES jobs(id),
      UNIQUE KEY unique_app (candidate_id, job_id)
    )`)

    await pool.query(`CREATE TABLE IF NOT EXISTS resume_features (
      id INT AUTO_INCREMENT PRIMARY KEY,
      application_id INT NOT NULL UNIQUE,
      extracted_skills TEXT,
      extracted_experience INT DEFAULT 0,
      extracted_education VARCHAR(150),
      matched_skills TEXT,
      match_confidence DECIMAL(5,2),
      predicted_role VARCHAR(100),
      FOREIGN KEY (application_id) REFERENCES applications(id)
    )`)

    await pool.query(`CREATE TABLE IF NOT EXISTS notifications (
      id INT AUTO_INCREMENT PRIMARY KEY,
      candidate_id INT NOT NULL,
      type ENUM('auto_applied','shortlisted','not_shortlisted','info') NOT NULL,
      title VARCHAR(200) NOT NULL,
      message TEXT NOT NULL,
      job_id INT,
      is_read TINYINT(1) DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (candidate_id) REFERENCES candidates(id),
      FOREIGN KEY (job_id) REFERENCES jobs(id)
    )`)

    await pool.query(`CREATE TABLE IF NOT EXISTS screening_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      application_id INT NOT NULL,
      action ENUM('auto_applied','screened','shortlisted','rejected','reviewed') NOT NULL,
      performed_by INT,
      note TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (application_id) REFERENCES applications(id)
    )`)

    await pool.query(`CREATE TABLE IF NOT EXISTS login_otps (
      id INT AUTO_INCREMENT PRIMARY KEY,
      email VARCHAR(100) NOT NULL,
      otp VARCHAR(10) NOT NULL,
      expires_at DATETIME NOT NULL,
      used TINYINT(1) DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_email (email)
    )`)

    await pool.query(`CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id INT AUTO_INCREMENT PRIMARY KEY,
      email VARCHAR(100) NOT NULL UNIQUE,
      token VARCHAR(100) NOT NULL,
      expires_at DATETIME NOT NULL,
      used TINYINT(1) DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`)

    console.log('✅ Core tables ready')

    // Seed default admin and recruiter if not exists
    const bcrypt = require('bcryptjs')
    const hash = await bcrypt.hash('Admin@1234', 10)
    await pool.query(`
      INSERT IGNORE INTO users (full_name, email, password_hash, role)
      VALUES ('Admin User', 'admin@rss.com', ?, 'admin')
    `, [hash])
    await pool.query(`
      INSERT IGNORE INTO users (full_name, email, password_hash, role)
      VALUES ('Recruiter User', 'recruiter@rss.com', ?, 'recruiter')
    `, [hash])
    console.log('✅ Default users seeded')
    await pool.query(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id                INT AUTO_INCREMENT PRIMARY KEY,
        action            VARCHAR(60)  NOT NULL,
        entity_type       VARCHAR(40)  NOT NULL,
        entity_id         INT          DEFAULT NULL,
        performed_by      INT          DEFAULT NULL,
        performed_by_role ENUM('admin','recruiter','candidate','system') DEFAULT 'system',
        detail            TEXT         DEFAULT NULL,
        ip_address        VARCHAR(45)  DEFAULT NULL,
        created_at        TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_action       (action),
        INDEX idx_entity_type  (entity_type),
        INDEX idx_created_at   (created_at),
        INDEX idx_performed_by (performed_by)
      )
    `)
    console.log('✅ audit_logs table ready')

    try {
      await pool.query(
        'ALTER TABLE jobs ADD COLUMN required_field_of_study VARCHAR(100) DEFAULT NULL'
      )
      console.log('✅ jobs.required_field_of_study column ready')
    } catch (e) {
      if (!String(e.message).includes('Duplicate column')) {
        console.warn('jobs.required_field_of_study migration:', e.message)
      }
    }
  } catch (e) {
    console.error('audit_logs table error:', e.message)
  }

  // Start automatic deadline checker
  try {
    const { startDeadlineChecker } = require('./jobs/deadlineChecker')
    startDeadlineChecker()
  } catch (e) {
    console.error('Deadline checker error:', e.message)
  }
})
