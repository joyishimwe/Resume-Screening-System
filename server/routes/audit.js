const express = require('express')
const pool    = require('../db/connection')
const auth    = require('../middleware/auth')

const router = express.Router()

// ── Helper: insert an audit log entry ────────────────────────────────────────
async function log(action, entity_type, entity_id, performed_by, performed_by_role, detail = null, ip = null) {
  try {
    await pool.query(
      `INSERT INTO audit_logs (action, entity_type, entity_id, performed_by, performed_by_role, detail, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [action, entity_type, entity_id || null, performed_by || null, performed_by_role || null, detail || null, ip || null]
    )
  } catch (err) {
    // Never crash the main request because of audit failure
    console.error('[audit]', err.message)
  }
}

// ── GET /api/audit — admin only ───────────────────────────────────────────────
router.get('/', auth(['admin']), async (req, res) => {
  try {
    const { action, entity_type, from, to, search, limit = 200 } = req.query

    let sql = `
      SELECT al.*,
        COALESCE(u.full_name, c.full_name) AS actor_name,
        COALESCE(u.email,     c.email)     AS actor_email
      FROM audit_logs al
      LEFT JOIN users      u ON al.performed_by = u.id      AND al.performed_by_role IN ('admin','recruiter')
      LEFT JOIN candidates c ON al.performed_by = c.id      AND al.performed_by_role = 'candidate'
      WHERE 1=1
    `
    const params = []

    if (action)      { sql += ' AND al.action = ?';                params.push(action) }
    if (entity_type) { sql += ' AND al.entity_type = ?';           params.push(entity_type) }
    if (from)        { sql += ' AND al.created_at >= ?';           params.push(from) }
    if (to)          { sql += ' AND al.created_at <= ?';           params.push(to + ' 23:59:59') }
    if (search)      { sql += ' AND (al.detail LIKE ? OR COALESCE(u.full_name, c.full_name) LIKE ? OR COALESCE(u.email, c.email) LIKE ?)'; params.push(`%${search}%`, `%${search}%`, `%${search}%`) }

    sql += ' ORDER BY al.created_at DESC LIMIT ?'
    params.push(parseInt(limit) || 200)

    const [rows] = await pool.query(sql, params)
    res.json(rows)
  } catch (err) {
    console.error(err)
    res.status(500).json({ message: 'Server error.' })
  }
})

// ── GET /api/audit/stats — summary counts ────────────────────────────────────
router.get('/stats', auth(['admin']), async (req, res) => {
  try {
    const [[{ total }]]    = await pool.query('SELECT COUNT(*) AS total FROM audit_logs')
    const [[{ today }]]    = await pool.query("SELECT COUNT(*) AS today FROM audit_logs WHERE DATE(created_at) = CURDATE()")
    const [byAction]       = await pool.query('SELECT action, COUNT(*) AS cnt FROM audit_logs GROUP BY action ORDER BY cnt DESC LIMIT 10')
    const [byEntity]       = await pool.query('SELECT entity_type, COUNT(*) AS cnt FROM audit_logs GROUP BY entity_type ORDER BY cnt DESC')
    const [recent7]        = await pool.query(`
      SELECT DATE(created_at) AS day, COUNT(*) AS cnt
      FROM audit_logs
      WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
      GROUP BY DATE(created_at)
      ORDER BY day ASC
    `)
    res.json({ total, today, byAction, byEntity, recent7 })
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

module.exports = router
module.exports.log = log
