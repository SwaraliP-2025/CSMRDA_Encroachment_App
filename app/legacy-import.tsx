import React, { useState } from 'react';
import { Alert } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File as ExpoFile } from 'expo-file-system';
import { Btn, Card, Field, H, Screen, T, bilingual } from '../src/ui';
import { colors } from '../src/theme';
import { useAuthStore } from '../src/auth';
import { useLanguageStore, t } from '../src/i18n';
import { importLegacyRecords } from '../src/backend';
import { LegacyImportRow, parseLegacyCsv } from '../src/legacyCsv';

const MAX_CSV_BYTES = 5 * 1024 * 1024;
const MAX_IMPORT_ROWS = 500;

export default function LegacyImport() {
  const language = useLanguageStore((s) => s.language);
  const role = useAuthStore((s) => s.role);
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<LegacyImportRow[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const chooseFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'text/csv',
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) throw new Error('The document picker returned no file.');
      if (!asset.name.toLocaleLowerCase().endsWith('.csv')) {
        throw new Error('Select a .csv file. Export Excel workbooks to UTF-8 CSV first.');
      }
      if ((asset.size ?? 0) > MAX_CSV_BYTES) throw new Error('CSV files must be 5 MB or smaller.');
      const localFile = new ExpoFile(asset.uri);
      if ((asset.size ?? localFile.size ?? 0) > MAX_CSV_BYTES) throw new Error('CSV files must be 5 MB or smaller.');
      const csvText = asset.file ? await asset.file.text() : await localFile.text();
      const parsed = parseLegacyCsv(csvText);
      setFileName(asset.name);
      setRows(parsed.rows);
      setErrors(parsed.errors);
      setMessage('');
    } catch (error) {
      setRows([]);
      setErrors([error instanceof Error ? error.message : String(error)]);
      Alert.alert(bilingual('CSV वाचता आली नाही', 'Could not read CSV'), error instanceof Error ? error.message : String(error));
    }
  };

  const importFile = async () => {
    if (!rows.length || errors.length || !fileName) return;
    if (rows.length > MAX_IMPORT_ROWS) {
      setErrors([bilingual(
        'एका आयातीत जास्तीत जास्त 500 नोंदी स्वीकारल्या जातात.',
        'Imports are limited to 500 records per batch.',
      )]);
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const count = await importLegacyRecords(rows, fileName);
      setMessage(language === 'mr' ? `${count} नोंदी आयात केल्या.` : `${count} records imported.`);
      setRows([]);
      setFileName('');
    } catch (error) {
      setErrors([error instanceof Error ? error.message : String(error)]);
    } finally {
      setBusy(false);
    }
  };

  if (role !== 'admin') {
    return <Screen><Card><T>{bilingual('ऐतिहासिक नोंदी आयात करण्यासाठी प्रशासक परवानगी आवश्यक आहे.', 'Administrator access is required to import historical records.')}</T></Card></Screen>;
  }

  return (
    <Screen>
      <Card>
        <H>{t('legacy.import', language)}</H>
        <T muted>{bilingual(
          'CSV शीर्षके: Village, Taluka, Gat Number, Owner Name, Non-compliant Elements, Notices Issued, Notice Stage, Case Status. Excel फाइल UTF-8 CSV म्हणून जतन करा.',
          'CSV headers: Village, Taluka, Gat Number, Owner Name, Non-compliant Elements, Notices Issued, Notice Stage, Case Status. Save Excel workbooks as UTF-8 CSV.',
        )}</T>
        <T muted>{bilingual(
          'आवश्यक शीर्षके: Village, Gat Number, Owner Name. गावाचे नाव मंजूर यादीशी जुळले पाहिजे. नोटीस संख्या किंवा निश्चित टप्पा आवश्यक आहे; एका बॅचमध्ये कमाल 500 नोंदी.',
          'Required headers: Village, Gat Number, Owner Name. Village must match the approved list. Provide a notice count or known stage; maximum 500 rows per batch.',
        )}</T>
        <Btn label={t('legacy.selectFile', language)} kind="ghost" disabled={busy} onPress={() => void chooseFile()} />
        {!!fileName && <T>{fileName} · {rows.length} {t('legacy.rows', language)}</T>}
        {!!errors.length && <Card style={{ backgroundColor: '#FDECEA', borderColor: colors.red }}>
          {errors.slice(0, 20).map((error, index) => <T key={`${index}-${error}`} style={{ color: colors.red }}>{error}</T>)}
          {errors.length > 20 && <T muted>… {errors.length - 20} {bilingual('अधिक त्रुटी', 'additional errors')}</T>}
        </Card>}
        {!!message && <T style={{ color: colors.green }}>{message}</T>}
        {rows.length > 0 && errors.length === 0 && (
          <Btn label={busy ? bilingual('आयात सुरू आहे...', 'Importing...') : t('legacy.importNow', language)} disabled={busy} onPress={() => void importFile()} />
        )}
      </Card>
    </Screen>
  );
}
