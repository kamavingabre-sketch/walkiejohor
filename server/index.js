require('dotenv').config();
const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const authRouter = require('./routes/auth');
const historyRouter = require('./routes/history');
const usersRouter = require('./routes/users');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(cors());
app.use(express.json());
app.use('/recordings', express.static(path.join(__dirname, 'recordings')));
app.use('/api/auth', authRouter);
app.use('/api/history', historyRouter);
app.use('/api/users', usersRouter);

// Pastikan folder recordings ada
const recordingsDir = process.env.RECORDINGS_DIR || './recordings';
if (!fs.existsSync(recordingsDir)) fs.mkdirSync(recordingsDir, { recursive: true });

// ─────────────────────────────────────────────
// CHANNEL DEFINITIONS
// ─────────────────────────────────────────────
const CHANNELS = {
  'umum':         { name: 'Umum Kecamatan',         color: '#1565C0' },
  'kwala_bekala': { name: 'Kwala Bekala',            color: '#2E7D32' },
  'gedung_johor': { name: 'Gedung Johor',            color: '#6A1B9A' },
  'pangkalan_masyhur': { name: 'Pangkalan Masyhur',  color: '#AD1457' },
  'suka_maju':    { name: 'Suka Maju',               color: '#E65100' },
  'gedung_arca':  { name: 'Gedung Arca',             color: '#00695C' },
  'titi_kuning':  { name: 'Titi Kuning',             color: '#5D4037' },
  'broadcast':    { name: 'SIARAN DARURAT',          color: '#C62828' },
};

// ─────────────────────────────────────────────
// IN-MEMORY STATE
// ─────────────────────────────────────────────

// Map: ws -> { userId, name, role, unit, channel, isTalking }
const clients = new Map();

// Map: channel -> Set<ws>  (siapa saja di channel ini)
const channelMembers = new Map();
Object.keys(CHANNELS).forEach(ch => channelMembers.set(ch, new Set()));

// Siapa yang sedang PTT per channel (hanya satu pada satu waktu)
const activeSpeaker = new Map(); // channel -> ws

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────
function broadcast(channel, message, excludeWs = null) {
  const members = channelMembers.get(channel);
  if (!members) return;
  const data = JSON.stringify(message);
  members.forEach(ws => {
    if (ws !== excludeWs && ws.readyState === WebSocket.OPEN) {
      ws.send(data);
    }
  });
}

function broadcastAll(message, excludeWs = null) {
  const data = JSON.stringify(message);
  clients.forEach((info, ws) => {
    if (ws !== excludeWs && ws.readyState === WebSocket.OPEN) {
      ws.send(data);
    }
  });
}

function sendOnlineList(targetWs) {
  const list = [];
  clients.forEach((info) => {
    list.push({ userId: info.userId, name: info.name, role: info.role, unit: info.unit, channel: info.channel, isTalking: info.isTalking });
  });
  if (targetWs && targetWs.readyState === WebSocket.OPEN) {
    targetWs.send(JSON.stringify({ type: 'online_list', users: list }));
  }
}

function getChannelList() {
  const result = {};
  Object.entries(CHANNELS).forEach(([id, info]) => {
    result[id] = { ...info, members: channelMembers.get(id)?.size || 0 };
  });
  return result;
}

// Simpan rekaman audio chunk ke file
function saveRecording(channel, userId, userName, chunks) {
  const filename = `${Date.now()}_${channel}_${userId}.opus`;
  const filepath = path.join(recordingsDir, filename);
  const buffer = Buffer.concat(chunks);
  fs.writeFileSync(filepath, buffer);
  
  // Simpan metadata ke log JSON
  const logFile = path.join(recordingsDir, 'recordings.json');
  let log = [];
  if (fs.existsSync(logFile)) {
    try { log = JSON.parse(fs.readFileSync(logFile, 'utf8')); } catch {}
  }
  log.unshift({
    id: uuidv4(),
    filename,
    channel,
    userId,
    userName,
    timestamp: new Date().toISOString(),
    size: buffer.length
  });
  // Simpan max 500 rekaman terakhir
  if (log.length > 500) log = log.slice(0, 500);
  fs.writeFileSync(logFile, JSON.stringify(log, null, 2));
  
  return filename;
}

