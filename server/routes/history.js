const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');

const recordingsDir = process.env.RECORDINGS_DIR || './recordings';
const logFile = path.join(recordingsDir, 'recordings.json');

function authMiddleware(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
  try {
    req.user = jwt.verify(auth.slice(7), process.env.JWT_SECRET || 'secret');
    next();
  } catch {
    res.status(401).json({ error: 'Token tidak valid' });
  }
}

// GET /api/history?channel=umum&limit=50&page=1
router.get('/', authMiddleware, (req, res) => {
  let log = [];
  if (fs.existsSync(logFile)) {
    try { log = JSON.parse(fs.readFileSync(logFile, 'utf8')); } catch {}
  }

  const { channel, limit = 50, page = 1 } = req.query;

  // Filter berdasarkan channel jika bukan lurah/camat
  let filtered = log;
  if (channel) {
    filtered = log.filter(r => r.channel === channel);
  } else if (req.user.role !== 'lurah' && req.user.role !== 'camat') {
    // Petugas hanya lihat channel unitnya sendiri + broadcast + umum
    filtered = log.filter(r =>
      r.channel === req.user.unit ||
      r.channel === 'broadcast' ||
      r.channel === 'umum'
    );
  }

  const total = filtered.length;
  const start = (parseInt(page) - 1) * parseInt(limit);
  const items = filtered.slice(start, start + parseInt(limit));

  res.json({ total, page: parseInt(page), limit: parseInt(limit), items });
});

module.exports = router;
