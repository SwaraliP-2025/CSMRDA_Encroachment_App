import { AlertItem, Case, Notice, NoticeNo } from './types';
import { chooseLanguage, useLanguageStore } from './i18n';

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

/** Time given to the owner after each notice */
export const NOTICE_PERIOD: Record<NoticeNo, number> = { 1: 10 * DAY, 2: 7 * DAY, 3: 24 * HOUR };
export const NOTICE_PERIOD_LABEL: Record<NoticeNo, { mr: string; en: string }> = {
  1: { mr: '10 दिवस', en: '10 days' },
  2: { mr: '7 दिवस', en: '7 days' },
  3: { mr: '24 तास', en: '24 hours' },
};
export const NOTICE_NAME: Record<NoticeNo, { mr: string; en: string }> = {
  1: { mr: 'प्रथम नोटीस', en: 'First notice' },
  2: { mr: 'द्वितीय नोटीस', en: 'Second notice' },
  3: { mr: 'तृतीय नोटीस', en: 'Third notice' },
};

/** Document checklist printed in Notice 1 (the owner's khulasa is checked against it) */
export const DOC_CHECKLIST = [
  '7/12 extract / Gat no. / sale deed of own land',
  'Name of original owner from whom land was bought (with annexure)',
  'Mojani map copy (Land Records dept.)',
  'Development agreement copy (if any)',
  'Non-agricultural (NA) permission order copy',
  'Gram Panchayat permission order copy',
  'Property tax receipt',
  'CSMRDA zone certificate',
  'Copy of building permission application to CSMRDA',
  'Sanctioned building plan (CSMRDA / Town Planning)',
  'Type of construction (residential / industrial / commercial / other)',
  'Court case on this construction or land (court name, case no.)',
];

export const DOC_CHECKLIST_MR = [
  '७/१२ उतारा / गट क्रमांक / स्वतःच्या जमिनीचा खरेदीखत',
  'जमीन खरेदी केलेल्या मूळ मालकाचे नाव (जोडपत्रासह)',
  'भूमिअभिलेख विभागाचा मोजणी नकाशा',
  'विकास कराराची प्रत (असल्यास)',
  'अकृषिक (NA) परवानगी आदेशाची प्रत',
  'ग्रामपंचायत परवानगी आदेशाची प्रत',
  'मालमत्ता कराची पावती',
  'CSMRDA क्षेत्र प्रमाणपत्र',
  'CSMRDA कडे केलेल्या बांधकाम परवानगी अर्जाची प्रत',
  'मंजूर बांधकाम आराखडा (CSMRDA / नगररचना विभाग)',
  'बांधकामाचा प्रकार (निवासी / औद्योगिक / व्यावसायिक / इतर)',
  'या बांधकामाबाबत किंवा जमिनीबाबत न्यायालयीन प्रकरण (न्यायालयाचे नाव, प्रकरण क्रमांक)',
];

export const currentNotice = (c: Case): Notice | undefined => c.notices[c.notices.length - 1];
export function operationalCases(cases: Case[]) {
  return cases.filter((record) => !record.isDemo);
}
export const isExpired = (c: Case, now: number) => {
  const notice = currentNotice(c);
  return c.status === 'open' && !!notice && now >= notice.dueAt;
};

export type Stage = 'active' | 'expired' | 'panchnama' | 'closed' | 'no_notice';
export function stageOf(c: Case, now: number): Stage {
  if (c.status === 'no_notice') return 'no_notice';
  if (c.status === 'closed') return 'closed';
  if (c.status === 'panchnama') return 'panchnama';
  return isExpired(c, now) ? 'expired' : 'active';
}

