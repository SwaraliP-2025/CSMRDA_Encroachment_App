import React from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, TextInputProps, ViewStyle } from 'react-native';
import { Controller, FieldValues, Path, PathValue, Control, FieldError, RegisterOptions } from 'react-hook-form';
import { colors } from './theme';
import { bilingual } from './ui';
import { useLanguageStore } from './i18n';

/**
 * FormField component that wraps TextInput with React Hook Form
 * Handles validation errors, labels, and styling
 */
export function FormField<T extends FieldValues, K extends Path<T>>({
  control,
  name,
  label,
  error,
  defaultValue,
  rules,
  ...inputProps
}: {
  control: Control<T>;
  name: K;
  label: string | { en: string; mr: string };
  error?: FieldError;
  defaultValue?: PathValue<T, K>;
  rules?: RegisterOptions<T, K>;
  keyboardType?: TextInputProps['keyboardType'];
  multiline?: boolean;
  placeholder?: string;
  secureTextEntry?: boolean;
  editable?: boolean;
  style?: ViewStyle;
}) {
  useLanguageStore((s) => s.language);
  const displayLabel = typeof label === 'string' ? label : bilingual(label.mr, label.en);

  return (
    <View style={styles.fieldContainer}>
      <Text style={styles.label}>{displayLabel}</Text>
      <Controller
        control={control}
        name={name}
        rules={rules}
        defaultValue={defaultValue}
        render={({ field: { onChange, onBlur, value } }) => (
          <TextInput
            {...inputProps}
            onChangeText={onChange}
            onBlur={onBlur}
            value={value == null ? '' : String(value)}
            accessibilityLabel={displayLabel}
            placeholderTextColor="#6B7280"
            style={[
              styles.input,
              error && styles.inputError,
              inputProps.multiline && { minHeight: 80, textAlignVertical: 'top' },
              inputProps.style,
            ]}
          />
        )}
      />
      {error && <Text style={styles.errorText}>{error.message}</Text>}
    </View>
  );
}

/**
 * FormSelect component for dropdown selections
 * Maps options to Pressable buttons
 */
export function FormSelect<T extends FieldValues, K extends Path<T>>({
  control,
  name,
  label,
  options,
  error,
  defaultValue,
  rules,
}: {
  control: Control<T>;
  name: K;
  label: string | { en: string; mr: string };
  options: ReadonlyArray<{ readonly value: string; readonly label: string }>;
  error?: FieldError;
  defaultValue?: PathValue<T, K>;
  rules?: RegisterOptions<T, K>;
}) {
  useLanguageStore((s) => s.language);
  const displayLabel = typeof label === 'string' ? label : bilingual(label.mr, label.en);

  return (
    <View style={styles.fieldContainer}>
      {!!displayLabel && <Text style={styles.label}>{displayLabel}</Text>}
      <Controller
        control={control}
        name={name}
        rules={rules}
        defaultValue={defaultValue}
        render={({ field: { onChange, value } }) => (
          <View style={styles.selectContainer}>
            {options.map((option) => (
              <Pressable
                key={option.value}
                onPress={() => onChange(option.value)}
                style={[
                  styles.selectOption,
                  value === option.value && styles.selectOptionActive,
                ]}
              >
                <Text
                  style={[
                    styles.selectOptionText,
                    value === option.value && styles.selectOptionTextActive,
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      />
      {error && <Text style={styles.errorText}>{error.message}</Text>}
    </View>
  );
}

/**
 * FormCheckbox component for boolean fields
 */
export function FormCheckbox<T extends FieldValues, K extends Path<T>>({
  control,
  name,
  label,
  error,
  defaultValue,
  rules,
}: {
  control: Control<T>;
  name: K;
  label: string | { en: string; mr: string };
  error?: FieldError;
  defaultValue?: PathValue<T, K>;
  rules?: RegisterOptions<T, K>;
}) {
  useLanguageStore((s) => s.language);
  const displayLabel = typeof label === 'string' ? label : bilingual(label.mr, label.en);

  return (
    <View style={styles.fieldContainer}>
      <Controller
        control={control}
        name={name}
        rules={rules}
        defaultValue={defaultValue}
        render={({ field: { onChange, value } }) => (
          <Pressable
            style={styles.checkboxContainer}
            onPress={() => onChange(!value)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: !!value }}
            accessibilityLabel={displayLabel}
          >
            <View style={[styles.checkbox, value && styles.checkboxActive]}>
              {value && <Text style={styles.checkboxMark}>✓</Text>}
            </View>
            <Text style={styles.checkboxLabel}>{displayLabel}</Text>
          </Pressable>
        )}
      />
      {error && <Text style={styles.errorText}>{error.message}</Text>}
    </View>
  );
}

/**
 * FormErrorMessage component for displaying form-level errors
 */
export function FormErrorMessage({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <View style={styles.formError}>
      <Text style={styles.formErrorText}>{message}</Text>
    </View>
  );
}

/**
 * FormSubmitButton component with loading state
 */
export function FormSubmitButton({
  label,
  onPress,
  isLoading,
  disabled,
  error,
}: {
  label: string;
  onPress: () => void;
  isLoading?: boolean;
  disabled?: boolean;
  error?: string;
}) {
  useLanguageStore((s) => s.language);
  return (
    <>
      {error && <FormErrorMessage message={error} />}
      <Pressable
        onPress={onPress}
        disabled={disabled || isLoading}
        style={[
          styles.submitButton,
          (disabled || isLoading) && styles.submitButtonDisabled,
        ]}
      >
        <Text style={styles.submitButtonText}>
          {isLoading ? bilingual('जतन करत आहे...', 'Saving...') : label}
        </Text>
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  fieldContainer: {
    gap: 4,
    marginBottom: 12,
  },
  label: {
    color: colors.muted,
    fontSize: 15,
    fontWeight: '500',
  },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 8,
    padding: 12,
    backgroundColor: '#fff',
    color: colors.text,
    fontSize: 16,
  },
  inputError: {
    borderColor: colors.red,
    borderWidth: 1.5,
  },
  errorText: {
    color: colors.red,
    fontSize: 13,
    marginTop: 4,
    fontWeight: '500',
  },
  selectContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  selectOption: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#fff',
  },
  selectOptionActive: {
    backgroundColor: colors.navy,
    borderColor: colors.navy,
  },
  selectOptionText: {
    color: colors.text,
    fontSize: 14,
  },
  selectOptionTextActive: {
    color: '#fff',
    fontWeight: '600',
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 2,
    borderColor: colors.line,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  checkboxActive: {
    backgroundColor: colors.navy,
    borderColor: colors.navy,
  },
  checkboxMark: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  checkboxLabel: {
    color: colors.text,
    fontSize: 16,
    flex: 1,
  },
  formError: {
    backgroundColor: colors.red + '11',
    borderLeftWidth: 4,
    borderLeftColor: colors.red,
    borderRadius: 6,
    padding: 12,
    marginBottom: 12,
  },
  formErrorText: {
    color: colors.red,
    fontSize: 14,
    fontWeight: '500',
  },
  submitButton: {
    backgroundColor: colors.navy,
    borderRadius: 6,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
  },
});
