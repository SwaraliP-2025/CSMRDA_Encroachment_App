import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { Card, H, Screen, T, bilingual } from './ui';
import { colors } from './theme';
import { useLanguageStore } from './i18n';
import { useStore } from './store';
import { DOC_CHECKLIST } from './rules';
import { FormField, FormSelect, FormSubmitButton, FormErrorMessage } from './FormComponents';
import { caseCreationSchema, CaseCreationFormData } from './schemas/caseSchema';
import { canWrite, useAuthStore } from './auth';
import { VillagePicker } from './VillagePicker';

/**
 * Reusable case creation form using React Hook Form + Zod validation.
 * Aligned with src/types.ts CaseOrigin and the local/shared store.
 */
export function NewCaseFormRHF({
  onCreated,
}: {
  onCreated?: (caseId: string) => void;
} = {}) {
  const router = useRouter();
  const language = useLanguageStore((s) => s.language);
  const role = useAuthStore((s) => s.role);
  const writable = canWrite(role);
  const createCase = useStore((s) => s.createCase);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | undefined>();
  const [talukaMr, setTalukaMr] = useState('');

  const {
    control,
    handleSubmit,
    formState: { errors },
    watch,
    setValue,
  } = useForm<CaseCreationFormData>({
    resolver: zodResolver(caseCreationSchema),
    mode: 'onBlur',
    defaultValues: {
      ownerName: '',
      mobile: '',
      village: '',
      taluka: '',
      district: '',
      gatNo: '',
      maujeNumber: '',
      address: '',
      origin: 'department_inspection',
      complaintReference: '',
      complaintReceivedAt: '',
    },
  });

  const origin = watch('origin');

  const onSubmit = async (data: CaseCreationFormData) => {
    if (!writable) {
      Alert.alert(
        bilingual('अनुमती नाही', 'Not permitted'),
        bilingual('या खात्याला क्षेत्रीय नोंदीची परवानगी नाही.', 'This account does not have permission to record field inspections.'),
      );
      return;
    }

    setSubmitting(true);
    setSubmitError(undefined);
    try {
      const caseId = await createCase(
        {
          ownerName: data.ownerName.trim(),
          mobile: data.mobile?.trim() ?? '',
          village: data.village.trim(),
          maujeNumber: data.maujeNumber?.trim() ?? '',
          taluka: data.taluka.trim(),
          district: data.district?.trim() ?? '',
          gatNo: data.gatNo.trim(),
          address: data.address?.trim() ?? '',
          origin: data.origin,
          ...(data.origin === 'complaint'
            ? {
                ...(data.complaintReference?.trim()
                  ? { complaintReference: data.complaintReference.trim() }
                  : {}),
                ...(data.complaintReceivedAt?.trim()
                  ? { complaintReceivedAt: data.complaintReceivedAt.trim() }
                  : {}),
              }
            : {}),
        },
        {
          inspectedAt: Date.now(),
          documents: DOC_CHECKLIST.map(() => 'not_presented'),
          note: '',
        },
      );

      if (onCreated) {
        onCreated(caseId);
      } else {
        router.replace(`/case/${caseId}`);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setSubmitError(message);
      Alert.alert(bilingual('अयशस्वी', 'Failed'), message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!writable) {
    return (
      <Screen>
        <Card>
          <T>
            {bilingual(
              'या खात्याला क्षेत्रीय नोंदीची परवानगी नाही.',
              'This account does not have permission to record field inspections.',
            )}
          </T>
        </Card>
      </Screen>
    );
  }

  const originOptions = [
    { value: 'department_inspection', label: bilingual('विभागीय पाहणी', 'Department inspection') },
    { value: 'complaint', label: bilingual('तक्रार / Takrar', 'Complaint / Takrar') },
  ] as const;

  return (
    <Screen>
      <Card>
        <H>{bilingual('नवीन प्रकरण', 'New case')}</H>
        <T muted>
          {bilingual('मालक आणि संपत्तीची माहिती भरा.', 'Enter owner and property details.')}
        </T>

        <View style={{ marginTop: 12 }}>
          <T style={{ color: colors.muted, fontSize: 15, fontWeight: '500', marginBottom: 8 }}>
            {bilingual('पाहणीचा स्रोत', 'Visit source')}
          </T>
          <FormSelect
            control={control}
            name="origin"
            label=""
            options={originOptions}
            error={errors.origin}
          />
        </View>

        {origin === 'complaint' && (
          <>
            <FormField
              control={control}
              name="complaintReference"
              label={bilingual('तक्रार संदर्भ क्रमांक (ऐच्छिक)', 'Complaint reference (optional)')}
              error={errors.complaintReference}
            />
            <FormField
              control={control}
              name="complaintReceivedAt"
              label={bilingual('तक्रार प्राप्त तारीख (YYYY-MM-DD, ऐच्छिक)', 'Complaint received date (optional)')}
              placeholder="YYYY-MM-DD"
              error={errors.complaintReceivedAt}
            />
          </>
        )}

        <FormField
          control={control}
          name="ownerName"
          label={bilingual('मालक / धारकाचे नाव *', 'Owner / holder name *')}
          placeholder={bilingual('नाव', 'Name')}
          error={errors.ownerName}
        />

        <FormField
          control={control}
          name="mobile"
          label={bilingual('मोबाइल क्रमांक', 'Mobile number')}
          placeholder="+91..."
          keyboardType="phone-pad"
          error={errors.mobile}
        />

        <View style={{ marginVertical: 12 }}>
          <VillagePicker
            value={watch('village')}
            onSelect={(village) => {
              setTalukaMr(village.talukaMr);
              setValue('village', village.nameEn, { shouldValidate: true });
              setValue('taluka', village.talukaEn, { shouldValidate: true });
            }}
          />
          {errors.village && (
            <T style={{ color: colors.red, fontSize: 13, marginTop: 4 }}>{errors.village.message}</T>
          )}
        </View>

        <FormField
          control={control}
          name="maujeNumber"
          label={bilingual('मौजे क्रमांक (ऐच्छिक)', 'Mauje number (optional)')}
          keyboardType="number-pad"
          error={errors.maujeNumber}
        />

        <FormField
          control={control}
          name="taluka"
          label={bilingual('तालुका', 'Taluka')}
          placeholder={language === 'mr' ? talukaMr : ''}
          error={errors.taluka}
          editable={false}
        />

        <FormField
          control={control}
          name="district"
          label={bilingual('जिल्हा (ऐच्छिक)', 'District (optional)')}
          error={errors.district}
        />

        <FormField
          control={control}
          name="gatNo"
          label={bilingual('गट / सर्वे / CTS क्रमांक *', 'Gat / Survey / CTS number *')}
          placeholder={bilingual('गट क्रमांक', 'Gat no')}
          error={errors.gatNo}
        />

        <FormField
          control={control}
          name="address"
          label={bilingual('पत्ता / जवळची खूण', 'Address / landmark')}
          placeholder={bilingual('पत्ता', 'Address')}
          multiline
          error={errors.address}
        />

        <FormErrorMessage message={submitError} />

        <FormSubmitButton
          label={bilingual('पुढे जा', 'Next')}
          onPress={handleSubmit(onSubmit)}
          isLoading={submitting}
        />
      </Card>
    </Screen>
  );
}
