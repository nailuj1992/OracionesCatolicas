import type { CapacitorConfig } from '@capacitor/cli';

/**
 * iOS wrapper for the PWA. Same bundle id as the Android app (com.prayers.app),
 * so both stores list the same product. Change it if the App Store id differs.
 */
const config: CapacitorConfig = {
  appId: 'com.prayers.app',
  appName: 'Oraciones Católicas',
  webDir: 'dist',
  ios: {
    // Matches colorBackground so there is no white flash behind the web view.
    backgroundColor: '#eceef7',
    contentInset: 'never', // the CSS already pads for the notch / home indicator (env(safe-area-inset-*))
  },
  plugins: {
    LocalNotifications: {
      iconColor: '#3f51b5',
    },
  },
};

export default config;
