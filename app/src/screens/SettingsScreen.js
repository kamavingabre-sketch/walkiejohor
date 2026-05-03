import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Alert, ActivityIndicator,
  ScrollView, KeyboardAvoidingView,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ServerConfig } from '../services/ServerConfig';
import WalkieService from '../services/WalkieService';

export default function SettingsScreen({ navigation }) {
  const [url, setUrl]           = useState('');
  const [saved, setSaved]       = useState('');
  const [testing, setTesting]   = useState(false);
  const [testResult, setResult] = useState(null); // { ok, message }
  const [saving, setSaving]     = useState(false);

  useEffect(() => {
    ServerConfig.getUrl().then(u => {
      setUrl(u);
      setSaved(u);
    });
  }, []);

  const handleTest = async () => {
    if (!url.trim()) return;
    setTesting(true);
    setResult(null);
    const result = await ServerConfig.testConnection(url);
    setResult(result);
    setTesting(false);
  };

  const handleSave = async () => {
    if (!url.trim()) return;

    // Validasi format URL
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      Alert.alert('Format URL Salah', 'URL harus diawali dengan https:// atau http://');
      return;
    }

    setSaving(true);
    try {
      await ServerConfig.setUrl(url);
      setSaved(url);

      // Reconnect WalkieService dengan URL baru
      if (WalkieService.isConnected) {
        WalkieService.disconnect();
      }

      Alert.alert(
        'Tersimpan',
        'URL server berhasil diperbarui.\nAplikasi akan reconnect otomatis saat masuk ke halaman utama.',
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    } catch (e) {
      Alert.alert('Error', 'Gagal menyimpan: ' + e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    Alert.alert(
      'Reset URL',
      'Kembalikan ke URL default?',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            await ServerConfig.reset();
            const def = await ServerConfig.getUrl();
            setUrl(def);
            setResult(null);
          }
        },
      ]
    );
  };

  const isChanged = url.trim() !== saved;

  return (
    <KeyboardAvoidingView style={s.container} behavior="padding">
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">

        {/* INFO CLOUDFLARED */}
        <View style={s.infoBox}>
          <Text style={s.infoTitle}>📡 Cara mendapatkan URL server</Text>
          <Text style={s.infoText}>
            1. Jalankan server Node.js di PC:{'\n'}
            {'   '}<Text style={s.code}>node index.js</Text>
            {'\n\n'}
            2. Jalankan cloudflared tunnel:{'\n'}
            {'   '}<Text style={s.code}>cloudflared tunnel run walkie-johor</Text>
            {'\n\n'}
            3. Copy URL yang muncul:{'\n'}
            {'   '}<Text style={s.code}>https://xxxx.cfargotunnel.com</Text>
            {'\n\n'}
            4. Paste URL tersebut di bawah, lalu Test dan Simpan.
          </Text>
        </View>

        {/* INPUT URL */}
        <Text style={s.label}>URL Server</Text>
        <TextInput
          style={s.input}
          value={url}
          onChangeText={(t) => { setUrl(t); setResult(null); }}
          placeholder="https://xxxx.cfargotunnel.com"
          placeholderTextColor="#546E7A"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />

        {/* URL YANG TERSIMPAN */}
        {saved && (
          <Text style={s.savedUrl}>
            Tersimpan: <Text style={s.savedUrlVal}>{saved}</Text>
          </Text>
        )}

        {/* HASIL TEST */}
        {testResult && (
          <View style={[s.resultBox, testResult.ok ? s.resultOk : s.resultErr]}>
            <Text style={[s.resultText, testResult.ok ? s.resultTextOk : s.resultTextErr]}>
              {testResult.ok ? '✓ ' : '✗ '}{testResult.message}
            </Text>
          </View>
        )}

        {/* TOMBOL TEST */}
        <TouchableOpacity
          style={[s.btn, s.btnTest, testing && s.btnDisabled]}
          onPress={handleTest}
          disabled={testing || !url.trim()}
        >
          {testing
            ? <ActivityIndicator color="#1565C0" />
            : <Text style={s.btnTestText}>🔌 Test Koneksi</Text>
          }
        </TouchableOpacity>

        {/* TOMBOL SIMPAN */}
        <TouchableOpacity
          style={[s.btn, s.btnSave, (!isChanged || saving) && s.btnDisabled]}
          onPress={handleSave}
          disabled={!isChanged || saving}
        >
          {saving
            ? <ActivityIndicator color="#fff" />
            : <Text style={s.btnSaveText}>💾 Simpan URL</Text>
          }
        </TouchableOpacity>

        {/* TOMBOL RESET */}
        <TouchableOpacity style={s.btnReset} onPress={handleReset}>
          <Text style={s.btnResetText}>Reset ke default</Text>
        </TouchableOpacity>

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D1B2A' },
  content:   { padding: 20, paddingBottom: 40 },

  infoBox: {
    backgroundColor: '#1C2D3F', borderRadius: 12,
    padding: 16, marginBottom: 24,
    borderLeftWidth: 3, borderLeftColor: '#1565C0',
  },
  infoTitle: { color: '#fff', fontWeight: '700', fontSize: 14, marginBottom: 10 },
  infoText:  { color: '#90A4AE', fontSize: 13, lineHeight: 22 },
  code: {
    fontFamily: 'monospace', color: '#4FC3F7',
    backgroundColor: '#0D1B2A', paddingHorizontal: 4,
  },

  label: { color: '#90A4AE', fontSize: 13, marginBottom: 8 },
  input: {
    backgroundColor: '#1C2D3F', color: '#fff', borderRadius: 10,
    paddingHorizontal: 16, paddingVertical: 12, fontSize: 15,
    borderWidth: 1, borderColor: '#2A3F55', fontFamily: 'monospace',
    marginBottom: 8,
  },

  savedUrl:    { color: '#546E7A', fontSize: 12, marginBottom: 16 },
  savedUrlVal: { color: '#78909C' },

  resultBox: { borderRadius: 8, padding: 12, marginBottom: 16 },
  resultOk:  { backgroundColor: '#1B5E2033', borderWidth: 1, borderColor: '#2E7D32' },
  resultErr: { backgroundColor: '#B71C1C22', borderWidth: 1, borderColor: '#C62828' },
  resultText:    { fontSize: 13, fontWeight: '600' },
  resultTextOk:  { color: '#4CAF50' },
  resultTextErr: { color: '#EF5350' },

  btn:          { borderRadius: 10, paddingVertical: 14, alignItems: 'center', marginBottom: 12 },
  btnTest:      { backgroundColor: '#1C2D3F', borderWidth: 1, borderColor: '#1565C0' },
  btnTestText:  { color: '#1565C0', fontSize: 15, fontWeight: '600' },
  btnSave:      { backgroundColor: '#1565C0' },
  btnSaveText:  { color: '#fff', fontSize: 15, fontWeight: '700' },
  btnDisabled:  { opacity: 0.4 },

  btnReset:     { alignItems: 'center', paddingVertical: 12 },
  btnResetText: { color: '#546E7A', fontSize: 13 },
});
