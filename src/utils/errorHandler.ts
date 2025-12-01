/**
 * Comprehensive error handling utilities
 * Handles all backend error response formats and provides user-friendly messages
 */

import axios from 'axios';

export interface FormattedError {
  message: string;
  status?: number;
  fieldErrors?: Record<string, string[]>;
  retryable?: boolean;
  rateLimitInfo?: {
    retryAfter?: number;
    limit?: number;
    remaining?: number;
  };
}

/**
 * Comprehensive error message formatter
 * Handles all backend error response formats
 */
export function formatErrorMessage(error: unknown): string {
  // Handle AbortError (cancelled/timeout)
  if (error instanceof Error && error.name === 'AbortError') {
    return 'Request was cancelled or timed out.';
  }

  // Handle network errors
  if (axios.isAxiosError(error)) {
    // Network error (no response)
    if (!error.response && error.request) {
      if (error.message?.includes('timeout') || error.message?.includes('timed out')) {
        return 'Request timed out. Please try again.';
      }
      if (error.message?.includes('Network Error') || error.code === 'ERR_NETWORK') {
        return 'Network error. Please check your internet connection and try again.';
      }
      return 'Network error. Please check your connection and try again.';
    }

    // HTTP error responses
    if (error.response) {
      const status = error.response.status;
      const data = error.response.data;

      // Rate limiting (429)
      if (status === 429) {
        const retryAfter = error.response.headers?.['retry-after'];
        if (retryAfter) {
          return `Rate limit exceeded. Please try again after ${retryAfter} seconds.`;
        }
        return 'Rate limit exceeded. Please wait a moment and try again.';
      }

      // Payment required (402)
      if (status === 402) {
        return 'Insufficient credits. Please upgrade your plan or purchase more credits.';
      }

      // Forbidden (403)
      if (status === 403) {
        return extractErrorMessage(data) || 'Access denied. You may not have permission to perform this action.';
      }

      // Not found (404)
      if (status === 404) {
        return 'Resource not found. Please refresh the page and try again.';
      }

      // Request timeout (408)
      if (status === 408) {
        return 'Request timed out. Please try again.';
      }

      // Server errors (500+)
      if (status >= 500) {
        return 'Server error. Our team has been notified. Please try again later.';
      }

      // Extract error message from response data
      const errorMessage = extractErrorMessage(data);
      if (errorMessage) {
        return errorMessage;
      }
    }
  }

  // Handle DRF validation errors (field-specific)
  if (error && typeof error === 'object') {
    const errorObj = error as Record<string, unknown>;
    
    // Check for DRF format: {'field_name': ['error1', 'error2']}
    const fieldErrors: string[] = [];
    for (const [field, messages] of Object.entries(errorObj)) {
      if (field !== 'detail' && field !== 'error' && field !== 'message' && field !== 'non_field_errors') {
        if (Array.isArray(messages)) {
          fieldErrors.push(`${field}: ${messages.join(', ')}`);
        } else if (typeof messages === 'string') {
          fieldErrors.push(`${field}: ${messages}`);
        }
      }
    }

    if (fieldErrors.length > 0) {
      return fieldErrors.join('. ');
    }

    // Check for detail field (DRF standard)
    if (errorObj.detail) {
      return Array.isArray(errorObj.detail) 
        ? errorObj.detail.join('. ') 
        : String(errorObj.detail);
    }

    // Check for error field (custom format)
    if (errorObj.error) {
      return Array.isArray(errorObj.error) 
        ? errorObj.error.join('. ') 
        : String(errorObj.error);
    }

    // Check for message field
    if (errorObj.message) {
      return String(errorObj.message);
    }

    // Check for non_field_errors (DRF format)
    if (errorObj.non_field_errors) {
      return Array.isArray(errorObj.non_field_errors) 
        ? errorObj.non_field_errors.join('. ') 
        : String(errorObj.non_field_errors);
    }
  }

  // Handle string errors
  if (typeof error === 'string') {
    return error;
  }

  // Handle Error objects
  if (error instanceof Error) {
    return error.message || 'An unexpected error occurred.';
  }

  // Fallback
  return 'An unexpected error occurred. Please try again or contact support if the problem persists.';
}

