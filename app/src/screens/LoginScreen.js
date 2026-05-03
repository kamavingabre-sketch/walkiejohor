import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ActivityIndicator, Alert, KeyboardAvoidingView,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiService } from '../services/ApiService';

export default function LoginScreen({ navigation }) {
  const [userId, setUserId] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!userId.trim() || !pin.trim()) {
      Alert.alert('Error', 'ID Pengguna dan PIN harus diisi');
      return;
    }
    setLoading(true);
    try {
      const { token, user } = await ApiService.login(userId.trim(), pin);
      await AsyncStorage.setItem('token', token);
      await AsyncStorage.setItem('user', JSON.stringify(user));
      navigation.replace('Main', { token, user });
    } catch (err) {
      Alert.alert('Login Gagal', err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={s.container} behavior="padding">
      <View style={s.header}>
        <Text style={s.icon}>🎙️</Text>
        <Text style={s.title}>Walkie Johor</Text>
        <Text style={s.subtitle}>Kecamatan Medan Johor</Text>
      </View>

      <View style={s.form}>
        <Text style={s.label}>ID Pengguna</Text>
        <TextInput
          style={s.input}
          value={userId}
          onChangeText={setUserId}
          placeholder="Contoh: petugas_kwala_1"
          autoCapitalize="none"
          autoCorrect={false}
        />

        <Text style={s.label}>PIN</Text>
        <TextInput
          style={s.input}
          value={pin}
          onChangeText={setPin}
          placeholder="Masukkan PIN"
          secureTextEntry
          keyboardType="number-pad"
          maxLength={8}
        />

        <TouchableOpacity
          style={[s.btn, loading && s.btnDisabled]}
          onPress={handleLogin}
          disabled={loading}
        >
          {loading
            ? <ActivityIndicator color="#fff" />
            : <Text style={s.btnText}>Masuk</Text>
          }
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D1B2A', justifyContent: 'center', padding: 24 },
  header:    { alignItems: 'center', marginBottom: 48 },
  icon:      { fontSize: 64, marginBottom: 12 },
  title:     { fontSize: 28, fontWeight: '700', color: '#fff' },
  subtitle:  { fontSize: 14, color: '#90A4AE', marginTop: 4 },
  form:      { backgroundColor: '#1C2D3F', borderRadius: 16, padding: 24 },
  label:     { color: '#90A4AE', fontSize: 13, marginBottom: 6, marginTop: 16 },
  input: {
    backgroundColor: '#0D1B2A', color: '#fff', borderRadius: 10,
    paddingHorizontal: 16, paddingVertical: 12, fontSize: 16,
    borderWidth: 1, borderColor: '#2A3F55',
  },
  btn: {
    backgroundColor: '#1565C0', borderRadius: 10, paddingVertical: 14,
    alignItems: 'center', marginTop: 24,
  },
  btnDisabled: { opacity: 0.6 },
  btnText:     { color: '#fff', fontSize: 16, fontWeight: '700' },
});