export function fmtDate(t: number) {
  const locale = useLanguageStore.getState().language === 'mr' ? 'mr-IN' : 'en-IN';
  return new Date(t).toLocaleString(locale, {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

export function fmtRemaining(dueAt: number, now: number) {
  const diff = dueAt - now;
  const abs = Math.abs(diff);
  const d = Math.floor(abs / DAY);
  const h = Math.floor((abs % DAY) / HOUR);
  const m = Math.floor((abs % HOUR) / 60_000);
  const language = useLanguageStore.getState().language;
  const english = d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
  const marathi = d > 0 ? `${d} दिवस ${h} तास` : h > 0 ? `${h} तास ${m} मिनिटे` : `${m} मिनिटे`;
  return language === 'mr'
    ? diff >= 0 ? `${marathi} शिल्लक` : `${marathi} पूर्वी मुदत संपली`
    : diff >= 0 ? `${english} left` : `expired ${english} ago`;
}

export function formatTimelineText(text: string, language: 'mr' | 'en') {
  if (language === 'en') return text;
  const inspectionMissing = text.match(/^Site inspection recorded; (\d+) listed document\(s\) not produced\. Notice 1 (?:issued|is pending its saved soft copy)(?: · (.*))?$/);
  if (inspectionMissing) {
    const pending = text.includes('pending its saved soft copy');
    return `स्थळ पाहणी नोंदवली; ${inspectionMissing[1]} सूचीतील कागदपत्रे सादर झाली नाहीत. ${pending ? 'नोटीस 1 ची सॉफ्ट कॉपी बाकी आहे' : 'नोटीस 1 जारी केली'}${inspectionMissing[2] ? ` · ${inspectionMissing[2]}` : ''}`;
  }
  if (/^Site inspection recorded\. Required documents were verified; no notice issued\./.test(text)) {
    const note = text.split(' · ')[1];
    return `स्थळ पाहणी नोंदवली. आवश्यक कागदपत्रे पडताळली; नोटीस जारी केली नाही.${note ? ` · ${note}` : ''}`;
  }
  const n1Saved = text.match(/^Notice 1 issued and soft copy saved \((.+)\)$/);
  if (n1Saved) return `नोटीस 1 जारी केली आणि सॉफ्ट कॉपी जतन केली (${n1Saved[1]})`;
  const khulasa = text.match(/^Khulasa verified \((\d+\/\d+) docs\): (authorised|not justified)$/);
  if (khulasa) return `खुलासा पडताळला (${khulasa[1]} कागदपत्रे): ${khulasa[2] === 'authorised' ? 'अधिकृत' : 'असमर्थनीय'}`;
  const review = text.match(/^Notice ([1-3]) expiry review: (complied|NOT complied)(?: · (.*))?$/);
  if (review) return `नोटीस ${review[1]} मुदत-पश्चात तपासणी: ${review[2] === 'complied' ? 'अनुपालन झाले' : 'अनुपालन झाले नाही'}${review[3] ? ` · ${review[3]}` : ''}`;
  const reviewClosed = text.match(/^Notice ([1-3]) compliance verified; case closed$/);
  if (reviewClosed) return `नोटीस ${reviewClosed[1]} अनुपालन पडताळले; प्रकरण निकाली काढले`;
  const issuedAfter = text.match(/^Notice ([23]) issued after Notice ([12]) review$/);
  if (issuedAfter) return `नोटीस ${issuedAfter[2]} तपासणीनंतर नोटीस ${issuedAfter[1]} जारी केली`;
  const issued = text.match(/^Notice ([1-3]) issued$/);
  if (issued) return `नोटीस ${issued[1]} जारी केली`;
  const compliance = text.match(/^Notice ([23]): (complied|NOT complied)(?: · (.*))?$/);
  if (compliance) return `नोटीस ${compliance[1]}: ${compliance[2] === 'complied' ? 'अनुपालन झाले' : 'अनुपालन झाले नाही'}${compliance[3] ? ` · ${compliance[3]}` : ''}`;
  if (text.startsWith('Notice 2 response recorded:')) return text.replace('Notice 2 response recorded:', 'नोटीस 2 प्रतिसाद नोंदवला:').replace('Town Planning:', 'नगररचना विभाग:');
  if (text === 'Town Planning marked regularisation approved; case closed') return 'नगररचना विभागाने नियमितीकरण मंजूर केले; प्रकरण निकाली काढले';
  if (text === 'Case closed with tippani: construction authorised') return 'टिप्पणीसह प्रकरण निकाली काढले: बांधकाम अधिकृत';
  if (text === 'Case closed: owner complied') return 'प्रकरण निकाली काढले: मालकाने अनुपालन केले';
  if (text === 'Panchnama recorded' || text === 'Panchnama recorded after Notice 3 compliance review') return 'नोटीस 3 अनुपालन तपासणीनंतर पंचनामा नोंदवला';
  if (text === 'Demolition / authority action recorded; case closed') return 'पाडकाम / प्राधिकरणाची कारवाई नोंदवली; प्रकरण निकाली काढले';
  const noticePdf = text.match(/^Notice ([1-3]) PDF generated and saved to this device$/);
  if (noticePdf) return `नोटीस ${noticePdf[1]} PDF तयार करून या उपकरणावर जतन केली`;
  const media = text.match(/^(Photo|Video) recorded for (site visit|panchnama|demolition \/ authority action|demolition \/ post-Notice-3 action)$/);
  if (media) {
    const stage = media[2] === 'site visit'
      ? 'स्थळ पाहणी'
      : media[2] === 'panchnama' ? 'पंचनामा' : 'पाडकाम / प्राधिकरणाची कारवाई';
    return `${media[1] === 'Photo' ? 'छायाचित्र' : 'व्हिडिओ'} नोंदवले: ${stage}`;
  }
  if (text === 'Case opened, Notice 1 issued') return 'प्रकरण सुरू केले; नोटीस 1 जारी केली';
  return text;
}

/** Builds the list of alerts for all open cases. Expired ones come first. */
export function getAlerts(cases: Case[], now: number): AlertItem[] {
  const out: AlertItem[] = [];
  for (const c of cases) {
    if (c.status !== 'open') continue;
    const n = currentNotice(c);
    if (!n) continue;
    const base = {
      caseId: c.id, uniqueId: c.uniqueId, ownerName: c.ownerName,
      outwardNo: n.outwardNo, noticeNo: n.no, dueAt: n.dueAt,
    };
    if (now >= n.dueAt) {
      if (n.no === 1) {
        const khulasaMarathi = c.khulasa
          ? `खुलासा प्राप्त झाला; परंतु समर्थनीय नाही (${c.khulasa.tippani || 'टिप्पणी पहा'}).`
          : 'खुलासा प्राप्त झाला नाही.';
        const khulasaEnglish = c.khulasa
          ? `Khulasa received but not justified (${c.khulasa.tippani || 'see tippani'}).`
          : 'No khulasa received.';
        out.push({ ...base, key: `${c.id}-1-exp`, kind: 'ISSUE_2',
          title: chooseLanguage('नोटीस 1 ची मुदत संपली: अनुपालन तपासा', 'Notice 1 expired: review compliance'),
          message: chooseLanguage(
            `10 दिवसांची मुदत संपली. ${khulasaMarathi} स्थळ तपासा; अनुपालन झाले असल्यास प्रकरण बंद करा, अन्यथा तपासणी नोंदवून नोटीस 2 विचारात घ्या.`,
            `The 10-day period ended. ${khulasaEnglish} Inspect the site; close the case if compliant, otherwise record the review before considering Notice 2.`,
          ) });
      } else if (n.no === 2) {
        const response = c.compliance[2];
        const action = response?.citizenAction;
        const responseMarathi = action === 'regularisation_request'
          ? `नियमितीकरण अर्ज नोंदवला; नगररचना विभाग स्थिती: ${response?.townPlanningStatus ?? 'प्रलंबित'}.`
          : action === 'removed_or_rectified'
            ? 'काढणे / दुरुस्ती नोंदवली आहे; परंतु निकाली म्हणून चिन्हांकित नाही.'
            : action === 'other'
              ? 'नागरिकाची इतर कारवाई नोंदवली.'
              : 'नागरिकाची कारवाई नोंदवलेली नाही.';
        const responseEnglish = action === 'regularisation_request'
          ? `Regularisation request recorded; Town Planning status: ${response?.townPlanningStatus ?? 'pending'}.`
          : action === 'removed_or_rectified'
            ? 'Removal / rectification was recorded but has not been marked resolved.'
            : action === 'other'
              ? 'Other citizen action was recorded.'
              : 'No citizen action has been recorded.';
        out.push({ ...base, key: `${c.id}-2-exp`, kind: 'ISSUE_3',
          title: chooseLanguage('नोटीस 2 ची मुदत संपली: अनुपालन तपासा', 'Notice 2 expired: review compliance'),
          message: chooseLanguage(
            `7 दिवसांची मुदत संपली. ${responseMarathi} स्थळ तपासा; अनुपालन असल्यास प्रकरण बंद करा, अन्यथा तपासणी नोंदवून नोटीस 3 विचारात घ्या. नगररचना विभागाचा प्रलंबित निर्णय मुदत थांबवत नाही.`,
            `The 7-day period has ended. ${responseEnglish} Inspect the site; close the case if compliant, otherwise record the review before considering Notice 3. A pending Town Planning decision does not pause the deadline.`,
          ) });
      } else {
        out.push({ ...base, key: `${c.id}-3-exp`, kind: 'PANCHNAMA',
          title: chooseLanguage('नोटीस 3 ची मुदत संपली: अनुपालन तपासा', 'Notice 3 expired: review compliance'),
          message: chooseLanguage(
            '24 तासांची मुदत संपली. स्थळ तपासून अनुपालन नोंदवा; अनुपालन झाले असल्यास प्रकरण बंद करा, अन्यथा पंचनामा करा.',
            'The 24-hour period ended. Inspect the site and record compliance; close the case if compliant, otherwise proceed to panchnama.',
          ) });
      }
    } else if (n.dueAt - now <= DAY && n.no !== 3) {
      out.push({ ...base, key: `${c.id}-${n.no}-soon`, kind: 'DUE_SOON',
        title: chooseLanguage(`नोटीस ${n.no} ची मुदत आज संपते`, `Notice ${n.no} expires today`),
        message: chooseLanguage(
          'मुदत संपण्यापूर्वी कागदपत्रे / अनुपालन तपासा.',
          `${fmtRemaining(n.dueAt, now)}. Verify documents / compliance before expiry.`,
        ) });
    }
  }
  const rank = (a: AlertItem) => (a.kind === 'DUE_SOON' ? 1 : 0);
  return out.sort((a, b) => rank(a) - rank(b) || a.dueAt - b.dueAt);
}

export interface Stats {
  totalCases: number; open: number; closed: number; noNotice: number; panchnama: number; alerts: number;
  perNotice: Record<NoticeNo, { issued: number; active: number; expired: number; resolved: number }>;
}

export function getStats(cases: Case[], now: number): Stats {
  const perNotice = {
    1: { issued: 0, active: 0, expired: 0, resolved: 0 },
    2: { issued: 0, active: 0, expired: 0, resolved: 0 },
    3: { issued: 0, active: 0, expired: 0, resolved: 0 },
  } as Stats['perNotice'];
  let closed = 0, noNotice = 0, panchnama = 0, open = 0;
  for (const c of cases) {
    for (const n of c.notices) perNotice[n.no].issued++;
    const st = stageOf(c, now);
    if (st === 'no_notice') noNotice++;
    else if (st === 'closed') {
      closed++;
      const current = currentNotice(c);
      if (current) perNotice[current.no].resolved++;
    }
    else if (st === 'panchnama') { panchnama++; }
    else {
      open++;
      const current = currentNotice(c);
      if (current) {
        if (st === 'expired') perNotice[current.no].expired++;
        else perNotice[current.no].active++;
      }
    }
  }
  return {
    totalCases: cases.length, open, closed, noNotice, panchnama,
    alerts: getAlerts(cases, now).filter((a) => a.kind !== 'DUE_SOON').length,
    perNotice,
  };
}
