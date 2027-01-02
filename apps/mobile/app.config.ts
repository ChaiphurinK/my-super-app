import { withAndroidManifest } from '@expo/config-plugins';
import type { ExpoConfig } from 'expo/config';

const isProductionBuild = process.env.EAS_BUILD_PROFILE === 'production';

const baseConfig: ExpoConfig = {
  name: "Owen's HQ",
  slug: 'owens-hq',
  owner: 'owen2546s-team',
  version: '0.2.0',
  orientation: 'portrait',
  scheme: 'owenshq',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  splash: {
    image: './assets/icon.png',
    resizeMode: 'contain',
    backgroundColor: '#070C17',
  },
  android: {
    package: 'com.owenshq.superapp',
    versionCode: 5,
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#070C17',
    },
    permissions: [
      'android.permission.READ_MEDIA_IMAGES',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.CAMERA',
      'android.permission.POST_NOTIFICATIONS',
      'android.permission.ACCESS_NETWORK_STATE',
      'android.permission.RECEIVE_BOOT_COMPLETED',
    ],
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    [
      'expo-media-library',
      {
        photosPermission:
          "Allow Owen's HQ to scan your selected bank-slip gallery folders for receipt automation.",
        savePhotosPermission: "Allow Owen's HQ to read saved banking e-slips.",
        isAccessMediaLocationEnabled: false,
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: "Allow Owen's HQ to pick receipts and e-slips from your gallery.",
        cameraPermission: "Allow Owen's HQ to photograph paper receipts.",
      },
    ],
    [
      'expo-notifications',
      {
        color: '#070C17',
      },
    ],
    [
      'expo-share-intent',
      {
        disableIOS: true,
        androidIntentFilters: ['image/*'],
        androidMultiIntentFilters: ['image/*'],
      },
    ],
  ],
  extra: {
    eas: { projectId: '372dfd80-3e9e-49de-b713-a5406cf7b493' },
    apiUrl: process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:3000',
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL || '',
    supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '',
  },
};

// Allow cleartext http:// traffic to local LAN dev servers in preview/development APKs;
// keep production APKs strictly HTTPS-only.
const config = isProductionBuild
  ? baseConfig
  : withAndroidManifest(baseConfig, (cfg) => {
      const app = cfg.modResults.manifest.application?.[0];
      if (app?.$) {
        app.$['android:usesCleartextTraffic'] = 'true';
      }
      return cfg;
    });

export default config;
