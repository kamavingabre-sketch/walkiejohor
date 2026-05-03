const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const USERS_FILE = path.join(__dirname, '../data/users.json');

function loadUsers() {
  if (!fs.existsSync(USERS_FILE)) return [];
  try { return JSON.parse(fs.readFileSync(USERS_FILE, 'utf8')); }
  catch { return []; }
}

// POST /api/auth/login
// Body: { userId, pin }
router.post('/login', (req, res) => {
  const { userId, pin } = req.body;
  if (!userId || !pin) return res.status(400).json({ error: 'userId dan pin wajib diisi' });

  const users = loadUsers();
  const user = users.find(u => u.userId === userId);

  if (!user) return res.status(401).json({ error: 'Pengguna tidak ditemukan' });

  const valid = bcrypt.compareSync(pin.toString(), user.pinHash);
  if (!valid) return res.status(401).json({ error: 'PIN salah' });

  const token = jwt.sign(
    { userId: user.userId, name: user.name, role: user.role, unit: user.unit },
    process.env.JWT_SECRET || 'secret',
    { expiresIn: '7d' }
  );

  res.json({
    token,
    user: { userId: user.userId, name: user.name, role: user.role, unit: user.unit }
  });
});

// GET /api/auth/me (verifikasi token)
router.get('/me', (req, res) => {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return res.status(401).json({ error: 'Tidak ada token' });
  try {
    const payload = jwt.verify(auth.slice(7), process.env.JWT_SECRET || 'secret');
    res.json({ user: payload });
  } catch {
    res.status(401).json({ error: 'Token tidak valid atau kadaluarsa' });
  }
});

module.exports = router;
