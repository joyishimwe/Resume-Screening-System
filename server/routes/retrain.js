const express = require('express')
const { spawn } = require('child_process')
const path    = require('path')
const auth    = require('../middleware/auth')
const { log } = require('./audit')

const router  = express.Router()
const ML_API  = process.env.ML_API_URL || 'http://localhost:5001'
const ML_DIR  = path.join(__dirname, '../../ml')

// POST /api/retrain — admin triggers model retraining then hot-reloads
router.post('/', auth(['admin']), async (req, res) => {
  const adminName = req.user.name || req.user.email

  // Stream output back via SSE so the UI can show live progress
  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')
  res.flushHeaders()

  const send = (type, data) => {
    res.write(`data: ${JSON.stringify({ type, ...data })}\n\n`)
  }

  send('info', { message: '🚀 Starting model retraining...' })
  await log('retrain_started', 'model', null, req.user.id, 'admin', `Admin ${adminName} triggered retraining`)

  const python = process.platform === 'win32' ? 'python' : 'python3'
  const proc   = spawn(python, ['train.py'], { cwd: ML_DIR })

  proc.stdout.on('data', (chunk) => {
    const lines = chunk.toString().split('\n').filter(l => l.trim())
    lines.forEach(line => send('log', { message: line }))
  })

  proc.stderr.on('data', (chunk) => {
    const lines = chunk.toString().split('\n').filter(l => l.trim())
    lines.forEach(line => send('warn', { message: line }))
  })

  proc.on('close', async (code) => {
    if (code !== 0) {
      send('error', { message: `❌ Training failed (exit code ${code})` })
      await log('retrain_failed', 'model', null, req.user.id, 'admin', `Training exited with code ${code}`)
      res.end()
      return
    }

    send('info', { message: '✅ Training complete. Reloading models...' })

    // Hot-reload the ML API
    try {
      const mlRes = await fetch(`${ML_API}/reload`, { method: 'POST' })
      const mlData = await mlRes.json()
      if (mlRes.ok) {
        send('success', {
          message: `🎉 Models reloaded! Accuracy: ${mlData.accuracy}%  CV: ${mlData.cv_mean}%`,
          accuracy:   mlData.accuracy,
          cv_mean:    mlData.cv_mean,
          n_features: mlData.n_features,
          roles:      mlData.roles,
        })
        await log('retrain_complete', 'model', null, req.user.id, 'admin',
          `Retrain complete. accuracy=${mlData.accuracy}% cv=${mlData.cv_mean}%`)
      } else {
        send('warn', { message: `⚠️ Training done but reload failed: ${mlData.error || 'unknown'}` })
      }
    } catch (err) {
      send('warn', { message: `⚠️ Training done but ML API reload failed: ${err.message}` })
    }

    res.end()
  })

  proc.on('error', (err) => {
    send('error', { message: `❌ Failed to start training: ${err.message}` })
    res.end()
  })
})

// GET /api/retrain/status — current model metadata from ML API
router.get('/status', auth(['admin']), async (req, res) => {
  try {
    const r = await fetch(`${ML_API}/health`)
    if (!r.ok) return res.status(503).json({ message: 'ML API not reachable.' })
    res.json(await r.json())
  } catch {
    res.status(503).json({ message: 'ML API is offline.' })
  }
})

module.exports = router
