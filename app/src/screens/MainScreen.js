import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Pressable, ScrollView, Alert, Vibration,
} from 'react-native';
import { useWalkie } from '../hooks/useWalkie';

const CHANNEL_NAMES = {
  umum:             'Umum Kecamatan',
  kwala_bekala:     'Kwala Bekala',
  gedung_johor:     'Gedung Johor',
  pangkalan_masyhur:'Pangkalan Masyhur',
  suka_maju:        'Suka Maju',
  gedung_arca:      'Gedung Arca',
  titi_kuning:      'Titi Kuning',
};

const CHANNEL_COLORS = {
  umum:             '#1565C0',
  kwala_bekala:     '#2E7D32',
  gedung_johor:     '#6A1B9A',
  pangkalan_masyhur:'#AD1457',
  suka_maju:        '#E65100',
  gedung_arca:      '#00695C',
  titi_kuning:      '#5D4037',
};

export default function MainScreen({ route }) {
  const { token, user } = route.params;
  const isAdmin = user.role === 'lurah' || user.role === 'camat';

  const {
    connected, channel, channelInfo, onlineUsers,
    activeSpeaker, isRecording, channelBusy,
    startPTT, stopPTT, switchChannel,
  } = useWalkie(token);

  const [showChannels, setShowChannels] = useState(false);

  const handlePTTPress = () => {
    if (activeSpeaker && !isRecording) {
      Alert.alert('Channel Sibuk', `${activeSpeaker.name} sedang bicara`);
      return;
    }
    if (!isRecording) startPTT(false);
  };

  const handlePTTRelease = () => {
    if (isRecording) stopPTT();
  };

  const handleBroadcast = () => {
    if (!isAdmin) return;
    Alert.alert(
      'Siaran Darurat',
      'Suara akan dikirim ke SEMUA channel sekaligus. Lanjutkan?',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'SIARAN',
          style: 'destructive',
          onPress: () => { startPTT(true); setTimeout(stopPTT, 30000); }
        },
      ]
    );
  };

  const pttColor = isRecording
    ? '#C62828'
    : activeSpeaker
      ? '#F57F17'
      : connected
        ? '#1565C0'
        : '#37474F';

  const pttLabel = isRecording
    ? '🔴  SEDANG BICARA\nLepas untuk berhenti'
    : activeSpeaker
      ? `🔊 ${activeSpeaker.name}\nsedang bicara...`
      : connected
        ? 'Tahan untuk Bicara'
        : '⚠️ Menghubungkan...';

  return (
    <View style={s.container}>
      {/* STATUS BAR */}
      <View style={s.topBar}>
        <View style={[s.dot, { backgroundColor: connected ? '#4CAF50' : '#F44336' }]} />
        <Text style={s.topBarText}>
          {connected ? `#${channel || '...'} · ${channelInfo?.name || ''}` : 'Menghubungkan...'}
        </Text>
        <Text style={s.onlineCount}>{onlineUsers.length} online</Text>
      </View>

      {/* CHANNEL BANNER */}
      <View style={[s.channelBanner, { backgroundColor: CHANNEL_COLORS[channel] || '#1565C0' }]}>
        <Text style={s.channelName}>{CHANNEL_NAMES[channel] || channel}</Text>
        <Text style={s.roleBadge}>{user.role.toUpperCase()}</Text>
      </View>

      {/* ACTIVE SPEAKER INDICATOR */}
      {activeSpeaker && (
        <View style={[s.speakerBar, activeSpeaker.isBroadcast && s.speakerBarBroadcast]}>
          <Text style={s.speakerText}>
            {activeSpeaker.isBroadcast ? '📢 SIARAN DARURAT — ' : '🔊 '}
            {activeSpeaker.name}
          </Text>
        </View>
      )}

      {/* TOMBOL PTT UTAMA */}
      <View style={s.pttArea}>
        <Pressable
          onPressIn={handlePTTPress}
          onPressOut={handlePTTRelease}
          style={[s.pttBtn, { backgroundColor: pttColor, transform: isRecording ? [{ scale: 1.05 }] : [] }]}
          disabled={!connected}
        >
          <Text style={s.pttIcon}>{isRecording ? '🎙️' : '🎤'}</Text>
          <Text style={s.pttLabel}>{pttLabel}</Text>
        </Pressable>

        {channelBusy && (
          <Text style={s.busyMsg}>Channel sibuk, coba lagi</Text>
        )}
      </View>

      {/* PANEL BAWAH */}
      <View style={s.bottom}>
        {/* ONLINE USERS */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.userList}>
          {onlineUsers.map(u => (
            <View key={u.userId} style={[s.userChip, u.isTalking && s.userChipActive]}>
              <Text style={s.userChipText} numberOfLines={1}>{u.name.split(' ')[0]}</Text>
            </View>
          ))}
        </ScrollView>

        {/* ACTIONS */}
        <View style={s.actions}>
          {isAdmin && (
            <>
              <TouchableOpacity style={[s.actionBtn, s.btnBroadcast]} onPress={handleBroadcast}>
                <Text style={s.actionBtnText}>📢 Siaran Darurat</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.actionBtn} onPress={() => setShowChannels(!showChannels)}>
                <Text style={s.actionBtnText}>📻 Ganti Channel</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* CHANNEL SWITCHER (admin only) */}
        {showChannels && isAdmin && (
          <View style={s.channelList}>
            {Object.entries(CHANNEL_NAMES).map(([id, name]) => (
              <TouchableOpacity
                key={id}
                style={[s.channelItem, channel === id && s.channelItemActive]}
                onPress={() => { switchChannel(id); setShowChannels(false); }}
              >
                <View style={[s.channelDot, { backgroundColor: CHANNEL_COLORS[id] }]} />
                <Text style={s.channelItemText}>{name}</Text>
                {channel === id && <Text style={s.checkmark}>✓</Text>}
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container:    { flex: 1, backgroundColor: '#0D1B2A' },
  topBar: {
    flexDirection: 'row', alignItems: 'center',
    padding: 12, backgroundColor: '#1C2D3F',
  },
  dot:         { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
  topBarText:  { flex: 1, color: '#90A4AE', fontSize: 14 },
  onlineCount: { color: '#4CAF50', fontSize: 13 },

  channelBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 14,
  },
  channelName: { color: '#fff', fontSize: 18, fontWeight: '700' },
  roleBadge:   { color: 'rgba(255,255,255,0.8)', fontSize: 11, backgroundColor: 'rgba(0,0,0,0.25)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },

  speakerBar:          { backgroundColor: '#1B5E20', padding: 10, alignItems: 'center' },
  speakerBarBroadcast: { backgroundColor: '#B71C1C' },
  speakerText:         { color: '#fff', fontWeight: '600', fontSize: 14 },

  pttArea:  { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pttBtn: {
    width: 220, height: 220, borderRadius: 110,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 20, elevation: 12,
  },
  pttIcon:  { fontSize: 56, marginBottom: 8 },
  pttLabel: { color: '#fff', fontSize: 15, fontWeight: '600', textAlign: 'center', lineHeight: 22 },
  busyMsg:  { marginTop: 16, color: '#FF7043', fontSize: 14 },

  bottom:  { padding: 16, backgroundColor: '#1C2D3F', borderTopWidth: 1, borderTopColor: '#2A3F55' },
  userList: { marginBottom: 12 },
  userChip: {
    backgroundColor: '#2A3F55', borderRadius: 20,
    paddingHorizontal: 14, paddingVertical: 6, marginRight: 8,
  },
  userChipActive: { backgroundColor: '#1565C0' },
  userChipText:   { color: '#fff', fontSize: 13 },

  actions:        { flexDirection: 'row', gap: 10 },
  actionBtn: {
    flex: 1, backgroundColor: '#2A3F55', borderRadius: 10,
    paddingVertical: 10, alignItems: 'center',
  },
  btnBroadcast:   { backgroundColor: '#7B1FA2' },
  actionBtnText:  { color: '#fff', fontSize: 13, fontWeight: '600' },

  channelList: { marginTop: 12, backgroundColor: '#0D1B2A', borderRadius: 12, overflow: 'hidden' },
  channelItem: {
    flexDirection: 'row', alignItems: 'center',
    padding: 14, borderBottomWidth: 1, borderBottomColor: '#1C2D3F',
  },
  channelItemActive: { backgroundColor: '#1565C020' },
  channelDot:        { width: 12, height: 12, borderRadius: 6, marginRight: 12 },
  channelItemText:   { flex: 1, color: '#fff', fontSize: 15 },
  checkmark:         { color: '#4CAF50', fontSize: 16, fontWeight: '700' },
});
