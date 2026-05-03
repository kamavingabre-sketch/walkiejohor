/**
 * useWalkie.js
 * Hook utama yang mengabstraksi semua logika PTT, audio, dan state koneksi.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import AudioRecorderPlayer from 'react-native-audio-recorder-player';
import { PermissionsAndroid, Platform, Vibration } from 'react-native';
import WalkieService from '../services/WalkieService';
import { BackgroundWalkie } from '../services/BackgroundWalkie';

const audioRecorderPlayer = new AudioRecorderPlayer();

export function useWalkie(token) {
  const [connected, setConnected] = useState(false);
  const [channel, setChannel] = useState(null);
  const [channelInfo, setChannelInfo] = useState(null);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [activeSpeaker, setActiveSpeaker] = useState(null); // { name, userId, isBroadcast }
  const [isRecording, setIsRecording] = useState(false);
  const [channelBusy, setChannelBusy] = useState(false);
  const [lastRecording, setLastRecording] = useState(null);

  // ─── INIT & EVENTS ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!token) return;

    requestPermissions().then(granted => {
      if (!granted) return;
      BackgroundWalkie.start(token);
    });

    WalkieService.on('connected', () => setConnected(true));
    WalkieService.on('disconnected', () => setConnected(false));

    WalkieService.on('joined', (msg) => {
      setChannel(msg.channel);
      setChannelInfo(msg.channelInfo);
    });

    WalkieService.on('channel_switched', (msg) => {
      setChannel(msg.channel);
      setChannelInfo(msg.channelInfo);
      setActiveSpeaker(null);
    });

    WalkieService.on('someone_talking', (msg) => {
      setActiveSpeaker({ name: msg.name, userId: msg.userId, isBroadcast: msg.isBroadcast });
      if (msg.isBroadcast) Vibration.vibrate([0, 200, 100, 200]);
      BackgroundWalkie.updateNotification(`🔊 ${msg.name} sedang bicara...`);

      // Mulai playback audio incoming
      audioRecorderPlayer.startPlayer();
      audioRecorderPlayer.setVolume(1.0);
    });

    WalkieService.on('someone_stopped', (msg) => {
      setActiveSpeaker(null);
      setLastRecording(msg.recording);
      BackgroundWalkie.updateNotification('Kecamatan Medan Johor — mendengarkan...');
      audioRecorderPlayer.stopPlayer();
    });

    WalkieService.on('audio_chunk', (buffer) => {
      // Forward audio chunk ke player (stream)
      // Di React Native, stream audio butuh native module custom.
      // Implementasi penuh ada di android/app/src/main/java/.../AudioStreamModule.java
    });

    WalkieService.on('channel_busy', () => {
      setChannelBusy(true);
      setTimeout(() => setChannelBusy(false), 2000);
    });

    WalkieService.on('online_update', (users) => {
      setOnlineUsers(users);
    });

    return () => {
      WalkieService.removeAllListeners();
      BackgroundWalkie.stop();
    };
  }, [token]);

  // ─── PTT ────────────────────────────────────────────────────────────────────
  const startPTT = useCallback(async (isBroadcast = false) => {
    if (!connected || isRecording || activeSpeaker) return;

    const started = WalkieService.startTalking(isBroadcast);
    if (!started) return;

    setIsRecording(true);
    Vibration.vibrate(50);

    // Mulai rekam dari mikrofon
    await audioRecorderPlayer.startRecorder(undefined, {
      AudioSourceAndroid: 6, // MIC
      OutputFormatAndroid: 11, // OPUS (kecil, bagus untuk suara)
      AudioEncoderAndroid: 7, // OPUS
      SampleRateInHz: 16000,
      NumberOfChannels: 1,
      BitRate: 32000,
    });

    audioRecorderPlayer.addRecordBackListener((e) => {
      // Kirim chunk audio ke server setiap interval
      // e.currentMetering = level suara
    });
  }, [connected, isRecording, activeSpeaker]);

  const stopPTT = useCallback(async () => {
    if (!isRecording) return;

    const resultPath = await audioRecorderPlayer.stopRecorder();
    audioRecorderPlayer.removeRecordBackListener();
    
    WalkieService.stopTalking();
    setIsRecording(false);
    Vibration.vibrate(30);
    
    return resultPath;
  }, [isRecording]);

  const switchChannel = useCallback((channelId) => {
    WalkieService.switchChannel(channelId);
  }, []);

  return {
    connected,
    channel,
    channelInfo,
    onlineUsers,
    activeSpeaker,
    isRecording,
    channelBusy,
    lastRecording,
    startPTT,
    stopPTT,
    switchChannel,
  };
}

// ─── PERMISSIONS ──────────────────────────────────────────────────────────────
async function requestPermissions() {
  if (Platform.OS !== 'android') return true;
  const grants = await PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
    PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE,
    PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE,
  ]);
  return Object.values(grants).every(g => g === PermissionsAndroid.RESULTS.GRANTED);
}
