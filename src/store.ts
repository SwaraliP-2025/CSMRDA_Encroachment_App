import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Case, CaseEvidence, CaseOrigin, ClosureReason, Compliance, InspectionDocument, Notice, NoticeNo, NoticeReview, SiteInspection, SitePhoto } from './types';
import { currentNotice, DOC_CHECKLIST, NOTICE_PERIOD } from './rules';
import { uniqueId } from './caseId';
import { scheduleExpiryAlert } from './notify';
import { backendConfigured, createRemoteCase, fetchRemoteCases, retainLocalAttachments, saveRemoteCase } from './backend';
import { useAuthStore } from './auth';
import { chooseLanguage } from './i18n';

interface Result { ok: boolean; msg: string }

interface State {
  cases: Case[];
  caseSeq: number;
  syncError: string | null;
  notificationError: string | null;
  remoteLoading: boolean;
  legacyBackupCount: number;
  setNotificationError: (message: string | null) => void;
  loadRemoteCases: () => Promise<void>;
  clearCasesForSignedOutUser: () => Promise<void>;
  retrySync: () => Promise<void>;

  createCase: (
    i: {
      ownerName: string;
      mobile: string;
      village: string;
      maujeNumber: string;
      taluka: string;
      district: string;
      gatNo: string;
      address: string;
      origin: CaseOrigin;
      complaintReference?: string;
      complaintReceivedAt?: string;
    },
    inspection: SiteInspection,
  ) => Promise<string>;
  saveSitePhotos: (id: string, photos: SitePhoto[]) => Promise<void>;
  issueFirstNotice: (id: string, notice: Notice) => Promise<void>;
  recordKhulasa: (id: string, docs: boolean[], verdict: 'justified' | 'not_justified', tippani: string) => Result;
  recordNoticeReview: (id: string, no: NoticeNo, complied: boolean, tippani: string) => Promise<Result>;
  issueNext: (id: string) => Promise<Result>;
  markCompliance: (id: string, no: 2 | 3, complied: boolean, tippani: string, details?: Pick<Compliance, 'siteVerified' | 'citizenAction' | 'townPlanningStatus' | 'townPlanningNote'>) => void;
  startPanchnama: (id: string, note: string) => Promise<Result>;
  recordAction: (id: string, tippani: string) => void;
  recordEvidence: (id: string, evidence: CaseEvidence) => void;
  saveNoticeDocument: (id: string, no: NoticeNo, documentUri: string) => void;
  saveInspectionDocument: (id: string, document: InspectionDocument) => void;
}

function close(c: Case, at: number, reason: ClosureReason, tippani: string, text: string): Case {
  return { ...c, status: 'closed', closure: { at, reason, tippani }, log: [...c.log, { at, text }] };
}

