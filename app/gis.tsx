import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, View } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { Btn, Card, H, T, bilingual } from '../src/ui';
import { colors } from '../src/theme';
import { downloadRemoteFile } from '../src/backend';
import { getAppwriteOrigin, getGisPortalUrl } from '../src/gisPortal';
import LocalGisScreen from '../src/LocalGisScreen';
import { DocumentPreviewModal, PreviewDocument, formatBytes } from '../src/DocumentPreviewModal';

const portalUrl = getGisPortalUrl();
const portalOrigin = portalUrl ? new URL(portalUrl).origin : null;
const appwriteOrigin = getAppwriteOrigin();
const legacyBucketId = process.env.EXPO_PUBLIC_APPWRITE_LEGACY_BUCKET_ID?.trim() ?? '';

export default function GisPortalScreen() {
  const webView = useRef<WebView<{}>>(null);
  const [loadError, setLoadError] = useState('');
  const [previewDoc, setPreviewDoc] = useState<PreviewDocument | null>(null);

  const openTrustedUrl = (value: string) => {
    try {
      const url = new URL(value);
      if (url.protocol !== 'https:' || ![portalOrigin, appwriteOrigin].includes(url.origin)) {
        Alert.alert(bilingual('दुवा उघडता आला नाही', 'Could not open link'), bilingual('अविश्वसनीय दुवा रोखला.', 'An untrusted link was blocked.'));
        return;
      }
      void Linking.openURL(url.href).catch((error: unknown) => {
        Alert.alert(
          bilingual('दुवा उघडता आला नाही', 'Could not open link'),
          error instanceof Error ? error.message : String(error),
        );
      });
    } catch {
      Alert.alert(bilingual('दुवा उघडता आला नाही', 'Could not open link'), bilingual('दुवा अवैध आहे.', 'The link is invalid.'));
    }
  };

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const message = JSON.parse(event.nativeEvent.data);
      if (message?.type === 'open-url' && typeof message.url === 'string') {
        openTrustedUrl(message.url);
      } else if (message?.type === 'open-notice-pdf') {
        void openNoticePdf(message.fileId, message.fileName);
      }
    } catch {
      Alert.alert(bilingual('दुवा उघडता आला नाही', 'Could not open link'), bilingual('GIS पोर्टलकडून अवैध संदेश आला.', 'The GIS portal sent an invalid message.'));
    }
  };

  const openNoticePdf = async (fileId: unknown, fileName: unknown) => {
    if (!legacyBucketId || typeof fileId !== 'string' || !/^[A-Za-z0-9._-]{1,36}$/.test(fileId)) {
      Alert.alert(bilingual('PDF उघडता आली नाही', 'Could not open PDF'), bilingual('दस्तऐवज ओळख अवैध आहे.', 'The document reference is invalid.'));
      return;
    }
    const safeName = typeof fileName === 'string' ? fileName.replace(/[\\/:*?"<>|]/g, '_').slice(0, 240) : 'legacy-notice.pdf';
    const name = safeName.toLocaleLowerCase().endsWith('.pdf') ? safeName : `${safeName}.pdf`;
    try {
      const data = await downloadRemoteFile(legacyBucketId, fileId);
      const directory = new Directory(Paths.cache, 'legacy-notice-documents');
      if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
      const file = new File(directory, name);
      await file.write(data);
      setPreviewDoc({
        title: name,
        subtitle: bilingual('ऐतिहासिक नोटीस PDF', 'Legacy notice PDF'),
        kind: 'pdf',
        uri: file.uri,
        mimeType: 'application/pdf',
        fileName: name,
        printable: true,
        details: [
          { label: bilingual('फाइल नाव', 'File name'), value: name },
          { label: bilingual('आकार', 'Size'), value: formatBytes(data.byteLength) },
          { label: bilingual('स्रोत', 'Source'), value: 'GIS Portal' },
          { label: bilingual('फाइल ID', 'File ID'), value: fileId },
        ],
      });
    } catch (error) {
      Alert.alert(
        bilingual('PDF उघडता आली नाही', 'Could not open PDF'),
        error instanceof Error ? error.message : String(error),
      );
    }
  };

  if (!portalUrl || !portalOrigin) return <LocalGisScreen />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <WebView<{}>
        ref={webView}
        source={{ uri: portalUrl }}
        originWhitelist={['https://*']}
        javaScriptEnabled
        domStorageEnabled
        startInLoadingState
        renderLoading={() => (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: colors.bg }}>
            <ActivityIndicator color={colors.navy} />
            <T>{bilingual('GIS नकाशा लोड होत आहे...', 'Loading GIS map...')}</T>
          </View>
        )}
        onLoadStart={() => setLoadError('')}
        onError={(event) => setLoadError(event.nativeEvent.description || 'The GIS portal could not be loaded.')}
        onHttpError={(event) => setLoadError(`GIS portal returned HTTP ${event.nativeEvent.statusCode}.`)}
        onMessage={handleMessage}
        onOpenWindow={(event) => openTrustedUrl(event.nativeEvent.targetUrl)}
        onShouldStartLoadWithRequest={(request) => {
          try {
            const url = new URL(request.url);
            if (url.protocol === 'https:' && url.origin === portalOrigin) return true;
            if (url.protocol === 'https:' && url.origin === appwriteOrigin) {
              openTrustedUrl(url.href);
              return false;
            }
          } catch {
            return false;
          }
          return false;
        }}
      />
      {!!loadError && (
        <View style={{ position: 'absolute', top: 12, left: 12, right: 12 }}>
          <Card style={{ gap: 8, backgroundColor: '#FDECEA', borderColor: colors.red }}>
            <T>{loadError}</T>
            <Btn label={bilingual('पुन्हा प्रयत्न करा', 'Retry')} onPress={() => webView.current?.reload()} />
          </Card>
        </View>
      )}
      <DocumentPreviewModal document={previewDoc} onClose={() => setPreviewDoc(null)} />
    </View>
  );
}
