/**
 * BackgroundWalkie.js
 * Menjalankan WalkieService sebagai Android Foreground Service.
 * APK tetap bisa menerima suara meski layar dikunci atau app diminimize.
 *
 * Menggunakan: react-native-background-actions
 */

import BackgroundActions from 'react-native-background-actions';
import WalkieService from './WalkieService';

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Task yang dijalankan di background
const walkieTask = async (taskDataArguments) => {
  const { token } = taskDataArguments;

  // Sambungkan WalkieService di dalam background task
  WalkieService.connect(token);

  // Loop selamanya sampai service di-stop
  // react-native-background-actions butuh loop agar task tidak exit
  while (BackgroundActions.isRunning()) {
    await sleep(1000);
  }
};

const backgroundOptions = {
  taskName: 'WalkieJohor',
  taskTitle: '🎙️ Walkie Talkie Aktif',
  taskDesc: 'Kecamatan Medan Johor — mendengarkan...',
  taskIcon: {
    name: 'ic_launcher',
    type: 'mipmap',
  },
  color: '#1565C0',
  linkingURI: 'walkiejohor://main',
  parameters: {
    delay: 1000,
  },
};

export const BackgroundWalkie = {
  start: async (token) => {
    await BackgroundActions.start(walkieTask, {
      ...backgroundOptions,
      parameters: { token },
    });
    console.log('[Background] Foreground service started');
  },

  stop: async () => {
    await BackgroundActions.stop();
    WalkieService.disconnect();
    console.log('[Background] Foreground service stopped');
  },

  isRunning: () => BackgroundActions.isRunning(),

  updateNotification: (desc) => {
    BackgroundActions.updateNotification({ taskDesc: desc });
  },
};