// ─────────────────────────────────────────────
// WEBSOCKET HANDLER
// ─────────────────────────────────────────────
wss.on('connection', (ws) => {
  console.log('[WS] Koneksi baru masuk');

  // Buffer audio per koneksi
  ws._audioChunks = [];

  ws.on('message', (rawData, isBinary) => {
    // ── Binary: streaming audio PTT ──
    if (isBinary) {
      const info = clients.get(ws);
      if (!info || !info.isTalking) return;

      ws._audioChunks.push(rawData);

      // Forward audio ke semua anggota channel secara real-time
      const targetChannels = info.isBroadcast
        ? Array.from(channelMembers.keys())
        : [info.channel];

      targetChannels.forEach(ch => {
        const members = channelMembers.get(ch);
        if (!members) return;
        members.forEach(memberWs => {
          if (memberWs !== ws && memberWs.readyState === WebSocket.OPEN) {
            memberWs.send(rawData); // forward binary langsung
          }
        });
      });
      return;
    }

    // ── Text: JSON messages ──
    let msg;
    try { msg = JSON.parse(rawData.toString()); }
    catch { return; }

    const { type } = msg;

    // ── JOIN: autentikasi & masuk channel ──
    if (type === 'join') {
      const { token, channel } = msg;
      const userData = verifyToken(token);
      if (!userData) {
        ws.send(JSON.stringify({ type: 'error', message: 'Token tidak valid' }));
        ws.close();
        return;
      }

      const targetChannel = (userData.role === 'lurah' || userData.role === 'camat')
        ? (channel || 'umum')
        : (userData.unit || 'umum');

      clients.set(ws, {
        userId: userData.userId,
        name: userData.name,
        role: userData.role,
        unit: userData.unit,
        channel: targetChannel,
        isTalking: false,
        isBroadcast: false,
      });

      channelMembers.get(targetChannel)?.add(ws);

      ws.send(JSON.stringify({
        type: 'joined',
        channel: targetChannel,
        channelInfo: CHANNELS[targetChannel],
        channels: getChannelList(),
      }));

      broadcast(targetChannel, {
        type: 'user_joined',
        userId: userData.userId,
        name: userData.name,
        role: userData.role,
        channel: targetChannel,
      }, ws);

      broadcastAll({ type: 'online_update', users: getOnlineUsers() });
      console.log(`[WS] ${userData.name} (${userData.role}) bergabung ke #${targetChannel}`);
    }

    // ── SWITCH_CHANNEL ──
    else if (type === 'switch_channel') {
      const info = clients.get(ws);
      if (!info) return;

      // Hanya lurah/camat boleh pindah channel bebas
      if (info.role !== 'lurah' && info.role !== 'camat') {
        ws.send(JSON.stringify({ type: 'error', message: 'Tidak punya izin pindah channel' }));
        return;
      }

      const oldChannel = info.channel;
      const newChannel = msg.channel;
      if (!CHANNELS[newChannel] || newChannel === 'broadcast') return;

      channelMembers.get(oldChannel)?.delete(ws);
      channelMembers.get(newChannel)?.add(ws);
      info.channel = newChannel;

      broadcast(oldChannel, { type: 'user_left', userId: info.userId, name: info.name });
      ws.send(JSON.stringify({ type: 'channel_switched', channel: newChannel, channelInfo: CHANNELS[newChannel] }));
      broadcast(newChannel, { type: 'user_joined', userId: info.userId, name: info.name, role: info.role, channel: newChannel }, ws);
    }

    // ── PTT_START: mulai bicara ──
    else if (type === 'ptt_start') {
      const info = clients.get(ws);
      if (!info) return;

      const isBroadcast = msg.broadcast === true && (info.role === 'lurah' || info.role === 'camat');
      const targetChannel = isBroadcast ? 'broadcast' : info.channel;

      // Cek apakah channel sudah ada yang bicara
      if (activeSpeaker.has(targetChannel)) {
        ws.send(JSON.stringify({ type: 'channel_busy', channel: targetChannel }));
        return;
      }

      activeSpeaker.set(targetChannel, ws);
      info.isTalking = true;
      info.isBroadcast = isBroadcast;
      ws._audioChunks = [];

      const notifyMsg = {
        type: 'ptt_start',
        userId: info.userId,
        name: info.name,
        role: info.role,
        channel: targetChannel,
        isBroadcast,
      };

      if (isBroadcast) {
        broadcastAll(notifyMsg, ws);
      } else {
        broadcast(targetChannel, notifyMsg, ws);
      }
    }

    // ── PTT_STOP: selesai bicara, simpan rekaman ──
    else if (type === 'ptt_stop') {
      const info = clients.get(ws);
      if (!info || !info.isTalking) return;

      const targetChannel = info.isBroadcast ? 'broadcast' : info.channel;
      activeSpeaker.delete(targetChannel);
      info.isTalking = false;

      let filename = null;
      if (ws._audioChunks.length > 0) {
        filename = saveRecording(targetChannel, info.userId, info.name, ws._audioChunks);
        ws._audioChunks = [];
      }

      const stopMsg = {
        type: 'ptt_stop',
        userId: info.userId,
        name: info.name,
        channel: targetChannel,
        recording: filename ? `/recordings/${filename}` : null,
        timestamp: new Date().toISOString(),
      };

      if (info.isBroadcast) {
        broadcastAll(stopMsg, ws);
      } else {
        broadcast(targetChannel, stopMsg, ws);
      }

      ws.send(JSON.stringify(stopMsg));
      info.isBroadcast = false;
    }

    // ── GET_ONLINE ──
    else if (type === 'get_online') {
      sendOnlineList(ws);
    }
  });

  ws.on('close', () => {
    const info = clients.get(ws);
    if (info) {
      channelMembers.get(info.channel)?.delete(ws);
      
      // Lepas PTT jika sedang bicara
      if (info.isTalking) {
        const ch = info.isBroadcast ? 'broadcast' : info.channel;
        activeSpeaker.delete(ch);
        broadcast(info.channel, { type: 'ptt_stop', userId: info.userId, name: info.name, channel: info.channel });
      }

      broadcast(info.channel, { type: 'user_left', userId: info.userId, name: info.name });
      clients.delete(ws);
      broadcastAll({ type: 'online_update', users: getOnlineUsers() });
      console.log(`[WS] ${info.name} disconnect`);
    }
  });

  ws.on('error', (err) => console.error('[WS] Error:', err.message));
});

function getOnlineUsers() {
  const users = [];
  clients.forEach((info) => {
    users.push({ userId: info.userId, name: info.name, role: info.role, unit: info.unit, channel: info.channel, isTalking: info.isTalking });
  });
  return users;
}

// ─────────────────────────────────────────────
// JWT HELPER (inline sederhana)
// ─────────────────────────────────────────────
const jwt = require('jsonwebtoken');
function verifyToken(token) {
  try {
    return jwt.verify(token, process.env.JWT_SECRET || 'secret');
  } catch {
    return null;
  }
}

// ─────────────────────────────────────────────
// REST: health check & channel list
// ─────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({ status: 'ok', connections: clients.size, channels: getChannelList() });
});

app.get('/api/channels', (req, res) => {
  res.json(getChannelList());
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`\n🎙️  Walkie Johor Server berjalan di port ${PORT}`);
  console.log(`   Channels: ${Object.keys(CHANNELS).join(', ')}\n`);
});
