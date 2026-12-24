import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Btn, Card, Field, Pill, Screen, T, bilingual } from '../../src/ui';
import { colors } from '../../src/theme';
import { canWrite, useAuthStore } from '../../src/auth';
import { useNow, useStore } from '../../src/store';
import { currentNotice, fmtRemaining, operationalCases, stageOf } from '../../src/rules';
import { useLanguageStore } from '../../src/i18n';
import { VILLAGES, villageDisplayName } from '../../src/villages';

const FILTER_VALUES = ['All', 'Complaint', 'N1', 'N2', 'N3', 'Expired', 'Closed', 'No notice'] as const;

export default function Cases() {
  const router = useRouter();
  const language = useLanguageStore((s) => s.language);
  const cases = useStore((s) => s.cases);
  const visibleCases = operationalCases(cases);
  const writable = canWrite(useAuthStore((s) => s.role));
  const now = useNow();
  const [q, setQ] = useState('');
  const [f, setF] = useState<(typeof FILTER_VALUES)[number]>('All');
  const filters = [
    { value: 'All', label: bilingual('सर्व', 'All') },
    { value: 'Complaint', label: bilingual('तक्रार / Takrar', 'Complaint / Takrar') },
    { value: 'N1', label: bilingual('नोटीस 1', 'Notice 1') },
    { value: 'N2', label: bilingual('नोटीस 2', 'Notice 2') },
    { value: 'N3', label: bilingual('नोटीस 3', 'Notice 3') },
    { value: 'Expired', label: bilingual('मुदत संपली', 'Expired') },
    { value: 'Closed', label: bilingual('निकाली', 'Closed') },
    { value: 'No notice', label: bilingual('नोटीस नाही', 'No notice') },
  ] as const;

  const list = visibleCases.filter((c) => {
    const n = currentNotice(c);
    const st = stageOf(c, now);
    const village = VILLAGES.find((item) => item.nameEn === c.village || item.nameMr === c.village);
    const text = [
      c.ownerName, c.uniqueId, c.village, c.taluka, village?.nameEn, village?.nameMr,
      village?.talukaEn, village?.talukaMr, c.district, c.gatNo,
      c.complaintReference ?? '',
      ...c.notices.map((x) => x.outwardNo ?? ''),
    ].join(' ').toLowerCase();
    if (q && !text.includes(q.toLowerCase())) return false;
    if (f === 'Complaint') return c.origin === 'complaint';
    if (f === 'N1' || f === 'N2' || f === 'N3') return c.status === 'open' && n?.no === Number(f[1]);
    if (f === 'Expired') return st === 'expired';
    if (f === 'Closed') return st === 'closed';
    if (f === 'No notice') return st === 'no_notice';
    return true;
  });

  return (
    <Screen>
      {writable && <Btn label={bilingual('स्थळ पाहणी नोंदवा', 'Record site inspection')} onPress={() => router.push('/new')} />}
      <Field label={bilingual('प्रकरण शोधा: मालक, प्रकरण क्रमांक, गाव किंवा गट क्रमांक', 'Search cases by owner, case ID, village or Gat no.')} value={q} onChangeText={setQ} placeholder={language === 'mr' ? 'उदा. CS-2026-0001' : 'e.g. CS-2026-0001'} autoCapitalize="none" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {filters.map((x) => (
          <Pressable key={x.value} onPress={() => setF(x.value)} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: f === x.value ? colors.navy : colors.line }}>
            <T style={{ color: f === x.value ? '#fff' : colors.navy }}>{x.label}</T>
          </Pressable>
        ))}
      </View>
      {list.map((c) => {
        const n = currentNotice(c);
        const st = stageOf(c, now);
        const village = VILLAGES.find((item) => item.nameEn === c.village || item.nameMr === c.village);
        const villageName = villageDisplayName(c.village, language);
        const color = st === 'expired' ? colors.red : st === 'closed' || st === 'no_notice' ? colors.green : st === 'panchnama' ? colors.amber : colors.blue;
        const label = st === 'no_notice'
          ? bilingual('नोटीस आवश्यक नाही', 'No notice required')
          : st === 'closed'
            ? bilingual('निकाली', 'Closed')
            : st === 'panchnama'
              ? bilingual('पंचनामा', 'Panchnama')
              : n ? `${bilingual(`नोटीस ${n.no}`, `Notice ${n.no}`)} · ${fmtRemaining(n.dueAt, now)}` : bilingual('नोटीस नाही', 'No notice');
        return (
          <Pressable key={c.id} onPress={() => router.push(`/case/${c.id}`)}>
            <Card>
              <Pill label={label} color={color} />
              <T bold>{c.ownerName}</T>
              <T muted>{c.uniqueId}{n?.outwardNo ? ` · ${n.outwardNo}` : ''}</T>
              <T muted>{villageName} · {bilingual('गट', 'Gat')} {c.gatNo}</T>
              {c.origin === 'complaint' && <T muted>{bilingual('तक्रार / Takrar', 'Complaint / Takrar')}{c.complaintReference ? ` · ${c.complaintReference}` : ''}</T>}
            </Card>
          </Pressable>
        );
      })}
      {!list.length && <T muted>{bilingual('प्रकरण आढळले नाही.', 'No cases found.')}</T>}
    </Screen>
  );
}
