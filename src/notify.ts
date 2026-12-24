import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useLanguageStore } from './i18n';
import { Case } from './types';
import { currentNotice } from './rules';

let ready = false;

async function init() {
  if (ready || Platform.OS === 'web') return ready;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
    }),
  });
  const p = await Notifications.requestPermissionsAsync();
  ready = p.granted;
  return ready;
}

/** Schedules a phone notification at the moment a notice expires (real clock, not demo clock). */
export async function scheduleExpiryAlert(opts: {
  outwardNo?: string; ownerName: string; noticeNo: 1 | 2 | 3; fireAtMs: number;
}) {
  try {
    if (!(await init())) return;
    if (opts.fireAtMs <= Date.now() + 5000) return;
    const language = useLanguageStore.getState().language;
    const next = language === 'mr'
      ? opts.noticeNo === 1 ? 'स्थळ तपासा; अनुपालन नसेल तर नोटीस 2 जारी करा' : opts.noticeNo === 2 ? 'स्थळ तपासा; अनुपालन नसेल तर नोटीस 3 जारी करा' : 'स्थळ तपासा; अनुपालन नसेल तर पंचनामा करा'
      : opts.noticeNo === 1 ? 'inspect site; issue Notice 2 only if not compliant' : opts.noticeNo === 2 ? 'inspect site; issue Notice 3 only if not compliant' : 'inspect site; proceed to panchnama only if not compliant';
    await Notifications.scheduleNotificationAsync({
      content: {
        title: language === 'mr' ? `नोटीस ${opts.noticeNo} ची मुदत संपली` : `Notice ${opts.noticeNo} expired`,
        body: language === 'mr'
          ? `${opts.outwardNo ? `${opts.outwardNo} · ` : ''}${opts.ownerName}: पुढील कारवाई — ${next}.`
          : `${opts.outwardNo ? `${opts.outwardNo} · ` : ''}${opts.ownerName}: next action — ${next}.`,
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(opts.fireAtMs) },
    });
  } catch (e) {
    console.warn('Notification not scheduled', e);
  }
}

export async function refreshLocalExpiryAlerts(cases: Case[]) {
  if (Platform.OS === 'web') return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const caseRecord of cases) {
    if (caseRecord.status !== 'open') continue;
    const notice = currentNotice(caseRecord);
    if (!notice) continue;
    await scheduleExpiryAlert({
      outwardNo: notice.outwardNo,
      ownerName: caseRecord.ownerName,
      noticeNo: notice.no,
      fireAtMs: notice.dueAt,
    });
  }
}
