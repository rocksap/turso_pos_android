import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.kickstartbrew.pos',
  appName: 'Kickstart Brew POS',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    cleartext: false,
  },
  android: {
    buildOptions: {
      keystorePath: undefined,
    },
    allowNavigation: [
      'rawbt:*',
    ]
  }
};

export default config;
