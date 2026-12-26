import React, { ReactNode, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors } from './theme';
import { bilingual, Card, H, T } from './ui';
import { useLanguageStore } from './i18n';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: (error: Error, retry: () => void) => ReactNode;
  onError?: (error: Error) => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/**
 * Error boundary component for graceful error handling
 * Catches errors in component tree and displays error UI
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, State> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, _errorInfo: React.ErrorInfo) {
    console.error('ErrorBoundary caught error:', error);
    this.props.onError?.(error);
  }

  render() {
    if (this.state.hasError && this.state.error) {
      const retry = () => this.setState({ hasError: false, error: null });

      if (this.props.fallback) {
        return this.props.fallback(this.state.error, retry);
      }

      return (
        <View style={styles.container}>
          <Card style={styles.errorCard}>
            <H style={{ color: colors.red }}>
              {bilingual('त्रुटी', 'Error')}
            </H>
            <T style={{ color: colors.red, marginVertical: 8 }}>
              {this.state.error.message}
            </T>
            <T muted style={{ fontSize: 13 }}>
              {bilingual(
                'अनपेक्षित त्रुटी घटली. कृपया पुन्हा प्रयत्न करा.',
                'An unexpected error occurred. Please try again.'
              )}
            </T>
            <Pressable
              style={styles.retryButton}
              onPress={retry}
            >
              <Text style={styles.retryButtonText}>
                {bilingual('पुन्हा प्रयत्न करा', 'Retry')}
              </Text>
            </Pressable>
          </Card>
        </View>
      );
    }

    return this.props.children;
  }
}

/**
 * Hook to handle async errors in functional components
 */
export function useErrorHandler() {
  const [error, setError] = useState<Error | null>(null);

  const handleError = (err: unknown) => {
    const error = err instanceof Error ? err : new Error(String(err));
    setError(error);
    console.error('Error:', error);
  };

  const clearError = () => setError(null);

  return { error, handleError, clearError };
}

/**
 * Error display component
 */
export function ErrorDisplay({
  error,
  onDismiss,
  onRetry,
}: {
  error: Error | null;
  onDismiss: () => void;
  onRetry?: () => void;
}) {
  useLanguageStore((s) => s.language);
  if (!error) return null;

  return (
    <Card style={styles.errorDisplay}>
      <View style={styles.errorHeader}>
        <T style={{ color: colors.red, fontWeight: '700', flex: 1 }}>
          {bilingual('त्रुटी', 'Error')}
        </T>
        <Pressable onPress={onDismiss} style={{ padding: 4 }}>
          <T style={{ color: colors.red, fontSize: 20 }}>×</T>
        </Pressable>
      </View>

      <T style={{ color: colors.red, marginVertical: 8, fontSize: 14 }}>
        {error.message}
      </T>

      <View style={styles.errorActions}>
        <Pressable
          onPress={onDismiss}
          style={[styles.errorActionButton, { flex: 1 }]}
        >
          <Text style={styles.errorActionButtonText}>
            {bilingual('बंद करा', 'Dismiss')}
          </Text>
        </Pressable>

        {onRetry && (
          <Pressable
            onPress={onRetry}
            style={[styles.errorActionButton, { flex: 1, marginLeft: 8 }]}
          >
            <Text style={styles.errorActionButtonText}>
              {bilingual('पुन्हा प्रयत्न करा', 'Retry')}
            </Text>
          </Pressable>
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 16,
    backgroundColor: colors.bg,
  },
  errorCard: {
    backgroundColor: colors.red + '11',
    borderColor: colors.red,
    borderWidth: 1,
  },
  errorDisplay: {
    backgroundColor: colors.red + '11',
    borderLeftWidth: 4,
    borderLeftColor: colors.red,
    borderColor: colors.line,
  },
  errorHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  errorActions: {
    flexDirection: 'row',
    marginTop: 12,
  },
  errorActionButton: {
    backgroundColor: colors.red,
    borderRadius: 4,
    paddingVertical: 8,
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorActionButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 14,
  },
  retryButton: {
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: colors.navy,
    borderRadius: 6,
    alignItems: 'center',
  },
  retryButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
});