export const useStore = create<State>()(
  persist(
    (set, get) => {
      const now = () => Date.now();
      const reportSyncError = (error: unknown) => set({
        syncError: error instanceof Error ? error.message : String(error),
      });
      const persistCase = (caseRecord: Case) => {
        if (!backendConfigured || !useAuthStore.getState().userId) return;
        void saveRemoteCase(caseRecord)
          .then((saved) => {
            set((s) => ({
              cases: s.cases.map((current) => {
                if (current.id !== saved.id) return current;
                return current === caseRecord
                  ? retainLocalAttachments(saved, caseRecord)
                  : { ...current, revision: saved.revision };
              }),
              syncError: null,
            }));
          })
          .catch(reportSyncError);
      };
      const update = (id: string, fn: (c: Case) => Case) => {
        set((s) => ({ cases: s.cases.map((c) => (c.id === id ? fn(c) : c)) }));
        const updated = get().cases.find((c) => c.id === id);
        if (updated) persistCase(updated);
      };
      const saveWorkflowUpdate = async (updated: Case) => {
        if (backendConfigured && useAuthStore.getState().userId) {
          try {
            const saved = await saveRemoteCase(updated);
            const merged = retainLocalAttachments(saved, updated);
            set((s) => ({
              cases: s.cases.map((current) => current.id === updated.id ? merged : current),
              syncError: null,
            }));
            return null;
          } catch (error) {
            reportSyncError(error);
            return error instanceof Error ? error.message : String(error);
          }
        }
        set((s) => ({ cases: s.cases.map((current) => current.id === updated.id ? updated : current) }));
        return null;
      };

      return {
        cases: [], caseSeq: 0, syncError: null, notificationError: null, remoteLoading: false, legacyBackupCount: 0,
        setNotificationError: (message) => set({ notificationError: message }),

        loadRemoteCases: async () => {
          if (!backendConfigured || !useAuthStore.getState().userId) return;
          set({ syncError: null, remoteLoading: true });
          let legacyBackupCount = 0;
          try {
            const existingCases = get().cases;
            const localCases = existingCases.filter((c) => !c.isDemo && !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(c.id));
            legacyBackupCount = localCases.length;
            if (localCases.length) {
              await AsyncStorage.setItem('csmrda-legacy-case-backup-v1', JSON.stringify(localCases));
            }
            const fileBackups = await AsyncStorage.getItem('csmrda-device-files-v1');
            const backedUpCases = fileBackups ? JSON.parse(fileBackups) as Case[] : [];
            const casesById = new Map([...existingCases, ...backedUpCases].map((c) => [c.id, c]));
            const cases = (await fetchRemoteCases()).filter((remote) => !remote.isDemo).map((remote) =>
              retainLocalAttachments(remote, casesById.get(remote.id))
            );
            set({ cases, caseSeq: 0, legacyBackupCount, remoteLoading: false });
          } catch (error) {
            set({ cases: [], caseSeq: 0, legacyBackupCount, remoteLoading: false });
            reportSyncError(error);
          }
        },

        clearCasesForSignedOutUser: async () => {
          const currentCases = get().cases;
          let backupError: string | null = null;
          const files = currentCases
            .filter((caseRecord) => caseRecord.notices.some((notice) => notice.documentUri) || caseRecord.evidence?.some((item) => item.uri))
            .map((caseRecord) => ({
              id: caseRecord.id,
              uniqueId: caseRecord.uniqueId,
              notices: caseRecord.notices.filter((notice) => notice.documentUri),
              evidence: caseRecord.evidence?.filter((item) => item.uri),
            }));
          if (files.length) {
            try {
              const prior = await AsyncStorage.getItem('csmrda-device-files-v1');
              const saved = prior ? JSON.parse(prior) as typeof files : [];
              const merged = new Map([...saved, ...files].map((item) => [item.id, item]));
              await AsyncStorage.setItem('csmrda-device-files-v1', JSON.stringify([...merged.values()]));
            } catch (error) {
              backupError = error instanceof Error ? error.message : String(error);
            }
          }
          set({
            cases: [],
            caseSeq: 0,
            syncError: backupError,
            notificationError: null,
            remoteLoading: false,
            legacyBackupCount: 0,
          });
        },

        retrySync: async () => {
          if (!backendConfigured || !useAuthStore.getState().userId) return;
          if (!get().cases.length && get().syncError) {
            await get().loadRemoteCases();
            return;
          }
          try {
            const savedCases = await Promise.all(get().cases.map((caseRecord) => saveRemoteCase(caseRecord)));
            const revisions = new Map(savedCases.map((caseRecord) => [caseRecord.id, caseRecord.revision]));
            set((s) => ({
              cases: s.cases.map((caseRecord) => revisions.has(caseRecord.id)
                ? { ...caseRecord, revision: revisions.get(caseRecord.id) }
                : caseRecord),
            }));
            set({ syncError: null });
          } catch (error) {
            reportSyncError(error);
          }
        },

        createCase: async (i, inspection) => {
          if (inspection.documents.length !== DOC_CHECKLIST.length) {
            throw new Error(chooseLanguage(
              `स्थळ पाहणीत सर्व ${DOC_CHECKLIST.length} तपासणी मुद्द्यांची नोंद आवश्यक आहे.`,
              `The site inspection must record all ${DOC_CHECKLIST.length} checklist items.`,
            ));
          }
          const t = now();
          const caseSeq = get().caseSeq + 1;
          const requiresNotice = inspection.documents.some((status) => status === 'not_presented');
          let c: Case = {
            id: `c${caseSeq}`, uniqueId: uniqueId(caseSeq), ...i, createdAt: t, inspection,
            pendingFirstNotice: requiresNotice,
            notices: [],
            compliance: {},
            noticeReviews: {},
            status: requiresNotice ? 'open' : 'no_notice',
            ...(requiresNotice
              ? { log: [{ at: t, text: `Site inspection recorded; ${inspection.documents.filter((status) => status === 'not_presented').length} listed document(s) not produced. Notice 1 is pending its saved soft copy${inspection.note ? ` · ${inspection.note}` : ''}` }] }
              : {
                  closure: { at: t, reason: 'documents_verified' as const, tippani: inspection.note },
                  log: [{ at: t, text: `Site inspection recorded. Required documents were verified; no notice issued.${inspection.note ? ` · ${inspection.note}` : ''}` }],
                }),
          };
          const remote = backendConfigured && !!useAuthStore.getState().userId;
          if (remote) {
            const { id: _id, uniqueId: _uniqueId, isDemo: _isDemo, ...payload } = c;
            c = retainLocalAttachments(await createRemoteCase(payload), c);
          }
          set((s) => ({ cases: [c, ...s.cases], caseSeq }));
          return c.id;
        },

        saveSitePhotos: async (id, photos) => {
          const current = get().cases.find((item) => item.id === id);
          if (!current?.inspection) throw new Error('The site inspection could not be found.');
          if (current.notices.some((notice) => notice.no === 1)) {
            throw new Error('Site photos cannot be replaced after Notice 1 has been issued.');
          }
          const updated: Case = {
            ...current,
            latitude: photos[0]?.latitude,
            longitude: photos[0]?.longitude,
            inspection: { ...current.inspection, sitePhotos: photos },
          };
          if (backendConfigured && useAuthStore.getState().userId) {
            const saved = await saveRemoteCase(updated);
            const merged = retainLocalAttachments(saved, updated);
            set((state) => ({
              cases: state.cases.map((item) => item.id === id ? merged : item),
              syncError: null,
            }));
            return;
          }
          set((state) => ({ cases: state.cases.map((item) => item.id === id ? updated : item) }));
        },

        issueFirstNotice: async (id, notice) => {
          const current = get().cases.find((item) => item.id === id);
          if (!current) throw new Error('Case not found.');
          if (!current.pendingFirstNotice || current.notices.some((item) => item.no === 1)) {
            throw new Error('A First Notice is not pending for this case.');
          }
          if (
            notice.no !== 1 ||
            !notice.noticeId ||
            !notice.documentUri ||
            notice.dueAt <= notice.issuedAt
          ) {
            throw new Error('The First Notice soft copy or its issue details are incomplete.');
          }
          if (backendConfigured && useAuthStore.getState().userId && !notice.storagePath) {
            throw new Error('The notice PDF must be uploaded before it can be issued.');
          }
          const updated: Case = {
            ...current,
            pendingFirstNotice: false,
            notices: [...current.notices, notice],
            log: [...current.log, { at: notice.issuedAt, text: `Notice 1 issued and soft copy saved (${notice.noticeId})` }],
          };
          if (backendConfigured && useAuthStore.getState().userId) {
            const saved = await saveRemoteCase(updated);
            const merged = retainLocalAttachments(saved, updated);
            set((state) => ({
              cases: state.cases.map((item) => item.id === id ? merged : item),
              syncError: null,
            }));
          } else {
            set((state) => ({ cases: state.cases.map((item) => item.id === id ? updated : item) }));
            scheduleExpiryAlert({
              ownerName: updated.ownerName,
              noticeNo: 1,
              fireAtMs: notice.dueAt,
            });
          }
        },

        // Notice 1: documents (khulasa) verified by the officer
        recordKhulasa: (id, docs, verdict, tippani) => {
          const c = get().cases.find((item) => item.id === id);
          const notice = c?.notices.find((item) => item.no === 1);
          const t = now();
          if (!c || c.status !== 'open' || currentNotice(c)?.no !== 1 || !notice) {
            return { ok: false, msg: chooseLanguage('नोटीस 1 सुरू नाही.', 'Notice 1 is not active.') };
          }
          if (t >= notice.dueAt) {
            return { ok: false, msg: chooseLanguage('नोटीस 1 ची 10 दिवसांची मुदत संपली.', 'The 10-day Notice 1 period has expired.') };
          }
          if (docs.length !== DOC_CHECKLIST.length) {
            return { ok: false, msg: chooseLanguage('कागदपत्रांची यादी अपूर्ण आहे.', 'The document checklist is incomplete.') };
          }
          update(id, (c) => {
            const withK: Case = {
              ...c, khulasa: { receivedAt: t, docs, verdict, tippani },
              log: [...c.log, { at: t, text: `Khulasa verified (${docs.filter(Boolean).length}/${DOC_CHECKLIST.length} docs): ${verdict === 'justified' ? 'authorised' : 'not justified'}` }],
            };
            return verdict === 'justified' ? close(withK, t, 'authorized', tippani, 'Case closed with tippani: construction authorised') : withK;
          });
          return { ok: true, msg: chooseLanguage('खुलासा नोंदवला.', 'Khulasa response recorded.') };
        },

        recordNoticeReview: async (id, no, complied, tippani) => {
          const c = get().cases.find((item) => item.id === id);
          const notice = c && currentNotice(c);
          const t = now();
          if (!c || c.status !== 'open' || !notice || notice.no !== no) {
            return { ok: false, msg: chooseLanguage('सध्या सुरू असलेली नोटीस आढळली नाही.', 'This notice is not currently active.') };
          }
          if (t < notice.dueAt) {
            return { ok: false, msg: chooseLanguage('नोटीसची मुदत संपल्यानंतरच अनुपालन तपासणी नोंदवा.', 'Record the compliance review only after this notice expires.') };
          }
          const review: NoticeReview = { checkedAt: t, complied, tippani: tippani.trim() };
          const withReview: Case = {
            ...c,
            noticeReviews: { ...c.noticeReviews, [no]: review },
            log: [...c.log, {
              at: t,
              text: `Notice ${no} expiry review: ${complied ? 'complied' : 'NOT complied'}${review.tippani ? ` · ${review.tippani}` : ''}`,
            }],
          };
          const updated = complied
            ? close(withReview, t, 'complied', review.tippani, `Notice ${no} compliance verified; case closed`)
            : withReview;
          const error = await saveWorkflowUpdate(updated);
          if (error) return { ok: false, msg: chooseLanguage(`तपासणी नोंद जतन झाली नाही: ${error}`, `The review could not be saved: ${error}`) };
          return {
            ok: true,
            msg: complied
              ? chooseLanguage('अनुपालन पडताळले; प्रकरण निकाली काढले.', 'Compliance verified; case closed.')
              : chooseLanguage('अनुपालन झाले नाही अशी तपासणी नोंदवली. पुढील कारवाईसाठी प्रकरण उघडे आहे.', 'Non-compliance recorded. The case is open for the next step.'),
          };
        },

        // Only allowed once the running notice has expired
        issueNext: async (id) => {
          const c = get().cases.find((x) => x.id === id);
          if (!c || c.status !== 'open') return { ok: false, msg: chooseLanguage('प्रकरण सुरू नाही.', 'Case is not open.') };
          const cur = currentNotice(c);
          if (!cur) return { ok: false, msg: chooseLanguage('या प्रकरणात नोटीस जारी केलेली नाही.', 'The case has no issued notice.') };
          if (cur.no === 3) return { ok: false, msg: chooseLanguage('नोटीस 3 ही शेवटची नोटीस आहे. पंचनामा करा.', 'Notice 3 is the last notice. Proceed to panchnama.') };
          if (now() < cur.dueAt) return { ok: false, msg: chooseLanguage(`नोटीस ${cur.no} ची मुदत अजून संपलेली नाही.`, `Notice ${cur.no} has not expired yet.`) };
          const review = c.noticeReviews?.[cur.no];
          if (!review || review.complied) {
            return { ok: false, msg: chooseLanguage('पुढील नोटीसपूर्वी मुदत संपल्यानंतरची अनुपालन तपासणी नोंदवा.', 'Record the post-expiry compliance review before issuing the next notice.') };
          }
          const t = now();
          const no = (cur.no + 1) as NoticeNo;
          const notice = { no, issuedAt: t, dueAt: t + NOTICE_PERIOD[no] };
          const updated: Case = {
            ...c,
            notices: [...c.notices, notice],
            log: [...c.log, { at: t, text: `Notice ${no} issued after Notice ${cur.no} review` }],
          };
          const error = await saveWorkflowUpdate(updated);
          if (error) return { ok: false, msg: chooseLanguage(`नोटीस जतन झाली नाही: ${error}`, `The notice could not be saved: ${error}`) };
          if (!backendConfigured) scheduleExpiryAlert({ ownerName: c.ownerName, noticeNo: no, fireAtMs: notice.dueAt });
          return { ok: true, msg: chooseLanguage(`नोटीस ${no} जारी केली.`, `Notice ${no} issued.`) };
        },

        // Notice 2 / 3: tick whether what the notice asked has been complied
        markCompliance: (id, no, complied, tippani, details) => {
          const t = now();
          update(id, (c) => {
            const withC: Case = {
              ...c,
              compliance: { ...c.compliance, [no]: { checkedAt: t, complied, tippani, ...details } },
              log: [...c.log, {
                at: t,
                text: no === 2
                  ? `Notice 2 response recorded: ${details?.citizenAction ?? 'none'}${details?.townPlanningStatus ? `; Town Planning: ${details.townPlanningStatus}` : ''}${details?.townPlanningNote ? ` · ${details.townPlanningNote}` : ''}${tippani ? ` · ${tippani}` : ''}`
                  : `Notice ${no}: ${complied ? 'complied' : 'NOT complied'}${tippani ? ` · ${tippani}` : ''}`,
              }],
            };
            if (no === 2 && details?.townPlanningStatus === 'approved') {
              return close(withC, t, 'regularized', tippani, 'Town Planning marked regularisation approved; case closed');
            }
            if (complied) return close(withC, t, 'complied', tippani, 'Case closed: owner complied');
            return withC;
          });
        },

        startPanchnama: async (id, note) => {
          const c = get().cases.find((x) => x.id === id);
          if (!c || c.status !== 'open') return { ok: false, msg: chooseLanguage('नोटीस 3 सुरू असणे आवश्यक आहे.', 'Notice 3 must be running.') };
          const cur = currentNotice(c);
          if (!cur || cur.no !== 3) return { ok: false, msg: chooseLanguage('नोटीस 3 सुरू असणे आवश्यक आहे.', 'Notice 3 must be running.') };
          if (now() < cur.dueAt) return { ok: false, msg: chooseLanguage('नोटीस 3 ची (24 तासांची) मुदत अजून संपलेली नाही.', 'Notice 3 (24 hours) has not expired yet.') };
          const review = c.noticeReviews?.[3];
          if (!review || review.complied) {
            return { ok: false, msg: chooseLanguage('पंचनाम्यापूर्वी मुदत संपल्यानंतरची अनुपालन तपासणी नोंदवा.', 'Record the post-expiry compliance review before starting a panchnama.') };
          }
          const t = now();
          const updated: Case = {
            ...c,
            status: 'panchnama',
            panchnama: { at: t, note },
            log: [...c.log, { at: t, text: 'Panchnama recorded after Notice 3 compliance review' }],
          };
          const error = await saveWorkflowUpdate(updated);
          if (error) return { ok: false, msg: chooseLanguage(`पंचनामा नोंद जतन झाली नाही: ${error}`, `The panchnama could not be saved: ${error}`) };
          return { ok: true, msg: chooseLanguage('पंचनामा नोंदवला.', 'Panchnama recorded.') };
        },

        recordAction: (id, tippani) => update(id, (c) => close(c, now(), 'action_taken', tippani, 'Demolition / authority action recorded; case closed')),

        recordEvidence: (id, evidence) => {
          if (!get().cases.some((c) => c.id === id)) throw new Error('Case not found.');
          const stage = evidence.stage === 'site_visit'
            ? 'site visit'
            : evidence.stage === 'panchnama'
              ? 'panchnama'
              : 'demolition / authority action';
          update(id, (c) => ({
            ...c,
            evidence: [...(c.evidence ?? []), evidence],
            log: [...c.log, {
              at: evidence.recordedAt,
              text: `${evidence.mediaType === 'image' ? 'Photo' : 'Video'} recorded for ${stage}`,
            }],
          }));
        },

        saveNoticeDocument: (id, no, documentUri) => {
          if (!get().cases.some((c) => c.id === id)) throw new Error('Case not found.');
          update(id, (c) => ({
            ...c,
            notices: c.notices.map((notice) => notice.no === no ? { ...notice, documentUri } : notice),
            log: [...c.log, { at: now(), text: `Notice ${no} PDF generated and saved to this device` }],
          }));
        },

        saveInspectionDocument: (id, document) => {
          if (!get().cases.some((c) => c.id === id)) throw new Error('Case not found.');
          set((s) => ({
            cases: s.cases.map((c) => c.id !== id || !c.inspection ? c : ({
              ...c,
              inspection: {
                ...c.inspection,
                documentUploads: [
                  ...(c.inspection.documentUploads ?? []).filter((item) => item.checklistIndex !== document.checklistIndex),
                  document,
                ],
              },
            })),
          }));
        },
      };
    },
    {
      name: 'csmrda-encroachment-v1',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      migrate: (persistedState, version) => {
        const persisted = persistedState as Partial<State>;
        if (version < 1) {
          return {
            ...persisted,
            cases: (persisted.cases ?? []).filter((caseRecord) => !caseRecord.isDemo),
            caseSeq: 0,
          } as State;
        }
        return persisted as State;
      },
    },
  ),
);

/** Refreshes the current time every 30 seconds so expiry states stay current. */
export function useNow() {
  const [t, setT] = useState(Date.now());
  useEffect(() => {
    const i = setInterval(() => setT(Date.now()), 30_000);
    return () => clearInterval(i);
  }, []);
  return t;
}
