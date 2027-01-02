import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';

const API_URL_OVERRIDE_KEY = 'owenshq_api_url_override_v1';

const secureStoreAdapter = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

const extra = (Constants.expoConfig?.extra ?? {}) as {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  apiUrl?: string;
};

export const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL || extra.supabaseUrl || 'https://example.supabase.co';
export const SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || extra.supabaseAnonKey || 'placeholder-anon-key';
export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL ||
  extra.apiUrl ||
  'http://10.0.2.2:3000'
).replace(/\/+$/, '');

let cachedApiBaseUrl: string | null = null;

export async function getActiveApiBaseUrl(): Promise<string> {
  if (cachedApiBaseUrl) return cachedApiBaseUrl;
  const override = await AsyncStorage.getItem(API_URL_OVERRIDE_KEY).catch(() => null);
  const resolved = (override?.trim() || API_BASE_URL).replace(/\/+$/, '');
  cachedApiBaseUrl = resolved;
  return resolved;
}

export async function setApiBaseUrlOverride(url: string): Promise<string> {
  const cleaned = url.trim().replace(/\/+$/, '');
  if (!cleaned) {
    await AsyncStorage.removeItem(API_URL_OVERRIDE_KEY);
    cachedApiBaseUrl = API_BASE_URL;
    return API_BASE_URL;
  }
  await AsyncStorage.setItem(API_URL_OVERRIDE_KEY, cleaned);
  cachedApiBaseUrl = cleaned;
  return cleaned;
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: secureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
