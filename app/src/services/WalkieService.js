/**
 * WalkieService.js
 * URL WebSocket diambil dari ServerConfig — bisa diubah dari pengaturan.
 */

import { EventEmitter } from 'events';
import { ServerConfig } from './ServerConfig';

class WalkieService extends EventEmitter {
  constructor() {
    super();
    this.ws = null;
    this.token = null;
    this.reconnectTimer = null;
    this.isConnected = false;
    this.isTalking = false;
    this.currentChannel = null;
  }

  async connect(token) {
    this.token = token;
    this._openSocket();
  }

  async _openSocket() {
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
    }

    const wsUrl = await ServerConfig.getWsUrl();
    this.ws = new WebSocket(wsUrl);
    this.ws.binaryType = 'arraybuffer';

    this.ws.onopen = () => {
      console.log('[Walkie] WebSocket terhubung ke', wsUrl);
      this.isConnected = true;
      clearTimeout(this.reconnectTimer);
      this.emit('connected');
      this.ws.send(JSON.stringify({ type: 'join', token: this.token }));
    };

    this.ws.onmessage = (event) => {
      if (event.data instanceof ArrayBuffer) {
        this.emit('audio_chunk', event.data);
        return;
      }
      let msg;
      try { msg = JSON.parse(event.data); } catch { return; }
      this._handleMessage(msg);
    };

    this.ws.onerror = (err) => {
      console.error('[Walkie] Error:', err.message);
      this.emit('error', err);
    };

    this.ws.onclose = () => {
      console.log('[Walkie] Terputus, reconnect dalam 3 detik...');
      this.isConnected = false;
      this.isTalking = false;
      this.emit('disconnected');
      this.reconnectTimer = setTimeout(() => this._openSocket(), 3000);
    };
  }

  _handleMessage(msg) {
    switch (msg.type) {
      case 'joined':          this.currentChannel = msg.channel; this.emit('joined', msg); break;
      case 'channel_switched':this.currentChannel = msg.channel; this.emit('channel_switched', msg); break;
      case 'ptt_start':       this.emit('someone_talking', msg); break;
      case 'ptt_stop':        this.emit('someone_stopped', msg); break;
      case 'channel_busy':    this.emit('channel_busy', msg); break;
      case 'user_joined':     this.emit('user_joined', msg); break;
      case 'user_left':       this.emit('user_left', msg); break;
      case 'online_update':   this.emit('online_update', msg.users); break;
      case 'error':           this.emit('server_error', msg.message); break;
    }
  }

  startTalking(isBroadcast = false) {
    if (!this.isConnected || this.isTalking) return false;
    this.isTalking = true;
    this._send({ type: 'ptt_start', broadcast: isBroadcast });
    this.emit('ptt_started');
    return true;
  }

  stopTalking() {
    if (!this.isTalking) return;
    this.isTalking = false;
    this._send({ type: 'ptt_stop' });
    this.emit('ptt_stopped');
  }

  sendAudioChunk(buffer) {
    if (!this.isConnected || !this.isTalking) return;
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(buffer);
  }

  switchChannel(channel) {
    this._send({ type: 'switch_channel', channel });
  }

  _send(obj) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(obj));
    }
  }

  disconnect() {
    clearTimeout(this.reconnectTimer);
    if (this.ws) { this.ws.onclose = null; this.ws.close(); }
    this.isConnected = false;
    this.isTalking = false;
  }
}

export default new WalkieService();