/**
 * Extract error message from various response formats
 */
function extractErrorMessage(data: unknown): string | null {
  if (!data || typeof data !== 'object') {
    return null;
  }

  const errorObj = data as Record<string, unknown>;

  // Check for detail field (DRF standard)
  if (errorObj.detail) {
    return Array.isArray(errorObj.detail) 
      ? errorObj.detail.join('. ') 
      : String(errorObj.detail);
  }

  // Check for error field (custom format)
  if (errorObj.error) {
    return Array.isArray(errorObj.error) 
      ? errorObj.error.join('. ') 
      : String(errorObj.error);
  }

  // Check for message field
  if (errorObj.message) {
    return String(errorObj.message);
  }

  // Check for non_field_errors (DRF format)
  if (errorObj.non_field_errors) {
    return Array.isArray(errorObj.non_field_errors) 
      ? errorObj.non_field_errors.join('. ') 
      : String(errorObj.non_field_errors);
  }

  return null;
}

/**
 * Parse backend validation errors and extract field-specific errors
 */
export function parseBackendErrors(error: unknown): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};

  if (!error || typeof error !== 'object') {
    return fieldErrors;
  }

  const errorObj = error as Record<string, unknown>;

  for (const [field, messages] of Object.entries(errorObj)) {
    // Skip general error fields
    if (field === 'detail' || field === 'error' || field === 'message' || field === 'non_field_errors' || field === 'status' || field === 'statusText') {
      continue;
    }

    if (Array.isArray(messages)) {
      fieldErrors[field] = messages.map(String);
    } else if (typeof messages === 'string') {
      fieldErrors[field] = [messages];
    }
  }

  return fieldErrors;
}

/**
 * Check if error is retryable
 */
export function isRetryableError(error: unknown): boolean {
  if (axios.isAxiosError(error)) {
    // Don't retry on client errors (4xx) except 429 (rate limit)
    if (error.response?.status) {
      const status = error.response.status;
      if (status >= 400 && status < 500 && status !== 429) {
        return false;
      }
      // Retry on server errors (5xx) and rate limits (429)
      if (status >= 500 || status === 429) {
        return true;
      }
    }

    // Retry on network errors
    if (!error.response && error.request) {
      return true;
    }
  }

  return false;
}

/**
 * Extract rate limit information from error
 */
export function extractRateLimitInfo(error: unknown): {
  retryAfter?: number;
  limit?: number;
  remaining?: number;
} | null {
  if (!axios.isAxiosError(error) || error.response?.status !== 429) {
    return null;
  }

  const data = error.response.data;
  if (data && typeof data === 'object') {
    const errorObj = data as Record<string, unknown>;
    return {
      retryAfter: error.response.headers?.['retry-after'] 
        ? parseInt(error.response.headers['retry-after'], 10) 
        : undefined,
      limit: typeof errorObj.limit === 'number' ? errorObj.limit : undefined,
      remaining: typeof errorObj.remaining === 'number' ? errorObj.remaining : undefined,
    };
  }

  return null;
}

/**
 * Format error into a structured object
 */
export function formatError(error: unknown): FormattedError {
  const message = formatErrorMessage(error);
  const fieldErrors = parseBackendErrors(error);
  const retryable = isRetryableError(error);
  const rateLimitInfo = extractRateLimitInfo(error);

  let status: number | undefined;
  if (axios.isAxiosError(error) && error.response) {
    status = error.response.status;
  }

  return {
    message,
    status,
    fieldErrors: Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined,
    retryable,
    rateLimitInfo: rateLimitInfo || undefined,
  };
}

