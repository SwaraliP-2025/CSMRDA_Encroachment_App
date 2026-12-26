import { FieldValues, Path, UseFormRegisterReturn, FieldError } from 'react-hook-form';

/**
 * Hook to get field props and error state for React Hook Form
 * Simplifies binding form fields to UI components
 */
export function useFormField<T extends FieldValues, K extends Path<T>>(
  fieldName: K,
  registration: UseFormRegisterReturn,
  error?: FieldError,
) {
  return {
    ...registration,
    error: error?.message,
    isError: !!error,
  };
}
