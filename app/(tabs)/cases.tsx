import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Btn, Card, Field, Pill, Screen, T, bilingual } from '../../src/ui';
import { colors } from '../../src/theme';
import { canWrite, useAuthStore } from '../../src/auth';
import { useNow, useStore } from '../../src/store';
import { currentNotice, fmtDate, fmtRemaining, NOTICE_NAME, operationalCases, stageOf } from '../../src/rules';
import { Case, Notice } from '../../src/types';
import { useLanguageStore } from '../../src/i18n';
import { VILLAGES, villageDisplayName } from '../../src/villages';

const FILTER_VALUES = [
  'All',
  'AllNotices',
  'N1',
  'N2',
  'N3',
  'Complaint',
  'Active',
  'Expired',
  'Pending',
  'Compliant',
  'Regularisation',
  'Panchnama',
  'Closed',
  'No notice',
] as const;

type CaseFilter = (typeof FILTER_VALUES)[number];

function isValidFilter(value: unknown): value is CaseFilter {
  return typeof value === 'string' && (FILTER_VALUES as readonly string[]).includes(value);
}

function isNoticeLevelFilter(filter: CaseFilter): boolean {
  return filter === 'AllNotices' || filter === 'N1' || filter === 'N2' || filter === 'N3';
}

export default function Cases() {
  const router = useRouter();
  const params = useLocalSearchParams<{ filter?: string }>();
  const language = useLanguageStore((s) => s.language);
  const cases = useStore((s) => s.cases);
  const visibleCases = operationalCases(cases);
  const writable = canWrite(useAuthStore((s) => s.role));
  const now = useNow();
  const [q, setQ] = useState('');
  const [f, setF] = useState<CaseFilter>(isValidFilter(params.filter) ? params.filter : 'All');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (isValidFilter(params.filter)) {
      setF(params.filter);
      setOpen(false);
    }
  }, [params.filter]);

  const noticeMode = isNoticeLevelFilter(f);

  const options: ReadonlyArray<{ value: CaseFilter; label: string }> = noticeMode
    ? [
        { value: 'AllNotices', label: bilingual('सर्व नोटिसा', 'All notices') },
        { value: 'N1', label: bilingual('नोटीस 1', 'Notice 1') },
        { value: 'N2', label: bilingual('नोटीस 2', 'Notice 2') },
        { value: 'N3', label: bilingual('नोटीस 3', 'Notice 3') },
      ]
    : [
        { value: 'All', label: bilingual('सर्व', 'All') },
        { value: 'Complaint', label: bilingual('तक्रार', 'Complaint') },
        { value: 'Active', label: bilingual('सुरू', 'Active') },
        { value: 'Expired', label: bilingual('मुदत संपली', 'Expired') },
        { value: 'Pending', label: bilingual('प्रलंबित', 'Pending') },
        { value: 'Compliant', label: bilingual('अनुपालन', 'Compliant') },
        { value: 'Regularisation', label: bilingual('नियमितीकरण', 'Regularisation') },
        { value: 'Panchnama', label: bilingual('पंचनामा', 'Panchnama') },
        { value: 'Closed', label: bilingual('निकाली', 'Closed') },
        { value: 'No notice', label: bilingual('नोटीस नाही', 'No notice') },
      ];

  const activeLabel = options.find((x) => x.value === f)?.label ?? '';

  const matchesSearch = (c: Case) => {
    if (!q.trim()) return true;
    const village = VILLAGES.find((item) => item.nameEn === c.village || item.nameMr === c.village);
    const text = [
      c.ownerName, c.uniqueId, c.village, c.taluka, village?.nameEn, village?.nameMr,
      village?.talukaEn, village?.talukaMr, c.district, c.gatNo,
      c.complaintReference ?? '',
      ...c.notices.map((x) => x.outwardNo ?? ''),
      ...c.notices.map((x) => x.noticeId ?? ''),
    ].join(' ').toLowerCase();
    return text.includes(q.trim().toLowerCase());
  };

  const noticeEntries: Array<{ caseRecord: Case; notice: Notice }> = noticeMode
    ? visibleCases
        .filter(matchesSearch)
        .flatMap((caseRecord) =>
          caseRecord.notices
            .filter((notice) => f === 'AllNotices' || notice.no === Number(f[1]))
            .map((notice) => ({ caseRecord, notice })),
        )
        .sort((a, b) => b.notice.issuedAt - a.notice.issuedAt)
    : [];

  const list = noticeMode
    ? []
    : visibleCases.filter((c) => {
        if (!matchesSearch(c)) return false;
        const st = stageOf(c, now);
        if (f === 'Complaint') return c.origin === 'complaint';
        if (f === 'Active') return st === 'active';
        if (f === 'Expired') return st === 'expired';
        if (f === 'Pending') return c.status === 'open' || c.status === 'panchnama';
        if (f === 'Compliant') return c.closure?.reason === 'complied';
        if (f === 'Regularisation') {
          return c.closure?.reason === 'regularized' || c.compliance[2]?.citizenAction === 'regularisation_request';
        }
        if (f === 'Panchnama') return st === 'panchnama';
        if (f === 'Closed') return st === 'closed';
        if (f === 'No notice') return st === 'no_notice';
        return true;
      });

  const count = noticeMode ? noticeEntries.length : list.length;

  const switchMode = (toNotices: boolean) => {
    setF(toNotices ? 'AllNotices' : 'All');
    setOpen(false);
  };

  const pick = (value: CaseFilter) => {
    setF(value);
    setOpen(false);
  };

  return (
    <Screen>
      {writable && <Btn label={bilingual('स्थळ पाहणी नोंदवा', 'Record site inspection')} onPress={() => router.push('/new')} />}

      <Field
        label={bilingual('शोधा (मालक, ID, गाव, गट)', 'Search (owner, ID, village, Gat no.)')}
        value={q}
        onChangeText={setQ}
        placeholder={language === 'mr' ? 'उदा. CS-2026-0001' : 'e.g. CS-2026-0001'}
        autoCapitalize="none"
      />

      {/* Clean single filter row: Mode toggle + Dropdown */}
      <View style={{ gap: 6 }}>
        <View style={styles.filterRow}>
          <View style={styles.segment}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: !noticeMode }}
              onPress={() => switchMode(false)}
              style={[styles.segmentBtn, !noticeMode && styles.segmentBtnActive]}
            >
              <T bold={!noticeMode} style={{ color: !noticeMode ? '#fff' : colors.navy, fontSize: 14 }}>
                {bilingual('प्रकरणे', 'Cases')}
              </T>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: noticeMode }}
              onPress={() => switchMode(true)}
              style={[styles.segmentBtn, noticeMode && styles.segmentBtnActive]}
            >
              <T bold={noticeMode} style={{ color: noticeMode ? '#fff' : colors.navy, fontSize: 14 }}>
                {bilingual('नोटिसा', 'Notices')}
              </T>
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => setOpen((v) => !v)}
            style={styles.dropdown}
          >
            <T bold style={{ color: colors.navy, fontSize: 14, flex: 1 }} numberOfLines={1}>
              {activeLabel}
            </T>
            <T style={{ color: colors.navy, fontSize: 13 }}>{open ? '▴' : '▾'}</T>
          </Pressable>
        </View>

        {open && (
          <View style={styles.menu}>
            {options.map((item, idx) => {
              const selected = f === item.value;
              return (
                <Pressable
                  key={item.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => pick(item.value)}
                  style={[
                    styles.menuItem,
                    idx < options.length - 1 && styles.menuItemBorder,
                    selected && styles.menuItemSelected,
                  ]}
                >
                  <T bold={selected} style={{ color: selected ? colors.navy : colors.text, fontSize: 14 }}>
                    {item.label}
                  </T>
                  {selected && <T bold style={{ color: colors.navy, fontSize: 14 }}>✓</T>}
                </Pressable>
              );
            })}
          </View>
        )}

        <T muted style={{ fontSize: 13 }}>
          {count} {noticeMode ? bilingual('नोटिसा', 'notice(s)') : bilingual('प्रकरणे', 'case(s)')}
        </T>
      </View>

      {noticeMode ? (
        <>
          {noticeEntries.map(({ caseRecord: c, notice }) => {
            const latest = currentNotice(c);
            const isRunning = c.status === 'open' && latest?.no === notice.no;
            const st = stageOf(c, now);
            const expired = isRunning && now >= notice.dueAt;
            const villageName = villageDisplayName(c.village, language);
            const pillColor = expired
              ? colors.red
              : isRunning
                ? colors.blue
                : c.status === 'closed'
                  ? colors.green
                  : c.status === 'panchnama'
                    ? colors.amber
                    : colors.muted;
            const pillLabel = isRunning
              ? `${NOTICE_NAME[notice.no][language]} · ${fmtRemaining(notice.dueAt, now)}`
              : `${NOTICE_NAME[notice.no][language]} · ${
                  c.status === 'closed'
                    ? bilingual('निकाली', 'Closed')
                    : c.status === 'panchnama'
                      ? bilingual('पंचनामा', 'Panchnama')
                      : st === 'active' || st === 'expired'
                        ? bilingual('पुढील नोटीसवर', 'Superseded')
                        : c.status
                }`;
            return (
              <Pressable key={`${c.id}-n${notice.no}`} onPress={() => router.push(`/case/${c.id}`)}>
                <Card>
                  <Pill label={pillLabel} color={pillColor} />
                  <T bold>{c.ownerName}</T>
                  <T muted>
                    {c.uniqueId}
                    {notice.noticeId ? ` · ${notice.noticeId}` : ''}
                    {notice.outwardNo ? ` · ${notice.outwardNo}` : ''}
                  </T>
                  <T muted>{villageName} · {bilingual('गट', 'Gat')} {c.gatNo}</T>
                  <T muted style={{ fontSize: 13 }}>
                    {bilingual('जारी', 'Issued')}: {fmtDate(notice.issuedAt)} · {bilingual('अंतिम तारीख', 'Due')}: {fmtDate(notice.dueAt)}
                  </T>
                </Card>
              </Pressable>
            );
          })}
          {!noticeEntries.length && <T muted>{bilingual('नोटीस आढळली नाही.', 'No notices found.')}</T>}
        </>
      ) : (
        <>
          {list.map((c) => {
            const n = currentNotice(c);
            const st = stageOf(c, now);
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
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  segment: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 8,
    backgroundColor: colors.card,
    padding: 2,
  },
  segmentBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  segmentBtnActive: {
    backgroundColor: colors.navy,
  },
  dropdown: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  menu: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 8,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  menuItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  menuItemSelected: {
    backgroundColor: colors.bg,
  },
});
