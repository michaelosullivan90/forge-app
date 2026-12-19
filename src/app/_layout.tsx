import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Wordmark } from '@/components/ui/Brand';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { AppStoreProvider, useStore } from '@/state/AppStore';
import { RunTrackerProvider } from '@/state/RunTracker';
import { colors, spacing } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

const navTheme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.bg, card: colors.bg, primary: colors.accent, text: colors.text, border: colors.border },
};

function Gate() {
  const { status, error, retry } = useStore();

  useEffect(() => {
    if (status !== 'loading') SplashScreen.hideAsync().catch(() => undefined);
  }, [status]);

  if (status === 'loading') {
    return (
      <View style={styles.center}>
        <Wordmark size="md" />
        <ActivityIndicator color={colors.accent} style={{ marginTop: spacing.xl }} />
      </View>
    );
  }
  if (status === 'error') {
    return (
      <View style={styles.center}>
        <Wordmark size="md" />
        <Text variant="h3" center style={{ marginTop: spacing.xl }}>
          Couldn’t load your data
        </Text>
        <Text variant="small" tone="secondary" center>
          {error ?? 'Something went wrong reading saved data on this device.'}
        </Text>
        <Button label="Try again" onPress={retry} fullWidth={false} style={{ marginTop: spacing.lg }} />
      </View>
    );
  }

  return (
    <RunTrackerProvider>
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right' }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="onboarding" options={{ animation: 'fade', gestureEnabled: false }} />
      <Stack.Screen name="check-in" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="workout/[id]" options={{ gestureEnabled: false, animation: 'slide_from_bottom' }} />
    </Stack>
    </RunTrackerProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider style={{ backgroundColor: colors.bg }}>
      <ThemeProvider value={navTheme}>
        <AppStoreProvider>
          <StatusBar style="light" />
          <Gate />
        </AppStoreProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: spacing.xxl, gap: spacing.sm },
});
