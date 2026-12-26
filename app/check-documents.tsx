import React, { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Btn, Card, H, Screen, T, bilingual } from '../src/ui';
import { colors } from '../src/theme';
import { useLanguageStore } from '../src/i18n';
import { useStore } from '../src/store';
import { DocumentChecker, DocumentRequirementsCard, DocumentVerificationSummary } from '../src/DocumentChecker';
import { DOC_CHECKLIST, DOC_CHECKLIST_MR } from '../src/rules';
import { InspectionDocumentStatus } from '../src/types';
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
          <H style={{ color: colors.red }}>{bilingual('अनुमति नाही', 'Access Denied')}</H>
          <T>
            {bilingual(
              'आपला खाता प्रकरणे देखने के लिए कॉन्फ़िगर नहीं है।',
              'Your account is not configured to view cases.',
            )}
          </T>
          <Btn label={bilingual('परत जा', 'Go back')} onPress={() => router.back()} />
        </Card>
      </Screen>
    );
  }

  const caseRecord = caseId ? cases.find((c) => c.id === caseId) : null;

  if (!caseRecord) {
    return (
      <Screen>
        <Card style={{ gap: 12, backgroundColor: '#FEF3C7' }}>
          <H>{bilingual('प्रकरण नहीं मिला', 'Case not found')}</H>
          <T>
            {bilingual(
              'यह प्रकरण अब उपलब्ध नहीं है या आप इसे एक्सेस नहीं कर सकते।',
              'This case is no longer available or you cannot access it.',
            )}
          </T>
          <Btn label={bilingual('प्रकरणों पर वापस जाएं', 'Back to cases')} onPress={() => router.push('/(tabs)/cases')} />
        </Card>
      </Screen>
    );
  }

  const inspection = caseRecord.inspection;
  const documents = inspection?.documents ?? [];

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 20 }} showsVerticalScrollIndicator={false}>
        {/* Header Card */}
        <Card style={{ gap: 10, backgroundColor: colors.navy + '15', borderColor: colors.navy }}>
          <H style={{ color: colors.navy }}>{bilingual('कागदपत्रों की जांच', 'Document Review')}</H>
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
          <T bold>{bilingual('निर्देश', 'Instructions')}</T>
          <T muted style={{ fontSize: 12 }}>
            {bilingual(
              'यह स्थळ पाहणी के दौरान कागदपत्रों की जांच का सारांश दिखाता है। विवरण संपादित करने के लिए, प्रकरण विवरण देखें।',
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
            <H>{bilingual('विस्तृत सूची', 'Detailed List')}</H>
            <ScrollView contentContainerStyle={{ gap: 8 }} showsVerticalScrollIndicator={false}>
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
                        ? bilingual('सादर', 'Present')
                        : status === 'not_presented'
                          ? bilingual('अनुपस्थित', 'Missing')
                          : bilingual('लागू नहीं', 'N/A')}
                    </T>
                  </View>
                </View>
              ))}
            </ScrollView>
          </Card>
        )}

        {documents.length === 0 && (
          <Card style={{ gap: 8, backgroundColor: '#F3F5F7' }}>
            <T muted>{bilingual('कोई कागदपत्र सत्यापित नहीं किया गया', 'No documents verified')}</T>
          </Card>
        )}

        {/* Action Buttons */}
        <View style={{ gap: 8 }}>
          <Btn
            label={bilingual('प्रकरण देखें', 'View case details')}
            onPress={() => router.push(`/case/${caseId}`)}
          />
          <Btn
            label={bilingual('प्रकरणों पर वापस जाएं', 'Back to cases')}
            kind="ghost"
            onPress={() => router.push('/(tabs)/cases')}
          />
        </View>
      </ScrollView>
    </Screen>
  );
}
