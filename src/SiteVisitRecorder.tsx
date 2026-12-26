import React, { useState } from 'react';
import { View, ScrollView } from 'react-native';
import { Btn, Card, H, T, bilingual } from './ui';
import { colors } from './theme';
import { useLanguageStore, t } from './i18n';
import { Icon } from './icons';

export type SiteVisitStep = 'start' | 'location' | 'checklist' | 'photos' | 'documents' | 'notes' | 'review';

interface SiteVisitRecorderProps {
  currentStep: SiteVisitStep;
  onStepChange: (step: SiteVisitStep) => void;
  checkedDocuments: number;
  totalDocuments: number;
  photosCount: number;
  note: string;
  onNoteChange: (note: string) => void;
  locationSet: boolean;
  canSubmit: boolean;
  onSubmit: () => void;
  isSubmitting: boolean;
}

interface StepIndicatorProps {
  step: SiteVisitStep;
  label: string;
  status: 'pending' | 'active' | 'completed';
  onPress?: () => void;
}

function StepIndicator({ step, label, status, onPress }: StepIndicatorProps) {
  const bgColor = status === 'active' ? colors.navy : status === 'completed' ? colors.blue : colors.line;
  const textColor = status === 'pending' ? colors.muted : '#fff';

  return (
    <View
      style={{
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 20,
        backgroundColor: bgColor,
        marginRight: 8,
        marginBottom: 8,
      }}
    >
      <T style={{ color: textColor, fontSize: 12, fontWeight: status === 'active' ? 'bold' : 'normal' }}>
        {status === 'completed' ? '✓' : ''} {label}
      </T>
    </View>
  );
}

/**
 * Site Visit Recorder Guide Component
 * Provides step-by-step guidance and progress tracking for recording site inspections
 */
export function SiteVisitRecorderGuide({
  currentStep,
  checkedDocuments,
  totalDocuments,
  photosCount,
  note,
}: Partial<SiteVisitRecorderProps>) {
  const language = useLanguageStore((s) => s.language);

  const steps: Array<{ key: SiteVisitStep; label: string; marathi: string }> = [
    { key: 'location', label: 'Location', marathi: 'स्थान' },
    { key: 'checklist', label: 'Checklist', marathi: 'तपासणी यादी' },
    { key: 'photos', label: 'Photos', marathi: 'छायाचित्रे' },
    { key: 'documents', label: 'Documents', marathi: 'कागदपत्रे' },
    { key: 'notes', label: 'Notes', marathi: 'टिप्पणी' },
  ];

  const getStepStatus = (step: SiteVisitStep) => {
    if (step === currentStep) return 'active';
    const stepIndex = steps.findIndex((s) => s.key === step);
    const currentIndex = steps.findIndex((s) => s.key === currentStep);
    return stepIndex < currentIndex ? 'completed' : 'pending';
  };

  return (
    <Card>
      <View style={{ gap: 12 }}>
        <H>{bilingual('स्थळ पाहणी नोंदवणे', 'Recording Site Visit')}</H>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
          {steps.map((step) => (
            <StepIndicator
              key={step.key}
              step={step.key}
              label={language === 'mr' ? step.marathi : step.label}
              status={getStepStatus(step.key)}
            />
          ))}
        </View>

        <View style={{ gap: 8, padding: 10, backgroundColor: colors.bg, borderRadius: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center' }}>
              <T bold style={{ color: '#fff', fontSize: 12 }}>✓</T>
            </View>
            <T style={{ flex: 1 }}>{checkedDocuments ?? 0}/{totalDocuments ?? 12} {bilingual('कागदपत्रे तपासली', 'documents checked')}</T>
          </View>

          {(photosCount ?? 0) > 0 && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center' }}>
                <T bold style={{ color: '#fff', fontSize: 12 }}>📸</T>
              </View>
              <T style={{ flex: 1 }}>{photosCount} {bilingual('स्थळ छायाचित्रे', 'site photos captured')}</T>
            </View>
          )}

          {note && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center' }}>
                <T bold style={{ color: '#fff', fontSize: 12 }}>📝</T>
              </View>
              <T style={{ flex: 1 }}>{bilingual('टिप्पणी जोडली', 'Note added')}</T>
            </View>
          )}
        </View>
      </View>
    </Card>
  );
}

/**
 * Quick reference checklist for site visit items
 */
