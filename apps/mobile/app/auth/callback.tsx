import { Redirect } from 'expo-router';
import React from 'react';

export default function AuthCallbackFallback() {
  return <Redirect href="/(tabs)" />;
}
