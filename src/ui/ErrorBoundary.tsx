import { Component, type ErrorInfo, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { crashReporting } from '@/lib/crashReporting';
import { i18next } from '@/lib/i18n';
import { logger } from '@/lib/logger';

import { Button } from './Button';
import { lightColors, spacing, fontSize } from './tokens';

type Props = { children: ReactNode };
type State = { hasError: boolean };

/** Root error boundary. Uses static colours so it works even if the theme provider failed. */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    logger.error('error_boundary', { name: error.name });
    crashReporting.captureException(error, { componentStack: info.componentStack ?? undefined });
  }

  private reset = () => this.setState({ hasError: false });

  override render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <View style={styles.container} accessibilityRole="alert">
        <Text style={styles.title}>{i18next.t('errors.boundaryTitle')}</Text>
        <Text style={styles.body}>{i18next.t('errors.boundaryBody')}</Text>
        <Button label={i18next.t('errors.boundaryAction')} onPress={this.reset} />
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.lg,
    backgroundColor: lightColors.background,
  },
  title: { fontSize: fontSize.lg, fontWeight: '700', color: lightColors.text },
  body: { fontSize: fontSize.md, color: lightColors.textMuted, textAlign: 'center' },
});