export function SiteVisitChecklist({ itemsChecked, totalItems }: { itemsChecked: number; totalItems: number }) {
  const language = useLanguageStore((s) => s.language);
  const percentage = totalItems > 0 ? Math.round((itemsChecked / totalItems) * 100) : 0;

  return (
    <Card style={{ gap: 8 }}>
      <H>{bilingual('तपासणी यादी प्रगति', 'Checklist Progress')}</H>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View
          style={{
            width: 60,
            height: 60,
            borderRadius: 30,
            backgroundColor: colors.line,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <T bold style={{ fontSize: 20, color: colors.navy }}>{percentage}%</T>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <T bold>{itemsChecked}/{totalItems} {bilingual('आइटम तपासली', 'items checked')}</T>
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
                width: `${percentage}%`,
                backgroundColor: colors.blue,
              }}
            />
          </View>
        </View>
      </View>
    </Card>
  );
}

/**
 * Site Visit Instructions Card
 */
export function SiteVisitInstructions() {
  const language = useLanguageStore((s) => s.language);

  return (
    <Card style={{ gap: 10 }}>
      <H>{bilingual('निर्देश', 'Instructions')}</H>
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <T style={{ fontSize: 16 }}>1️⃣</T>
          <T muted style={{ flex: 1, fontSize: 13 }}>
            {bilingual('स्थान सेट करा: GPS-टॅग केलेले स्थळ पाहणी स्थान', 'Set location: GPS-tagged site visit location')}
          </T>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <T style={{ fontSize: 16 }}>2️⃣</T>
          <T muted style={{ flex: 1, fontSize: 13 }}>
            {bilingual('तपासणी यादी: सर्व 12 कागदपत्रे तपासा', 'Review checklist: Mark all 12 documents as presented/not presented')}
          </T>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <T style={{ fontSize: 16 }}>3️⃣</T>
          <T muted style={{ flex: 1, fontSize: 13 }}>
            {bilingual('छायाचित्रे: स्थळ सामान्य दृश्य आणि तपशीलांची छायाचित्रे घ्या', 'Photos: Capture site overview and detailed photos')}
          </T>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <T style={{ fontSize: 16 }}>4️⃣</T>
          <T muted style={{ flex: 1, fontSize: 13 }}>
            {bilingual('कागदपत्रे: PDF किंवा स्कॅन केलेली छायाचित्रे अपलोड करा', 'Documents: Upload PDFs or scanned document images')}
          </T>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <T style={{ fontSize: 16 }}>5️⃣</T>
          <T muted style={{ flex: 1, fontSize: 13 }}>
            {bilingual('टिप्पणी: कोणतीही महत्वाची माहिती जोडा', 'Notes: Add any important observations')}
          </T>
        </View>
      </View>
    </Card>
  );
}

/**
 * Pre-submission review card
 */
export function SiteVisitReview({
  ownerName,
  village,
  gatNo,
  photosCount,
  documentsCount,
  note,
}: {
  ownerName: string;
  village: string;
  gatNo: string;
  photosCount: number;
  documentsCount: number;
  note: string;
}) {
  const language = useLanguageStore((s) => s.language);

  return (
    <Card style={{ gap: 10 }}>
      <H>{bilingual('अंतिम पुनरावलोकन', 'Final Review')}</H>
      <View style={{ gap: 8, padding: 10, backgroundColor: colors.bg, borderRadius: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T muted>{bilingual('मालक', 'Owner')}:</T>
          <T bold>{ownerName}</T>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T muted>{bilingual('गाव', 'Village')}:</T>
          <T bold>{village}</T>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T muted>{bilingual('गट क्रमांक', 'Gat No')}:</T>
          <T bold>{gatNo}</T>
        </View>
        <View style={{ height: 1, backgroundColor: colors.line, marginVertical: 8 }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T muted>{bilingual('छायाचित्रे', 'Photos')}:</T>
          <T bold style={{ color: photosCount > 0 ? colors.blue : colors.red }}>{photosCount}</T>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T muted>{bilingual('कागदपत्रे अपलोड', 'Documents uploaded')}:</T>
          <T bold style={{ color: documentsCount > 0 ? colors.blue : colors.red }}>{documentsCount}</T>
        </View>
        {note && (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <T muted>{bilingual('टिप्पणी', 'Note')}:</T>
            <T bold style={{ flex: 1, textAlign: 'right', marginLeft: 8 }}>{note.slice(0, 50)}...</T>
          </View>
        )}
      </View>
    </Card>
  );
}
