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
  : ['http://localhost:5173', 'http://localhost:5174', 'http://localhost:5175']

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

  // Auto-create audit_logs table if missing
  try {
    const pool = require('./db/connection')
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
