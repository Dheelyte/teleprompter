import { Stack, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { DbProvider, type Db } from '@/db';
import { createRecordingsRepository, sweepAtLaunch } from '@/features/recording';
import { createScriptsRepository } from '@/features/scripts';
import { createSettingsRepository } from '@/features/settings';
import { analytics } from '@/lib/analytics';
import { initCrashReporting } from '@/lib/crashReporting';
import { initFlagsAtLaunch } from '@/lib/flagsCache';
import { i18next, initI18n } from '@/lib/i18n';
import {
  AppText,
  Button,
  ErrorBoundary,
  ThemeProvider,
  loadIconFont,
  navigationTheme,
  spacing,
  typeScale,
  useTheme,
} from '@/ui';

initI18n();
initCrashReporting();
// Cached remote flags apply now; a refresh lands on the next launch (ADR 0004).
void initFlagsAtLaunch();

async function onDbReady(db: Db) {
  await createScriptsRepository(db).purgeExpired();
  const prefs = await createSettingsRepository(db).getAppPrefs();
  analytics.setEnabled(prefs.analyticsOptIn);
  // Not awaited: checking files can take a moment and must not delay the library.
  void sweepAtLaunch(createRecordingsRepository(db));
}

/** The icon font loads while the launch screen shows, so icons never pop in. */
function useIconFont(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    void loadIconFont()
      .catch(() => undefined)
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);
  return ready;
}

function ThemedApp() {
  const theme = useTheme();
  const { colors, scheme } = theme;
  const nav = useMemo(() => navigationTheme(theme), [theme]);
  const iconsReady = useIconFont();
  const loading = (
    <View style={[styles.center, { backgroundColor: colors.bg }]}>
      <ActivityIndicator color={colors.textMuted} />
    </View>
  );
  if (!iconsReady) return loading;
  return (
    <NavigationThemeProvider value={nav}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <DbProvider
        onReady={onDbReady}
        fallback={loading}
        renderError={(retry) => (
          <View style={[styles.center, { backgroundColor: colors.bg }]}>
            <AppText variant="bodyMedium">{i18next.t('errors.boundaryTitle')}</AppText>
            <Button label={i18next.t('common.retry')} onPress={retry} />
          </View>
        )}
      >
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.bg },
            headerShadowVisible: false,
            headerTintColor: colors.text,
            headerTitleStyle: { ...typeScale.headerTitle, color: colors.text },
            headerBackButtonDisplayMode: 'minimal',
            contentStyle: { backgroundColor: colors.bg },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        </Stack>
      </DbProvider>
    </NavigationThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <ErrorBoundary>
      <GestureHandlerRootView style={styles.flex}>
        <SafeAreaProvider>
          <ThemeProvider>
            <ThemedApp />
          </ThemeProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
});
