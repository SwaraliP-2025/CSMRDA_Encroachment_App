import React, { useState } from 'react';
import { Card, Field, Pill, Screen, T, bilingual } from '../../src/ui';
import { colors } from '../../src/theme';
import { useNow, useStore } from '../../src/store';
import { ComplianceForm } from '../../src/ComplianceForm';
import { currentNotice, fmtDate, fmtRemaining, operationalCases } from '../../src/rules';
import { useLanguageStore } from '../../src/i18n';

export default function Compliance() {
  const language = useLanguageStore((s) => s.language);
  const cases = operationalCases(useStore((s) => s.cases));
  const now = useNow();
  const [q, setQ] = useState('');

  const term = q.trim().toLowerCase();
  const hits = term.length < 2 ? [] : cases.flatMap((c) =>
    c.notices.filter((n) => {
      if (n.no === 1) return false;
      const searchable = [n.outwardNo, c.ownerName, c.uniqueId, c.village, c.taluka, c.gatNo]
        .filter(Boolean).join(' ').toLowerCase();
      return searchable.includes(term);
    }).map((n) => ({ c, n })));

  return (
    <Screen>
      <Field label={bilingual('नोटीस क्रमांक, प्रकरण क्रमांक, मालक, गाव किंवा गट क्रमांकाने शोधा', 'Search by notice no., case ID, owner, village or Gat no.')} value={q} onChangeText={setQ} placeholder={language === 'mr' ? 'उदा. CS-2026-0001' : 'e.g. CS-2026-0001'} autoCapitalize="none" />
      {term.length >= 2 && !hits.length && <T muted>{bilingual('जुळणारी नोटीस आढळली नाही.', 'No matching notice found.')}</T>}
      {hits.map(({ c, n }) => {
        const running = c.status === 'open' && currentNotice(c)?.no === n.no;
        return (
          <Card key={`${c.id}-${n.no}`}>
            <T bold>{n.outwardNo ? `${n.outwardNo} · ` : ''}{bilingual(`नोटीस ${n.no}`, `Notice ${n.no}`)}</T>
            <T>{c.ownerName} · {c.uniqueId}</T>
            <T muted>{bilingual('जारी', 'Issued')} {fmtDate(n.issuedAt)} · {bilingual('अंतिम तारीख', 'Due')} {fmtDate(n.dueAt)}</T>
            {running ? (
              <>
                <Pill label={fmtRemaining(n.dueAt, now)} color={now >= n.dueAt ? colors.red : colors.blue} />
                <ComplianceForm c={c} noticeNo={n.no as 2 | 3} />
              </>
            ) : (
              <T muted>{language === 'mr'
                ? `ही नोटीस आता प्रकरणाची सुरू असलेली नोटीस नाही (स्थिती: ${c.status}).`
                : `This notice is no longer the running notice of the case (status: ${c.status}).`}</T>
            )}
          </Card>
        );
      })}
    </Screen>
  );
}
