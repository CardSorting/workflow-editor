/**
 * Custom hook for form validation with debouncing and accessibility
 * Implements industry-standard validation patterns
 */

import { useEffect, useRef, useCallback, useState } from 'react';
import { useDebounceCallback } from './useDebounceCallback';

export interface ValidationState {
  isValid: boolean;
  isDirty: boolean;
  isTouched: boolean;
  errors: Record<string, string[]>;
  warnings: string[];
}

export interface UseFormValidationOptions {
  /**
   * Validation mode: 'onChange' | 'onBlur' | 'onSubmit' | 'all'
   * Default: 'all'
   */
  mode?: 'onChange' | 'onBlur' | 'onSubmit' | 'all';
  /**
   * Debounce delay in milliseconds for onChange validation
   * Default: 300ms
   */
  debounceMs?: number;
  /**
   * Whether to validate on mount
   * Default: false
   */
  validateOnMount?: boolean;
  /**
   * Custom validation function
   */
  validate?: (values: Record<string, unknown>) => {
    errors: Record<string, string[]>;
    warnings?: string[];
  };
}

/**
 * Hook for form validation with debouncing and accessibility
 */
export function useFormValidation(
  values: Record<string, unknown>,
  options: UseFormValidationOptions = {}
) {
  const {
    mode = 'all',
    debounceMs = 300,
    validateOnMount = false,
    validate,
  } = options;

  const [validationState, setValidationState] = useState<ValidationState>({
    isValid: true,
    isDirty: false,
    isTouched: false,
    errors: {},
    warnings: [],
  });

  const touchedFields = useRef<Set<string>>(new Set());
  const initialValues = useRef<Record<string, unknown>>(values);

  // Check if form is dirty
  const isDirty = useCallback(() => {
    return JSON.stringify(values) !== JSON.stringify(initialValues.current);
  }, [values]);

  // Debounced validation function
  const debouncedValidate = useDebounceCallback(
    ((vals: Record<string, unknown>) => {
      if (!validate) return;

      const result = validate(vals);
      setValidationState((prev) => ({
        ...prev,
        isValid: Object.keys(result.errors).length === 0,
        errors: result.errors,
        warnings: result.warnings || [],
        isDirty: isDirty(),
      }));
    }) as (...args: unknown[]) => void,
    debounceMs
  );

  // Validate function
  const performValidation = useCallback(
    (vals: Record<string, unknown>) => {
      if (!validate) return;

      const result = validate(vals);
      setValidationState((prev) => ({
        ...prev,
        isValid: Object.keys(result.errors).length === 0,
        errors: result.errors,
        warnings: result.warnings || [],
        isDirty: isDirty(),
      }));
    },
    [validate, isDirty]
  );

  // Handle field blur
  const handleBlur = useCallback(
    (fieldName: string) => {
      touchedFields.current.add(fieldName);
      setValidationState((prev) => ({
        ...prev,
        isTouched: true,
      }));

      if (mode === 'onBlur' || mode === 'all') {
        performValidation(values);
      }
    },
    [mode, performValidation, values]
  );

  // Handle field change
  const handleChange = useCallback(
    (fieldName: string) => {
      touchedFields.current.add(fieldName);
      setValidationState((prev) => ({
        ...prev,
        isTouched: true,
        isDirty: isDirty(),
      }));

      if (mode === 'onChange' || mode === 'all') {
        debouncedValidate(values);
      }
    },
    [mode, debouncedValidate, values, isDirty]
  );

  // Validate on mount if requested
  useEffect(() => {
    if (validateOnMount && validate) {
      performValidation(values);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Validate on values change (for mode === 'all' or 'onChange')
  useEffect(() => {
    if (mode === 'onChange' || mode === 'all') {
      debouncedValidate(values);
    }
  }, [values, mode, debouncedValidate]);

  // Get field error
  const getFieldError = useCallback(
    (fieldName: string): string | undefined => {
      const errors = validationState.errors[fieldName];
      return errors && errors.length > 0 ? errors[0] : undefined;
    },
    [validationState.errors]
  );

  // Get all field errors
  const getFieldErrors = useCallback(
    (fieldName: string): string[] => {
      return validationState.errors[fieldName] || [];
    },
    [validationState.errors]
  );

  // Check if field has error
  const hasFieldError = useCallback(
    (fieldName: string): boolean => {
      return !!validationState.errors[fieldName]?.length;
    },
    [validationState.errors]
  );

  // Check if field is touched
  const isFieldTouched = useCallback(
    (fieldName: string): boolean => {
      return touchedFields.current.has(fieldName);
    },
    []
  );

  // Reset validation state
  const reset = useCallback(() => {
    touchedFields.current.clear();
    initialValues.current = { ...values };
    setValidationState({
      isValid: true,
      isDirty: false,
      isTouched: false,
      errors: {},
      warnings: [],
    });
  }, [values]);

  // Validate manually (for onSubmit)
  const validateForm = useCallback(() => {
    performValidation(values);
    return validationState.isValid;
  }, [performValidation, values, validationState.isValid]);

  return {
    ...validationState,
    getFieldError,
    getFieldErrors,
    hasFieldError,
    isFieldTouched,
    handleBlur,
    handleChange,
    validateForm,
    reset,
  };
}

