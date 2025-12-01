/**
 * Reusable form field component with accessibility and validation
 * Implements WCAG 2.1 AA standards for form accessibility
 */

import React from 'react';
import { AlertCircle } from 'lucide-react';
import { clsx } from 'clsx';

export interface FormFieldProps {
  /**
   * Field label
   */
  label: string;
  /**
   * Field name for form association
   */
  name: string;
  /**
   * Field ID for accessibility
   */
  id?: string;
  /**
   * Whether field is required
   */
  required?: boolean;
  /**
   * Error message(s) to display
   */
  error?: string | string[];
  /**
   * Warning message(s) to display
   */
  warning?: string | string[];
  /**
   * Help text to display
   */
  helpText?: string;
  /**
   * Character count (for text fields)
   */
  characterCount?: {
    current: number;
    max: number;
  };
  /**
   * Whether field is disabled
   */
  disabled?: boolean;
  /**
   * Additional CSS classes
   */
  className?: string;
  /**
   * Field content
   */
  children: React.ReactNode;
}

/**
 * FormField component with accessibility and validation support
 */
export const FormField: React.FC<FormFieldProps> = ({
  label,
  name,
  id,
  required = false,
  error,
  warning,
  helpText,
  characterCount,
  disabled = false,
  className,
  children,
}) => {
  const fieldId = id || `field-${name}`;
  const errorId = `${fieldId}-error`;
  const helpId = `${fieldId}-help`;
  const hasError = !!error;
  const hasWarning = !!warning && !hasError;

  // Format error messages
  const errorMessages = Array.isArray(error) ? error : error ? [error] : [];
  const warningMessages = Array.isArray(warning) ? warning : warning ? [warning] : [];

  return (
    <div className={clsx('space-y-2', className)}>
      <label
        htmlFor={fieldId}
        className={clsx(
          'block text-sm font-medium',
          hasError ? 'text-red-700' : 'text-gray-700',
          disabled && 'text-gray-400'
        )}
      >
        {label}
        {required && (
          <span className="text-red-500 ml-1" aria-label="required">
            *
          </span>
        )}
      </label>

      <div className="relative">
        {React.isValidElement(children)
          ? React.cloneElement(children as React.ReactElement<React.InputHTMLAttributes<HTMLInputElement> | React.TextareaHTMLAttributes<HTMLTextAreaElement> | React.SelectHTMLAttributes<HTMLSelectElement>>, {
              id: fieldId,
              name,
              'aria-invalid': hasError ? 'true' : 'false',
              'aria-describedby': clsx(
                hasError && errorId,
                helpText && helpId,
                characterCount && `${fieldId}-count`
              ),
              'aria-required': required ? 'true' : 'false',
              disabled,
              className: clsx(
                (children.props as { className?: string }).className,
                'w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 transition-colors',
                hasError
                  ? 'border-red-300 focus:ring-red-500 bg-red-50 focus:bg-white'
                  : hasWarning
                  ? 'border-yellow-300 focus:ring-yellow-500 bg-yellow-50 focus:bg-white'
                  : 'border-gray-300 focus:ring-blue-500 bg-white',
                disabled && 'bg-gray-100 cursor-not-allowed opacity-60'
              ),
            })
          : children}
      </div>

      {/* Error messages */}
      {hasError && (
        <div
          id={errorId}
          role="alert"
          aria-live="polite"
          className="flex items-start gap-2 text-sm text-red-600"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            {errorMessages.map((msg, idx) => (
              <div key={idx}>{msg}</div>
            ))}
          </div>
        </div>
      )}

      {/* Warning messages */}
      {hasWarning && (
        <div
          role="alert"
          aria-live="polite"
          className="flex items-start gap-2 text-sm text-yellow-700"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            {warningMessages.map((msg, idx) => (
              <div key={idx}>{msg}</div>
            ))}
          </div>
        </div>
      )}

      {/* Help text */}
      {helpText && !hasError && (
        <p id={helpId} className="text-sm text-gray-500">
          {helpText}
        </p>
      )}

      {/* Character count */}
      {characterCount && (
        <p
          id={`${fieldId}-count`}
          className={clsx(
            'text-xs',
            characterCount.current > characterCount.max
              ? 'text-red-600'
              : characterCount.current > characterCount.max * 0.9
              ? 'text-yellow-600'
              : 'text-gray-500'
          )}
        >
          {characterCount.current}/{characterCount.max} characters
        </p>
      )}
    </div>
  );
};

