import React, { useEffect, useMemo, useState } from 'react';
import { Card, Field, H, Screen, T, bilingual } from '../src/ui';
import { useLanguageStore, t } from '../src/i18n';
import { fetchLegacyRecords } from '../src/backend';
import { LegacyRecord } from '../src/types';
import { VILLAGES } from '../src/villages';
import { colors } from '../src/theme';

function noticeStageLabel(record: LegacyRecord, language: 'mr' | 'en') {
  const stages: LegacyRecord['notice_stage'][] = ['notice1', 'notice2', 'notice3'];
  const stage = record.notice_stage === 'unknown'
    ? stages[record.notices_issued - 1] ?? 'unknown'
    : record.notice_stage;
  const labels: Record<LegacyRecord['notice_stage'], { mr: string; en: string }> = {
    none: { mr: 'नोटीस नाही', en: 'No notice issued' },
    notice1: { mr: 'प्रथम नोटीस जारी', en: 'First notice issued' },
    notice2: { mr: 'द्वितीय नोटीस जारी', en: 'Second notice issued' },
    notice3: { mr: 'तृतीय नोटीस जारी', en: 'Third notice issued' },
    unknown: { mr: 'नोटीस टप्पा नोंदलेला नाही', en: 'Notice stage not recorded' },
  };
  return labels[stage][language];
}

export default function LegacyRecords() {
  const language = useLanguageStore((s) => s.language);
  const [records, setRecords] = useState<LegacyRecord[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    void fetchLegacyRecords().then(
      (data) => {
        if (active) {
          setRecords(data);
          setError('');
          setLoading(false);
        }
      },
      (reason: unknown) => {
        if (active) {
          setError(reason instanceof Error ? reason.message : String(reason));
          setLoading(false);
        }
      },
    );
    return () => { active = false; };
  }, []);

  const matches = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    if (!term) return records;
    return records.filter((record) => {
      const village = VILLAGES.find((item) =>
        item.nameEn.toLocaleLowerCase() === record.village_name.toLocaleLowerCase()
        && (!record.taluka_name || item.talukaEn.toLocaleLowerCase() === record.taluka_name.toLocaleLowerCase()),
      );
      return [
        record.village_name,
        record.taluka_name,
        record.gat_number,
        record.owner_name,
        record.notice_stage,
        record.existing_case_status ?? '',
        ...record.non_compliant_elements,
        village?.nameMr ?? '',
        village?.talukaMr ?? '',
      ].some((value) => value.toLocaleLowerCase().includes(term));
    });
  }, [query, records]);

  return (
    <Screen>
      <H>{t('legacy.title', language)}</H>
      <Field label={t('legacy.search', language)} value={query} onChangeText={setQuery} autoCapitalize="none" />
      {loading && <T muted>{bilingual('नोंदी लोड होत आहेत...', 'Loading records...')}</T>}
      {!!error && <T style={{ color: colors.red }}>{error}</T>}
      {!loading && !error && matches.length === 0 && <T muted>{t('legacy.empty', language)}</T>}
      {matches.map((record) => {
        const village = VILLAGES.find((item) => item.nameEn.toLocaleLowerCase() === record.village_name.toLocaleLowerCase());
        const villageName = language === 'mr' ? village?.nameMr ?? record.village_name : record.village_name;
        const talukaName = language === 'mr' ? village?.talukaMr ?? record.taluka_name : record.taluka_name;
        return (
          <Card key={record.id}>
            <H>{villageName}{talukaName ? ` · ${talukaName}` : ''}</H>
            <T bold>{bilingual('गट क्रमांक', 'Gat number')}: {record.gat_number}</T>
            <T>{bilingual('मालक', 'Owner')}: {record.owner_name}</T>
            <T>{t('legacy.stage', language)}: {noticeStageLabel(record, language)}</T>
            {!!record.existing_case_status && <T>{bilingual('विद्यमान प्रकरण स्थिती', 'Existing case status')}: {record.existing_case_status}</T>}
            {!!record.non_compliant_elements.length && <>
              <T bold>{t('legacy.elements', language)}</T>
              {record.non_compliant_elements.map((element, index) => <T key={`${index}-${element}`} muted>• {element}</T>)}
            </>}
          </Card>
        );
      })}
    </Screen>
  );
}
