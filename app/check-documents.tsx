import React from 'react';
import { View } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Btn, Card, H, Screen, T, bilingual } from '../src/ui';
import { colors } from '../src/theme';
import { useLanguageStore } from '../src/i18n';
import { useStore } from '../src/store';
import { DocumentRequirementsCard, DocumentVerificationSummary } from '../src/DocumentChecker';
import { InspectionDocuments } from '../src/InspectionDocuments';
import { DOC_CHECKLIST, DOC_CHECKLIST_MR } from '../src/rules';
import { useAuthStore, hasPermission } from '../src/auth';

/**
 * Check Documents Screen
 * Displays document verification status for a case
 */
export default function CheckDocumentsScreen() {
  const router = useRouter();
  const { caseId } = useLocalSearchParams<{ caseId: string }>();
  const language = useLanguageStore((s) => s.language);
  const role = useAuthStore((s) => s.role);
  const cases = useStore((s) => s.cases);

  const canViewCases = hasPermission(role, 'canViewCases');

  if (!canViewCases) {
    return (
      <Screen>
        <Card style={{ gap: 12, backgroundColor: '#FDECEA', borderColor: colors.red }}>
          <H style={{ color: colors.red }}>{bilingual('परवानगी नाही', 'Access Denied')}</H>
          <T>
            {bilingual(
              'तुमच्या खात्याला प्रकरणे पाहण्याची परवानगी नाही.',
              'Your account is not configured to view cases.',
            )}
          </T>
          <Btn label={bilingual('मागे जा', 'Go back')} onPress={() => router.back()} />
        </Card>
      </Screen>
    );
  }

  const caseRecord = caseId ? cases.find((c) => c.id === caseId) : null;

  if (!caseRecord) {
    return (
      <Screen>
        <Card style={{ gap: 12, backgroundColor: '#FEF3C7' }}>
          <H>{bilingual('प्रकरण आढळले नाही', 'Case not found')}</H>
          <T>
            {bilingual(
              'हे प्रकरण आता उपलब्ध नाही किंवा तुम्हाला ते पाहण्याची परवानगी नाही.',
              'This case is no longer available or you cannot access it.',
            )}
          </T>
          <Btn label={bilingual('प्रकरण यादीकडे जा', 'Back to cases')} onPress={() => router.push('/(tabs)/cases')} />
        </Card>
      </Screen>
    );
  }

  const inspection = caseRecord.inspection;
  const documents = inspection?.documents ?? [];

  return (
    <Screen>
      <View style={{ gap: 16 }}>
        {/* Header Card */}
        <Card style={{ gap: 10, backgroundColor: colors.navy + '15', borderColor: colors.navy }}>
          <H style={{ color: colors.navy }}>{bilingual('कागदपत्र तपासणी', 'Document Review')}</H>
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T muted>{bilingual('प्रकरण ID', 'Case ID')}:</T>
              <T bold>{caseRecord.uniqueId}</T>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T muted>{bilingual('मालक', 'Owner')}:</T>
              <T bold>{caseRecord.ownerName}</T>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T muted>{bilingual('गाव', 'Village')}:</T>
              <T bold>{caseRecord.village}</T>
            </View>
          </View>
        </Card>

        {/* Instructions */}
        <Card style={{ gap: 10, backgroundColor: '#F3F5F7' }}>
          <T bold>{bilingual('सूचना', 'Instructions')}</T>
          <T muted style={{ fontSize: 12 }}>
            {bilingual(
              'येथे स्थळ पाहणीदरम्यान तपासलेल्या कागदपत्रांचा सारांश दाखवला आहे. तपशील बदलण्यासाठी प्रकरण तपशील उघडा.',
              'This shows a summary of documents verified during site inspection. To edit details, view case details.',
            )}
          </T>
        </Card>

        {/* Document Requirements Reference */}
        <DocumentRequirementsCard />

        {/* Document Summary */}
        {documents.length > 0 && (
          <DocumentVerificationSummary documents={documents} khulasaReceived={!!caseRecord.khulasa} />
        )}

        {/* Document Details List */}
        {documents.length > 0 && (
          <Card style={{ gap: 12 }}>
            <H>{bilingual('सविस्तर यादी', 'Detailed List')}</H>
            <View style={{ gap: 8 }}>
              {documents.map((status, idx) => (
                <View
                  key={idx}
                  style={{
                    padding: 12,
                    borderRadius: 8,
                    backgroundColor: status === 'presented' ? '#D1FAE5' : status === 'not_presented' ? '#FEE2E2' : '#F3F4F6',
                    borderLeftWidth: 4,
                    borderLeftColor:
                      status === 'presented' ? colors.blue : status === 'not_presented' ? colors.red : colors.muted,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <T bold style={{ marginBottom: 4 }}>
                        {idx + 1}. {language === 'mr' ? DOC_CHECKLIST_MR[idx] : DOC_CHECKLIST[idx]}
                      </T>
                    </View>
                    <T
                      bold
                      style={{
                        fontSize: 12,
                        color:
                          status === 'presented' ? colors.blue : status === 'not_presented' ? colors.red : colors.muted,
                      }}
                    >
                      {status === 'presented'
                        ? bilingual('उपलब्ध', 'Present')
                        : status === 'not_presented'
                          ? bilingual('उपलब्ध नाही', 'Missing')
                          : bilingual('लागू नाही', 'N/A')}
                    </T>
                  </View>
                </View>
              ))}
            </View>
          </Card>
        )}

        {documents.length === 0 && (
          <Card style={{ gap: 8, backgroundColor: '#F3F5F7' }}>
            <T muted>{bilingual('कोणतेही कागदपत्र तपासलेले नाही.', 'No documents verified')}</T>
          </Card>
        )}

        {/* Attached Inspection PDFs with In-App Preview */}
        {inspection && <InspectionDocuments caseRecord={caseRecord} />}

        {/* Action Buttons */}
        <View style={{ gap: 8 }}>
          <Btn
            label={bilingual('प्रकरण तपशील पहा', 'View case details')}
            onPress={() => router.push(`/case/${caseRecord.id}`)}
          />
          <Btn
            label={bilingual('प्रकरण यादीकडे जा', 'Back to cases')}
            kind="ghost"
            onPress={() => router.push('/(tabs)/cases')}
          />
        </View>
      </View>
    </Screen>
  );
}
