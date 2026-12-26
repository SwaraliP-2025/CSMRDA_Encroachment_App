import React, { useState } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { Btn, Card, H, T, bilingual } from './ui';
import { colors } from './theme';
import { useLanguageStore } from './i18n';
import { DOC_CHECKLIST, DOC_CHECKLIST_MR } from './rules';
import { InspectionDocumentStatus } from './types';

interface DocumentCheckItem {
  index: number;
  enLabel: string;
  mrLabel: string;
  status: InspectionDocumentStatus | null;
}

interface DocumentCheckerProps {
  documents: (InspectionDocumentStatus | null)[];
  onDocumentStatusChange: (index: number, status: InspectionDocumentStatus) => void;
  onComplete?: () => void;
}

/**
 * Individual document check item with status selector
 */
function DocumentCheckItem({
  item,
  language,
  onStatusChange,
}: {
  item: DocumentCheckItem;
  language: 'mr' | 'en';
  onStatusChange: (status: InspectionDocumentStatus) => void;
}) {
  const label = language === 'mr' ? item.mrLabel : item.enLabel;
  const statuses: InspectionDocumentStatus[] = ['presented', 'not_presented', 'not_applicable'];

  const getStatusColor = (status: InspectionDocumentStatus | null): string => {
    switch (status) {
      case 'presented':
        return colors.blue;
      case 'not_presented':
        return colors.red;
      case 'not_applicable':
        return colors.muted;
      default:
        return colors.line;
    }
  };

  const getStatusLabel = (status: InspectionDocumentStatus | null): string => {
    switch (status) {
      case 'presented':
        return language === 'mr' ? 'सादर झाले' : 'Presented';
      case 'not_presented':
        return language === 'mr' ? 'सादर झाले नाही' : 'Not presented';
      case 'not_applicable':
        return language === 'mr' ? 'लागू नाही' : 'Not applicable';
      default:
        return language === 'mr' ? 'तपासा' : 'Mark status';
    }
  };

  return (
    <View
      style={{
        padding: 12,
        marginBottom: 8,
        borderRadius: 8,
        backgroundColor: item.status ? colors.card : colors.line + '20',
        borderWidth: 1,
        borderColor: item.status ? getStatusColor(item.status) : colors.line,
        borderLeftWidth: 4,
        borderLeftColor: getStatusColor(item.status),
      }}
    >
      <View style={{ marginBottom: 8 }}>
        <T bold style={{ marginBottom: 4 }}>
          {item.index + 1}. {label}
        </T>
        {!item.status && <T muted style={{ fontSize: 12 }}>{bilingual('कागदपत्राची स्थिती निवडा', 'Mark document status')}</T>}
      </View>

      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
        {statuses.map((status) => (
          <Pressable
            key={status}
            onPress={() => onStatusChange(status)}
            style={{
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: 6,
              backgroundColor: item.status === status ? getStatusColor(status) : colors.line,
              borderWidth: 1,
              borderColor: item.status === status ? getStatusColor(status) : colors.line,
            }}
          >
            <T
              bold={item.status === status}
              style={{
                fontSize: 12,
                color: item.status === status ? '#fff' : colors.muted,
              }}
            >
              {status === 'presented'
                ? bilingual('उपलब्ध', 'Present')
                : status === 'not_presented'
                  ? bilingual('उपलब्ध नाही', 'Missing')
                  : bilingual('लागू नाही', 'N/A')}
            </T>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/**
 * Document Checker Component
 * Displays a checklist of required documents and allows marking their status
 */
export function DocumentChecker({ documents, onDocumentStatusChange }: DocumentCheckerProps) {
  const language = useLanguageStore((s) => s.language);

  const items: DocumentCheckItem[] = DOC_CHECKLIST.map((enLabel, index) => ({
    index,
    enLabel,
    mrLabel: DOC_CHECKLIST_MR[index],
    status: documents[index],
  }));

  const presented = items.filter((i) => i.status === 'presented').length;
  const notPresented = items.filter((i) => i.status === 'not_presented').length;
  const notApplicable = items.filter((i) => i.status === 'not_applicable').length;
  const unchecked = items.filter((i) => i.status === null).length;
  const progress = Math.round(((items.length - unchecked) / items.length) * 100);

  return (
    <View style={{ gap: 12 }}>
      {/* Summary Card */}
      <Card style={{ gap: 10 }}>
        <H>{bilingual('कागदपत्र सत्यापन', 'Document Verification')}</H>

        {/* Progress Bar */}
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T muted>{bilingual('प्रगति', 'Progress')}</T>
            <T bold>{progress}%</T>
          </View>
          <View
            style={{
              height: 8,
              backgroundColor: colors.line,
              borderRadius: 4,
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                height: '100%',
                width: `${progress}%`,
                backgroundColor: colors.blue,
              }}
            />
          </View>
        </View>

        {/* Status Summary */}
        <View style={{ gap: 8, marginTop: 8 }}>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1, alignItems: 'center', paddingVertical: 8, backgroundColor: colors.bg, borderRadius: 6 }}>
              <T bold style={{ color: colors.blue, fontSize: 18 }}>{presented}</T>
              <T muted style={{ fontSize: 11 }}>{bilingual('उपलब्ध', 'Presented')}</T>
            </View>
            <View style={{ flex: 1, alignItems: 'center', paddingVertical: 8, backgroundColor: colors.bg, borderRadius: 6 }}>
              <T bold style={{ color: colors.red, fontSize: 18 }}>{notPresented}</T>
              <T muted style={{ fontSize: 11 }}>{bilingual('उपलब्ध नाही', 'Missing')}</T>
            </View>
            <View style={{ flex: 1, alignItems: 'center', paddingVertical: 8, backgroundColor: colors.bg, borderRadius: 6 }}>
              <T bold style={{ color: colors.muted, fontSize: 18 }}>{notApplicable}</T>
              <T muted style={{ fontSize: 11 }}>{bilingual('लागू नाही', 'Not applicable')}</T>
            </View>
            <View style={{ flex: 1, alignItems: 'center', paddingVertical: 8, backgroundColor: colors.bg, borderRadius: 6 }}>
              <T bold style={{ color: colors.amber, fontSize: 18 }}>{unchecked}</T>
              <T muted style={{ fontSize: 11 }}>{bilingual('प्रलंबित', 'Pending')}</T>
            </View>
          </View>
        </View>

        {/* Alert if documents missing */}
        {notPresented > 0 && (
          <View style={{ gap: 6, padding: 10, backgroundColor: '#FEF3C7', borderRadius: 6 }}>
            <T bold style={{ color: colors.navy, fontSize: 13 }}>
              {bilingual('⚠️ काही कागदपत्रे उपलब्ध नाहीत', '⚠️ Some documents are missing')}
            </T>
            <T muted style={{ fontSize: 12 }}>
              {bilingual(
                'उपलब्ध नसलेल्या कागदपत्रांसाठी नोटीस 1 जारी केली जाईल.',
                'Notice 1 will be issued for missing documents.',
              )}
            </T>
          </View>
        )}
      </Card>

      {/* Document Items */}
      <Card>
        <ScrollView contentContainerStyle={{ gap: 8 }} showsVerticalScrollIndicator={false}>
          {items.map((item) => (
            <DocumentCheckItem
              key={item.index}
              item={item}
              language={language}
              onStatusChange={(status) => onDocumentStatusChange(item.index, status)}
            />
          ))}
        </ScrollView>
      </Card>
    </View>
  );
}

/**
 * Quick reference card showing document requirements
 */
export function DocumentRequirementsCard() {
  const language = useLanguageStore((s) => s.language);
  const checklist = language === 'mr' ? DOC_CHECKLIST_MR : DOC_CHECKLIST;

  return (
    <Card style={{ gap: 10 }}>
      <H>{bilingual('आवश्यक कागदपत्रे', 'Required Documents')}</H>
      <T muted style={{ fontSize: 12 }}>
        {bilingual(
          'खालील 12 कागदपत्रांची तपासणी आवश्यक आहे. कोणतेही लागू कागदपत्र उपलब्ध नसल्यास नोटीस 1 जारी केली जाईल.',
          'The following 12 documents must be checked. If any are missing, Notice 1 will be issued.',
        )}
      </T>
      <View style={{ gap: 6, marginTop: 8 }}>
        {checklist.map((doc, idx) => (
          <View key={idx} style={{ flexDirection: 'row', gap: 8 }}>
            <T style={{ color: colors.muted }}>•</T>
            <T muted style={{ flex: 1, fontSize: 12 }}>{doc}</T>
          </View>
        ))}
      </View>
    </Card>
  );
}

/**
 * Document verification summary for case details view
 */
export function DocumentVerificationSummary({
  documents,
  khulasaReceived,
}: {
  documents: (InspectionDocumentStatus | null)[];
  khulasaReceived: boolean;
}) {
  const language = useLanguageStore((s) => s.language);

  const presented = documents.filter((d) => d === 'presented').length;
  const notPresented = documents.filter((d) => d === 'not_presented').length;
  const notApplicable = documents.filter((d) => d === 'not_applicable').length;
  const totalChecked = documents.filter((d) => d !== null).length;

  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <H>{bilingual('कागदपत्र सारांश', 'Documents Summary')}</H>
        {khulasaReceived && (
          <View style={{ backgroundColor: colors.blue, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 }}>
            <T bold style={{ color: '#fff', fontSize: 11 }}>
              {bilingual('खुलासा प्राप्त', 'Khulasa received')}
            </T>
          </View>
        )}
      </View>

      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T muted>{bilingual('एकूण तपासलेली', 'Total checked')}:</T>
          <T bold>{totalChecked}/{DOC_CHECKLIST.length}</T>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T muted>{bilingual('उपलब्ध', 'Presented')}:</T>
          <T bold style={{ color: colors.blue }}>{presented}</T>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T muted>{bilingual('उपलब्ध नाही', 'Missing')}:</T>
          <T bold style={{ color: colors.red }}>{notPresented}</T>
        </View>
        {notApplicable > 0 && (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T muted>{bilingual('लागू नाही', 'Not applicable')}:</T>
            <T bold style={{ color: colors.muted }}>{notApplicable}</T>
          </View>
        )}
      </View>

      {notPresented === 0 ? (
        <View style={{ padding: 8, backgroundColor: '#D1FAE5', borderRadius: 6 }}>
          <T style={{ color: colors.blue, fontSize: 12 }}>
            ✓ {bilingual('सर्व आवश्यक कागदपत्रे उपलब्ध आहेत', 'All required documents presented')}
          </T>
        </View>
      ) : (
        <View style={{ padding: 8, backgroundColor: '#FEF3C7', borderRadius: 6 }}>
          <T style={{ color: colors.navy, fontSize: 12 }}>
            ⚠️ {bilingual(`${notPresented} कागदपत्र(े) उपलब्ध नाहीत`, `${notPresented} document(s) missing`)}
          </T>
        </View>
      )}
    </Card>
  );
}
