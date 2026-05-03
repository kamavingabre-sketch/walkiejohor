import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { View, ActivityIndicator, StatusBar, TouchableOpacity, Text } from 'react-native';

import LoginScreen   from './src/screens/LoginScreen';
import MainScreen    from './src/screens/MainScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import SettingsScreen from './src/screens/SettingsScreen';

const Stack = createNativeStackNavigator();

export default function App() {
  const [initialRoute, setInitialRoute] = useState(null);
  const [initParams, setInitParams]     = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const token   = await AsyncStorage.getItem('token');
        const userStr = await AsyncStorage.getItem('user');
        if (token && userStr) {
          setInitParams({ token, user: JSON.parse(userStr) });
          setInitialRoute('Main');
        } else {
          setInitialRoute('Login');
        }
      } catch {
        setInitialRoute('Login');
      }
    })();
  }, []);

  if (!initialRoute) {
    return (
      <View style={{ flex: 1, backgroundColor: '#0D1B2A', alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color="#1565C0" size="large" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <StatusBar barStyle="light-content" backgroundColor="#0D1B2A" />
      <Stack.Navigator
        initialRouteName={initialRoute}
        screenOptions={{
          headerStyle: { backgroundColor: '#1C2D3F' },
          headerTintColor: '#fff',
          headerTitleStyle: { fontWeight: '700' },
        }}
      >
        {/* Login — tombol Settings di pojok kanan untuk atur URL sebelum login */}
        <Stack.Screen
          name="Login"
          component={LoginScreen}
          options={({ navigation }) => ({
            headerShown: true,
            title: 'Walkie Johor',
            headerRight: () => (
              <TouchableOpacity onPress={() => navigation.navigate('Settings')} style={{ marginRight: 4 }}>
                <Text style={{ color: '#90A4AE', fontSize: 22 }}>⚙️</Text>
              </TouchableOpacity>
            ),
          })}
        />

        {/* Main PTT */}
        <Stack.Screen
          name="Main"
          component={MainScreen}
          initialParams={initParams}
          options={({ navigation, route }) => ({
            title: 'Walkie Johor',
            headerRight: () => (
              <View style={{ flexDirection: 'row', gap: 16, marginRight: 4 }}>
                <TouchableOpacity onPress={() => navigation.navigate('History', {
                  token: route.params.token,
                  user: route.params.user,
                })}>
                  <Text style={{ fontSize: 22 }}>🕐</Text>
                </TouchableOpacity>

                <TouchableOpacity onPress={() => navigation.navigate('Settings')}>
                  <Text style={{ fontSize: 22 }}>⚙️</Text>
                </TouchableOpacity>

                <TouchableOpacity onPress={async () => {
                  await AsyncStorage.multiRemove(['token', 'user']);
                  navigation.replace('Login');
                }}>
                  <Text style={{ color: '#EF5350', fontSize: 13, fontWeight: '600' }}>Keluar</Text>
                </TouchableOpacity>
              </View>
            ),
          })}
        />

        {/* Riwayat suara */}
        <Stack.Screen
          name="History"
          component={HistoryScreen}
          options={{ title: 'Riwayat Suara' }}
        />

        {/* Pengaturan server */}
        <Stack.Screen
          name="Settings"
          component={SettingsScreen}
          options={{ title: 'Pengaturan Server' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
