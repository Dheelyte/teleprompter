import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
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
import { Button, ErrorBoundary, ThemeProvider, spacing } from '@/ui';

initI18n();
initCrashReporting();
// Cached remote flags apply now; a refresh lands on the next launch (ADR 0004).
void initFlagsAtLaunch();

async function onDbReady(db: Db) {
  await createScriptsRepository(db).purgeExpired();
  const prefs = await createSettingsRepository(db).getAppPrefs();
  analytics.setEnabled(!prefs.analyticsOptOut);
  // Not awaited: checking files can take a moment and must not delay the library.
  void sweepAtLaunch(createRecordingsRepository(db));
}

export default function RootLayout() {
  return (
    <ErrorBoundary>
      <GestureHandlerRootView style={styles.flex}>
        <SafeAreaProvider>
          <ThemeProvider>
            <StatusBar style="auto" />
            <DbProvider
              onReady={onDbReady}
              fallback={
                <View style={styles.center}>
                  <ActivityIndicator />
                </View>
              }
              renderError={(retry) => (
                <View style={styles.center}>
                  <Text>{i18next.t('errors.boundaryTitle')}</Text>
                  <Button label={i18next.t('common.retry')} onPress={retry} />
                </View>
              )}
            >
              <Stack />
            </DbProvider>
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
