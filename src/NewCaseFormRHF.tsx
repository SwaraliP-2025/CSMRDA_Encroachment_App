import React, { useState } from 'react';
import { Alert, Platform, View } from 'react-native';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import * as ImageManipulator from 'expo-image-manipulator';
import { useRouter } from 'expo-router';
import { Card, H, Screen, T, bilingual } from './ui';
import { colors } from './theme';
import { useLanguageStore } from './i18n';
import { useCreateCaseMutation } from './hooks/useCases';
import { FormField, FormSelect, FormSubmitButton, FormErrorMessage } from './FormComponents';
import { caseCreationSchema, CaseCreationFormData } from './schemas/caseSchema';
import { useVillagesByTaluka, useTalukas } from './hooks/useVillages';
import { canWrite, useAuthStore } from './auth';
import { VillagePicker } from './VillagePicker';
import { CaseOrigin } from './types';

/**
 * New case creation form using React Hook Form + Zod validation
 * Replaces manual state management with RHF for better performance
 */
export function NewCaseFormRHF() {
  const router = useRouter();
  const language = useLanguageStore((s) => s.language);
  const role = useAuthStore((s) => s.role);
  const writable = canWrite(role);
  const createCaseMutation = useCreateCaseMutation();
  
  const [origin, setOrigin] = useState<CaseOrigin>('routine_survey');
  const [complaintReference, setComplaintReference] = useState('');
  const [complaintReceivedAt, setComplaintReceivedAt] = useState('');
  const [selectedVillage, setSelectedVillage] = useState<{ nameEn: string; talukaEn: string; talukaMr: string } | null>(null);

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
      gatNo: '',
      maujeNumber: '',
      address: '',
      origin: 'routine_survey',
    },
  });

  const selectedTaluka = watch('taluka');
  const { data: villagesByTaluka } = useVillagesByTaluka(selectedTaluka);

  const onSubmit = async (data: CaseCreationFormData) => {
    if (!writable) {
      Alert.alert(
        bilingual('अनुमती नाही', 'Not permitted'),
        bilingual('या खात्याला क्षेत्रीय नोंदीची परवानगी नाही.', 'This account does not have permission to record field inspections.'),
      );
      return;
    }

    try {
      const payload = {
        ...data,
        origin,
        ...(origin === 'complaint'
          ? {
              ...(complaintReference.trim() ? { complaintReference: complaintReference.trim() } : {}),
              ...(complaintReceivedAt.trim() ? { complaintReceivedAt: complaintReceivedAt.trim() } : {}),
            }
          : {}),
      };

      await createCaseMutation.mutateAsync(payload);
      
      // Success - navigate to new case
      Alert.alert(
        bilingual('प्रकरण तयार झाले', 'Case created'),
        bilingual('पहिली नोटीस जारी करण्यासाठी पुढे जा.', 'Proceed to issue the First Notice.'),
      );
    } catch (error) {
      Alert.alert(
        bilingual('अयशस्वी', 'Failed'),
        error instanceof Error ? error.message : String(error),
      );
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
    { value: 'complaint', label: bilingual('तक्रार', 'Complaint') },
    { value: 'routine_survey', label: bilingual('नियमित पाहणी', 'Routine survey') },
    { value: 'pilot_data', label: bilingual('पायलट डेटा', 'Pilot data') },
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
            defaultValue="routine_survey"
            rules={{ required: true }}
          />
        </View>

        {origin === 'complaint' && (
          <>
            <FormField
              control={control}
              name="complaintReference"
              label={bilingual('तक्रार संदर्भ क्रमांक (ऐच्छिक)', 'Complaint reference (optional)')}
              error={errors.complaintReference}
              defaultValue={complaintReference}
            />
            <FormField
              control={control}
              name="complaintReceivedAt"
              label={bilingual('तक्रार प्राप्त तारीख (YYYY-MM-DD, ऐच्छिक)', 'Complaint received date (optional)')}
              placeholder="YYYY-MM-DD"
              error={errors.complaintReceivedAt}
              defaultValue={complaintReceivedAt}
            />
          </>
        )}

        <FormField
          control={control}
          name="ownerName"
          label={bilingual('मालक / धारकाचे नाव *', 'Owner / holder name *')}
          placeholder="नाव / Name"
          error={errors.ownerName}
          rules={{ required: true }}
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
              setSelectedVillage(village);
              setValue('village', village.nameEn);
              setValue('taluka', village.talukaEn);
            }}
          />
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
          error={errors.taluka}
          editable={false}
        />

        <FormField
          control={control}
          name="gatNo"
          label={bilingual('गट / सर्वे / CTS क्रमांक *', 'Gat / Survey / CTS number *')}
          placeholder="गट क्रमांक / Gat no"
          error={errors.gatNo}
          rules={{ required: true }}
        />

        <FormField
          control={control}
          name="address"
          label={bilingual('पत्ता / जवळची खूण', 'Address / landmark')}
          placeholder="पत्ता / Address"
          multiline
          error={errors.address}
        />

        <FormErrorMessage message={createCaseMutation.error?.message} />

        <FormSubmitButton
          label={bilingual('पुढे जा', 'Next')}
          onPress={handleSubmit(onSubmit)}
          isLoading={createCaseMutation.isPending}
          error={createCaseMutation.error?.message}
        />
      </Card>
    </Screen>
  );
}
