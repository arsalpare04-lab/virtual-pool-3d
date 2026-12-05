import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.virtualpool3d.app',
  appName: 'Virtual Pool 3D',
  webDir: 'client/dist',
  server: { androidScheme: 'https', cleartext: true },
  android: { allowMixedContent: true },
};

export default config;
