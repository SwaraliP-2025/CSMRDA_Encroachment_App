import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type Language = 'mr' | 'en';

export const translations = {
  mr: {
    'language.label': 'भाषा',
    'language.marathi': 'मराठी',
    'language.english': 'इंग्रजी',
    'nav.dashboard': 'डॅशबोर्ड',
    'nav.alerts': 'सूचना',
    'nav.cases': 'प्रकरणे',
    'nav.compliance': 'अनुपालन',
    'dashboard.title': 'प्रकरणांचा आढावा',
    'dashboard.properties': 'ओळखलेल्या मालमत्ता',
    'dashboard.notices': 'जारी केलेल्या नोटिसा',
    'dashboard.notice1Kpi': 'प्रथम नोटीस जारी',
    'dashboard.notice2Kpi': 'द्वितीय नोटीस जारी',
    'dashboard.notice3Kpi': 'तृतीय नोटीस जारी',
    'dashboard.compliant': 'अनुपालन झालेली प्रकरणे',
    'dashboard.pending': 'प्रलंबित प्रकरणे',
    'dashboard.regularisation': 'नियमितीकरण प्रकरणे',
    'dashboard.status': 'प्रकरण स्थिती',
    'dashboard.noticeStage': 'नोटीस टप्प्यानुसार प्रकरणे',
    'dashboard.village': 'गावनिहाय प्रकरणे',
    'dashboard.noVillageData': 'गावनिहाय माहिती उपलब्ध नाही.',
    'dashboard.noCases': 'प्रकरणांची माहिती उपलब्ध नाही.',
    'dashboard.active': 'सुरू',
    'dashboard.expired': 'मुदत संपली',
    'dashboard.closed': 'निकाली',
    'dashboard.panchnama': 'पंचनामा',
    'dashboard.noNotice': 'नोटीस नाही',
    'dashboard.notice1': 'नोटीस 1',
    'dashboard.notice2': 'नोटीस 2',
    'dashboard.notice3': 'नोटीस 3',
    'dashboard.reviewOnly': 'पर्यवेक्षक दृश्य — प्रकरणे पाहण्यासाठी आणि प्रगतीवर देखरेख ठेवण्यासाठी.',
    'dashboard.fieldOnly': 'स्थळ पाहणी व क्षेत्रीय नोंदी अधिकारी खात्यातून उपलब्ध आहेत.',
    'legacy.title': 'ऐतिहासिक प्रकरणे',
    'legacy.search': 'गाव, तालुका, गट क्रमांक किंवा मालक शोधा',
    'legacy.empty': 'ऐतिहासिक नोंदी उपलब्ध नाहीत.',
    'legacy.import': 'CSV नोंदी आयात करा',
    'legacy.selectFile': 'CSV फाइल निवडा',
    'legacy.importNow': 'आयात सुरू करा',
    'legacy.rows': 'नोंदी',
    'legacy.notices': 'जारी नोटिसा',
    'legacy.stage': 'नोटीस टप्पा',
    'legacy.elements': 'ओळखलेले अनधिकृत घटक',
    'role.admin': 'मुख्य प्रशासक',
    'role.supervisor': 'पर्यवेक्षक',
    'role.officer': 'क्षेत्रीय अधिकारी',
    'role.viewer': 'वाचक',
    'common.cancel': 'रद्द करा',
    'common.save': 'जतन करा',
    'common.available': 'उपलब्ध',
    'common.notAvailable': 'उपलब्ध नाही',
    'common.notApplicable': 'लागू नाही',
    'documents.attachPdf': 'PDF जोडा',
    'documents.replacePdf': 'PDF बदला',
    'documents.noPdf': 'PDF जोडलेली नाही',
    'documents.invalidPdf': 'फक्त PDF फाइल निवडा (कमाल 10 MB).',
    'documents.uploading': 'PDF जतन होत आहे...',
    'documents.uploadFailed': 'PDF जतन झाली नाही',
    'documents.open': 'PDF उघडा',
  },
  en: {
    'language.label': 'Language',
    'language.marathi': 'Marathi',
    'language.english': 'English',
    'nav.dashboard': 'Dashboard',
    'nav.alerts': 'Alerts',
    'nav.cases': 'Cases',
    'nav.compliance': 'Compliance',
    'dashboard.title': 'Case overview',
    'dashboard.properties': 'Properties identified',
    'dashboard.notices': 'Notices issued',
    'dashboard.notice1Kpi': 'First notice issued',
    'dashboard.notice2Kpi': 'Second notice issued',
    'dashboard.notice3Kpi': 'Third notice issued',
    'dashboard.compliant': 'Compliant cases',
    'dashboard.pending': 'Pending cases',
    'dashboard.regularisation': 'Regularisation cases',
    'dashboard.status': 'Case status',
    'dashboard.noticeStage': 'Cases by notice stage',
    'dashboard.village': 'Cases by village',
    'dashboard.noVillageData': 'Village statistics are not available.',
    'dashboard.noCases': 'No case data is available.',
    'dashboard.active': 'Active',
    'dashboard.expired': 'Expired',
    'dashboard.closed': 'Closed',
    'dashboard.panchnama': 'Panchnama',
    'dashboard.noNotice': 'No notice',
    'dashboard.notice1': 'Notice 1',
    'dashboard.notice2': 'Notice 2',
    'dashboard.notice3': 'Notice 3',
    'dashboard.reviewOnly': 'Supervisor view — monitor case records and progress.',
    'dashboard.fieldOnly': 'Site inspections and field records are available to officer accounts.',
    'legacy.title': 'Historical encroachment records',
    'legacy.search': 'Search village, taluka, Gat number or owner',
    'legacy.empty': 'No legacy records are available.',
    'legacy.import': 'Import historical CSV records',
    'legacy.selectFile': 'Choose CSV file',
    'legacy.importNow': 'Import records',
    'legacy.rows': 'Records',
    'legacy.notices': 'Notices issued',
    'legacy.stage': 'Notice stage',
    'legacy.elements': 'Identified non-compliant elements',
    'role.admin': 'Main administrator',
    'role.supervisor': 'Supervisor',
    'role.officer': 'Field officer',
    'role.viewer': 'Read-only viewer',
    'common.cancel': 'Cancel',
    'common.save': 'Save',
    'common.available': 'Available',
    'common.notAvailable': 'Not available',
    'common.notApplicable': 'Not applicable',
    'documents.attachPdf': 'Attach PDF',
    'documents.replacePdf': 'Replace PDF',
    'documents.noPdf': 'No PDF attached',
    'documents.invalidPdf': 'Choose a PDF file only (maximum 10 MB).',
    'documents.uploading': 'Saving PDF...',
    'documents.uploadFailed': 'Could not save PDF',
    'documents.open': 'Open PDF',
  },
} as const;

export type TranslationKey = keyof typeof translations.en;

interface LanguageState {
  language: Language;
  setLanguage: (language: Language) => void;
}

export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      language: 'mr',
      setLanguage: (language) => set({ language }),
    }),
    { name: 'csmrda-language-v1', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

export function t(key: TranslationKey, language = useLanguageStore.getState().language): string {
  return translations[language][key];
}

export function chooseLanguage(marathi: string, english: string): string {
  return useLanguageStore.getState().language === 'mr' ? marathi : english;
}
