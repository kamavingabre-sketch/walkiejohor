import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList,
  TouchableOpacity, ActivityIndicator,
} from 'react-native';
import AudioRecorderPlayer from 'react-native-audio-recorder-player';
import { ApiService } from '../services/ApiService';

const player = new AudioRecorderPlayer();

const CHANNEL_NAMES = {
  umum: 'Umum', kwala_bekala: 'Kwala Bekala', gedung_johor: 'Gedung Johor',
  pangkalan_masyhur: 'Pangkalan Masyhur', suka_maju: 'Suka Maju',
  gedung_arca: 'Gedung Arca', titi_kuning: 'Titi Kuning', broadcast: 'SIARAN DARURAT',
};

export default function HistoryScreen({ route }) {
  const { token, user } = route.params;
  const [items, setItems]       = useState([]);
  const [loading, setLoading]   = useState(true);
  const [page, setPage]         = useState(1);
  const [total, setTotal]       = useState(0);
  const [playing, setPlaying]   = useState(null); // id yang sedang diputar
  const [progress, setProgress] = useState({});

  const load = useCallback(async (p = 1) => {
    setLoading(true);
    try {
      const res = await ApiService.getHistory(token, { page: p, limit: 30 });
      setItems(p === 1 ? res.items : prev => [...prev, ...res.items]);
      setTotal(res.total);
      setPage(p);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(1); }, []);

  const playRecording = async (item) => {
    if (playing === item.id) {
      await player.stopPlayer();
      player.removePlayBackListener();
      setPlaying(null);
      return;
    }
    if (playing) {
      await player.stopPlayer();
      player.removePlayBackListener();
    }
    const url = `https://walkie-johor.railway.app/recordings/${item.filename}`;
    setPlaying(item.id);
    await player.startPlayer(url);
    player.addPlayBackListener((e) => {
      setProgress(prev => ({
        ...prev,
        [item.id]: e.currentPosition / e.duration,
      }));
      if (e.currentPosition === e.duration) {
        setPlaying(null);
        player.removePlayBackListener();
      }
    });
  };

  const formatTime = (iso) => {
    const d = new Date(iso);
    return d.toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });
  };

  const formatSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  };

  const renderItem = ({ item }) => {
    const isPlaying = playing === item.id;
    const pct = progress[item.id] || 0;
    const isBroadcast = item.channel === 'broadcast';

    return (
      <View style={[s.card, isBroadcast && s.cardBroadcast]}>
        <View style={s.cardTop}>
          <View>
            <Text style={s.cardName}>{item.userName}</Text>
            <Text style={s.cardMeta}>
              {CHANNEL_NAMES[item.channel] || item.channel}  ·  {formatTime(item.timestamp)}
            </Text>
          </View>
          <TouchableOpacity style={[s.playBtn, isPlaying && s.playBtnActive]} onPress={() => playRecording(item)}>
            <Text style={s.playIcon}>{isPlaying ? '⏹' : '▶'}</Text>
          </TouchableOpacity>
        </View>

        {/* Progress bar */}
        <View style={s.progressBg}>
          <View style={[s.progressFill, { width: `${pct * 100}%` }]} />
        </View>
        <Text style={s.cardSize}>{formatSize(item.size)}</Text>
      </View>
    );
  };

  return (
    <View style={s.container}>
      <Text style={s.header}>Riwayat Suara ({total})</Text>
      <FlatList
        data={items}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        onEndReached={() => { if (items.length < total) load(page + 1); }}
        onEndReachedThreshold={0.3}
        ListFooterComponent={loading && <ActivityIndicator color="#1565C0" style={{ margin: 16 }} />}
        contentContainerStyle={{ padding: 16 }}
      />
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D1B2A' },
  header:    { color: '#90A4AE', fontSize: 14, padding: 16, paddingBottom: 0 },
  card: {
    backgroundColor: '#1C2D3F', borderRadius: 12,
    padding: 14, marginBottom: 10,
  },
  cardBroadcast: { borderLeftWidth: 3, borderLeftColor: '#C62828' },
  cardTop:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  cardName: { color: '#fff', fontSize: 15, fontWeight: '600' },
  cardMeta: { color: '#78909C', fontSize: 12, marginTop: 2 },
  cardSize: { color: '#546E7A', fontSize: 11, marginTop: 6 },
  playBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: '#1565C0', alignItems: 'center', justifyContent: 'center',
  },
  playBtnActive: { backgroundColor: '#C62828' },
  playIcon:      { color: '#fff', fontSize: 16 },
  progressBg:    { height: 3, backgroundColor: '#2A3F55', borderRadius: 2 },
  progressFill:  { height: 3, backgroundColor: '#1565C0', borderRadius: 2 },
});
