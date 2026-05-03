const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');

const DATA_DIR = path.join(__dirname, '../data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

function loadUsers() {
  if (!fs.existsSync(USERS_FILE)) return [];
  try { return JSON.parse(fs.readFileSync(USERS_FILE, 'utf8')); }
  catch { return []; }
}

function saveUsers(users) {
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
}

function authAdmin(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const payload = jwt.verify(auth.slice(7), process.env.JWT_SECRET || 'secret');
    if (payload.role !== 'camat' && payload.role !== 'lurah') {
      return res.status(403).json({ error: 'Hanya admin yang bisa akses' });
    }
    req.user = payload;
    next();
  } catch {
    res.status(401).json({ error: 'Token tidak valid' });
  }
}

// Seed pengguna default jika belum ada
function seedIfEmpty() {
  const users = loadUsers();
  if (users.length === 0) {
    const defaultUsers = [
      { userId: 'camat001', name: 'Camat Medan Johor', role: 'camat', unit: 'umum', pinHash: bcrypt.hashSync('1234', 10) },
      { userId: 'lurah_kwala', name: 'Lurah Kwala Bekala', role: 'lurah', unit: 'kwala_bekala', pinHash: bcrypt.hashSync('1111', 10) },
      { userId: 'lurah_gedung', name: 'Lurah Gedung Johor', role: 'lurah', unit: 'gedung_johor', pinHash: bcrypt.hashSync('2222', 10) },
      { userId: 'petugas_kwala_1', name: 'Petugas 1 Kwala', role: 'petugas', unit: 'kwala_bekala', pinHash: bcrypt.hashSync('0001', 10) },
      { userId: 'petugas_gedung_1', name: 'Petugas 1 Gedung', role: 'petugas', unit: 'gedung_johor', pinHash: bcrypt.hashSync('0002', 10) },
    ];
    saveUsers(defaultUsers);
    console.log('[Users] Pengguna default sudah dibuat. Ganti PIN sebelum deploy!');
  }
}
seedIfEmpty();

// GET /api/users
router.get('/', authAdmin, (req, res) => {
  const users = loadUsers().map(u => ({ ...u, pinHash: undefined }));
  res.json(users);
});

// POST /api/users - tambah pengguna baru
router.post('/', authAdmin, (req, res) => {
  const { name, role, unit, pin } = req.body;
  if (!name || !role || !pin) return res.status(400).json({ error: 'name, role, dan pin wajib diisi' });

  const users = loadUsers();
  const userId = uuidv4().slice(0, 8);
  const newUser = { userId, name, role, unit: unit || 'umum', pinHash: bcrypt.hashSync(pin.toString(), 10) };
  users.push(newUser);
  saveUsers(users);
  res.json({ userId, name, role, unit: newUser.unit });
});

// PUT /api/users/:userId - update PIN
router.put('/:userId', authAdmin, (req, res) => {
  const { pin, name } = req.body;
  const users = loadUsers();
  const idx = users.findIndex(u => u.userId === req.params.userId);
  if (idx === -1) return res.status(404).json({ error: 'Pengguna tidak ditemukan' });
  if (pin) users[idx].pinHash = bcrypt.hashSync(pin.toString(), 10);
  if (name) users[idx].name = name;
  saveUsers(users);
  res.json({ success: true });
});

// DELETE /api/users/:userId
router.delete('/:userId', authAdmin, (req, res) => {
  let users = loadUsers();
  const before = users.length;
  users = users.filter(u => u.userId !== req.params.userId);
  if (users.length === before) return res.status(404).json({ error: 'Pengguna tidak ditemukan' });
  saveUsers(users);
  res.json({ success: true });
});

module.exports = router;
