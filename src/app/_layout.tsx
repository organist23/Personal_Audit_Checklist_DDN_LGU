import { AtkinsonHyperlegible_400Regular, AtkinsonHyperlegible_700Bold, useFonts } from '@expo-google-fonts/atkinson-hyperlegible';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { DbProvider, useSession } from '../data/DbProvider';
import { headerOptions } from '../ui/nav';

SplashScreen.preventAutoHideAsync();

function Routes() {
  const { hasAdmin, admin, pendingCode } = useSession();
  return (
    <Stack screenOptions={headerOptions}>
      <Stack.Protected guard={!hasAdmin}>
        <Stack.Screen name="create-admin" options={{ title: 'Personnel Audit Checklist' }} />
      </Stack.Protected>
      <Stack.Protected guard={hasAdmin && !admin && !pendingCode}>
        <Stack.Screen name="login" options={{ title: 'Personnel Audit Checklist' }} />
        <Stack.Screen name="forgot-password" options={{ title: 'Forgot password' }} />
      </Stack.Protected>
      <Stack.Protected guard={!!pendingCode}>
        <Stack.Screen name="recovery-code" options={{ title: 'Recovery Code', headerBackVisible: false, gestureEnabled: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!!admin && !pendingCode}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const [loaded] = useFonts({ AtkinsonHyperlegible_400Regular, AtkinsonHyperlegible_700Bold });
  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);
  if (!loaded) return null;
  return (
    <DbProvider>
      <StatusBar style="light" />
      <Routes />
    </DbProvider>
  );
}
