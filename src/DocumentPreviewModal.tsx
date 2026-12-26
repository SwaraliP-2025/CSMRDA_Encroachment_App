import React, { useEffect, useState } from 'react';
import { Alert, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { File as ExpoFile } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { WebView } from 'react-native-webview';
import { Btn, Card, H, T, bilingual } from './ui';
import { colors } from './theme';
import { useLanguageStore } from './i18n';

export type PreviewDocumentKind = 'pdf' | 'image' | 'video';

export interface PreviewDetailItem {
  label: string;
  value: string;
}

export interface PreviewDocument {
  title: string;
  subtitle?: string;
  kind: PreviewDocumentKind;
  uri: string;
  mimeType?: string;
  fileName?: string;
  details: PreviewDetailItem[];
  /** Optional cleanup callback (e.g. revoking a temporary Blob URL on web). */
  onCloseCleanup?: () => void;
  /** Allows showing Print button for PDFs. */
  printable?: boolean;
}

export function formatBytes(bytes?: number): string {
  if (bytes == null || !Number.isFinite(bytes)) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DocumentPreviewModal({
  document,
  onClose,
}: {
  document: PreviewDocument | null;
  onClose: () => void;
}) {
  useLanguageStore((s) => s.language);
  const [showDetails, setShowDetails] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setShowDetails(true);
  }, [document?.uri]);

  const handleClose = () => {
    document?.onCloseCleanup?.();
    onClose();
  };

  const openWithSystemPreview = async () => {
    if (!document) return;
    setBusy(true);
    try {
      if (Platform.OS === 'web') {
        window.open(document.uri, '_blank', 'noopener,noreferrer');
      } else {
        await new ExpoFile(document.uri).preview({
          title: document.fileName ?? document.title,
          mimeType: document.mimeType,
        });
      }
    } catch (error) {
      Alert.alert(
        bilingual('दस्तऐवज उघडता आला नाही', 'Could not open document'),
        error instanceof Error ? error.message : String(error),
      );
    } finally {
      setBusy(false);
    }
  };

  const shareDocument = async () => {
    if (!document) return;
    if (Platform.OS === 'web') {
      const link = window.document.createElement('a');
      link.href = document.uri;
      link.download = document.fileName ?? 'document';
      link.click();
      return;
    }
    setBusy(true);
    try {
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert(
          bilingual('शेअर उपलब्ध नाही', 'Sharing unavailable'),
          bilingual('या उपकरणावर फाइल शेअर करता येत नाही.', 'File sharing is not available on this device.'),
        );
        return;
      }
      await Sharing.shareAsync(document.uri, {
        mimeType: document.mimeType ?? (document.kind === 'pdf' ? 'application/pdf' : undefined),
        dialogTitle: document.fileName ?? document.title,
        UTI: document.kind === 'pdf' ? 'com.adobe.pdf' : undefined,
      });
    } catch (error) {
      Alert.alert(
        bilingual('शेअर अयशस्वी', 'Sharing failed'),
        error instanceof Error ? error.message : String(error),
      );
    } finally {
      setBusy(false);
    }
  };

  const printDocument = async () => {
    if (!document || document.kind !== 'pdf') return;
    if (Platform.OS === 'web') {
      window.open(document.uri, '_blank', 'noopener,noreferrer');
      return;
    }
    setBusy(true);
    try {
      await Print.printAsync({ uri: document.uri });
    } catch (error) {
      Alert.alert(
        bilingual('मुद्रण अयशस्वी', 'Print failed'),
        error instanceof Error ? error.message : String(error),
      );
    } finally {
      setBusy(false);
    }
  };

  if (!document) return null;

  const canEmbedInline =
    document.kind === 'image' ||
    (document.kind === 'pdf' && (Platform.OS === 'web' || Platform.OS === 'ios')) ||
    (document.kind === 'video' && Platform.OS === 'web');

  return (
    <Modal visible animationType="slide" onRequestClose={handleClose}>
      <View style={styles.root}>
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flex: 1, gap: 2 }}>
            <T bold style={{ color: '#fff', fontSize: 16 }} numberOfLines={1}>
              {document.title}
            </T>
            {!!document.subtitle && (
              <T style={{ color: '#D8DEE7', fontSize: 12 }} numberOfLines={1}>
                {document.subtitle}
              </T>
            )}
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => setShowDetails((prev) => !prev)}
            style={styles.headerBtn}
          >
            <T style={{ color: '#fff', fontSize: 13, fontWeight: '600' }}>
              {showDetails ? bilingual('तपशील लपवा', 'Hide info') : bilingual('तपशील', 'Details')}
            </T>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={bilingual('पूर्वावलोकन बंद करा', 'Close preview')}
            onPress={handleClose}
            style={[styles.headerBtn, { backgroundColor: '#FFFFFF22' }]}
          >
            <T bold style={{ color: '#fff', fontSize: 14 }}>
              {bilingual('बंद', 'Close')}
            </T>
          </Pressable>
        </View>

        {/* Document metadata details */}
        {showDetails && document.details.length > 0 && (
          <ScrollView
            style={styles.detailsPanel}
            contentContainerStyle={{ gap: 6, padding: 12 }}
          >
            {document.details.map((item) => (
              <View key={`${item.label}-${item.value}`} style={styles.detailRow}>
                <T muted style={{ fontSize: 13, width: 120 }}>{item.label}:</T>
                <T bold style={{ fontSize: 13, flex: 1 }}>{item.value}</T>
              </View>
            ))}
          </ScrollView>
        )}

        {/* Inline Preview Surface */}
        <View style={styles.previewBody}>
          {document.kind === 'image' && (
            <Image
              source={{ uri: document.uri }}
              resizeMode="contain"
              style={styles.fullMedia}
            />
          )}

          {document.kind === 'pdf' && Platform.OS === 'web' && (
            <iframe
              title={document.title}
              src={document.uri}
              style={{ width: '100%', height: '100%', border: 0, backgroundColor: '#fff' }}
            />
          )}

          {document.kind === 'pdf' && Platform.OS === 'ios' && (
            <WebView
              source={{ uri: document.uri }}
              originWhitelist={['file://*', 'content://*', 'https://*', 'data:*']}
              style={styles.fullMedia}
            />
          )}

          {document.kind === 'video' && Platform.OS === 'web' && (
            <video
              controls
              src={document.uri}
              style={{ width: '100%', height: '100%', backgroundColor: '#000' }}
            />
          )}

          {!canEmbedInline && (
            <View style={styles.fallbackWrap}>
              <Card style={{ width: '100%', maxWidth: 420, gap: 10 }}>
                <H>{document.kind === 'pdf' ? bilingual('PDF पूर्वावलोकन', 'PDF Preview') : bilingual('व्हिडिओ पूर्वावलोकन', 'Video Preview')}</H>
                <T muted>
                  {document.kind === 'pdf'
                    ? bilingual(
                        'Android वर हा PDF अ‍ॅपच्या सुरक्षित व्ह्यूअरमध्ये उघडण्यासाठी खालील बटण दाबा.',
                        'Tap below to open this PDF in the device preview viewer on Android.',
                      )
                    : bilingual(
                        'हा व्हिडिओ पाहण्यासाठी डिव्हाइस व्ह्यूअर उघडा.',
                        'Open this video in the device viewer to play it.',
                      )}
                </T>
                <Btn
                  label={busy ? bilingual('उघडत आहे...', 'Opening...') : bilingual('डिव्हाइस व्ह्यूअरमध्ये उघडा', 'Open in device viewer')}
                  disabled={busy}
                  onPress={() => void openWithSystemPreview()}
                />
              </Card>
            </View>
          )}
        </View>

        {/* Bottom Actions */}
        <View style={styles.footer}>
          {document.kind === 'pdf' && document.printable && (
            <Btn
              kind="ghost"
              style={{ flex: 1, paddingVertical: 10 }}
              label={bilingual('मुद्रित करा', 'Print')}
              disabled={busy}
              onPress={() => void printDocument()}
            />
          )}
          <Btn
            kind="ghost"
            style={{ flex: 1, paddingVertical: 10 }}
            label={Platform.OS === 'web' ? bilingual('डाउनलोड', 'Download') : bilingual('शेअर करा', 'Share')}
            disabled={busy}
            onPress={() => void shareDocument()}
          />
          {canEmbedInline && (
            <Btn
              style={{ flex: 1, paddingVertical: 10 }}
              label={Platform.OS === 'web' ? bilingual('नवीन टॅब', 'New tab') : bilingual('डिव्हाइस व्ह्यूअर', 'Device viewer')}
              disabled={busy}
              onPress={() => void openWithSystemPreview()}
            />
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    backgroundColor: colors.navy,
    paddingTop: Platform.OS === 'ios' ? 48 : 16,
    paddingBottom: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FFFFFF44',
  },
  detailsPanel: {
    maxHeight: 190,
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  previewBody: {
    flex: 1,
    backgroundColor: '#1F2937',
  },
  fullMedia: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  fallbackWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: colors.bg,
  },
  footer: {
    flexDirection: 'row',
    gap: 8,
    padding: 12,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
});
