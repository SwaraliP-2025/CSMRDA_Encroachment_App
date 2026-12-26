/**
 * Centralized error handling for forms and queries
 */

export class ApiError extends Error {
  constructor(
    public statusCode: number,
    public originalError: unknown,
    message: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export class ValidationError extends Error {
  constructor(
    public fields: Record<string, string>,
    message = 'Validation failed'
  ) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class NetworkError extends Error {
  constructor(
    public isOffline: boolean,
    message = 'Network error'
  ) {
    super(message);
    this.name = 'NetworkError';
  }
}

/**
 * Parse API error response
 */
export function parseApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  if (error instanceof Response) {
    return new ApiError(
      error.status,
      error,
      `API Error: ${error.statusText}`
    );
  }

  if (error instanceof TypeError) {
    // Network error (fetch failed). On React Native navigator.onLine may be undefined.
    const isOffline = typeof navigator !== 'undefined'
      && typeof navigator.onLine === 'boolean'
      && !navigator.onLine;
    if (isOffline) {
      return new ApiError(
        0,
        error,
        'No internet connection. Using cached data.'
      );
    }
    return new ApiError(
      0,
      error,
      `Network error: ${error.message}`
    );
  }

  if (error instanceof Error) {
    return new ApiError(500, error, error.message);
  }

  return new ApiError(500, error, String(error));
}

/**
 * User-friendly error message
 */
export function getUserFriendlyErrorMessage(error: unknown): string {
  if (error instanceof ValidationError) {
    return 'Please check your entries and try again.';
  }

  if (error instanceof NetworkError) {
    return error.isOffline
      ? 'No internet connection. Please check your connectivity.'
      : 'Network error. Please try again.';
  }

  if (error instanceof ApiError) {
    if (error.statusCode === 0 || error.statusCode === 500) {
      return 'Server error. Please try again later.';
    }
    if (error.statusCode === 404) {
      return 'The requested item was not found.';
    }
    if (error.statusCode === 403 || error.statusCode === 401) {
      return 'You do not have permission to perform this action.';
    }
    if (error.statusCode >= 400 && error.statusCode < 500) {
      return `Client error: ${error.message}`;
    }
    return error.message;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return 'An unexpected error occurred. Please try again.';
}

/**
 * Check if error is retryable
 */
export function isRetryableError(error: unknown): boolean {
  if (error instanceof ApiError) {
    // Retry on network errors (0), server errors (5xx)
    return error.statusCode === 0 || error.statusCode >= 500;
  }

  if (error instanceof TypeError) {
    // Network errors are retryable
    return error.message.includes('fetch');
  }

  return false;
}

/**
 * Retry with exponential backoff
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries = 3,
  baseDelayMs = 1000
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      // Don't retry if not retryable
      if (!isRetryableError(error)) {
        throw error;
      }

      // Don't retry on last attempt
      if (attempt === maxRetries) {
        throw error;
      }

      // Exponential backoff
      const delayMs = baseDelayMs * Math.pow(2, attempt);
      const jitter = Math.random() * delayMs * 0.1; // 10% jitter
      await new Promise((resolve) => setTimeout(resolve, delayMs + jitter));

      console.log(`Retry attempt ${attempt + 1} of ${maxRetries} after ${delayMs + jitter}ms`);
    }
  }

  throw lastError;
}

/**
 * Validation error from form submission
 */
export function formatValidationErrors(
  errors: Record<string, { message?: string }>
): Record<string, string> {
  return Object.entries(errors).reduce<Record<string, string>>(
    (acc, [field, error]) => ({
      ...acc,
      [field]: error.message || `Error in ${field}`,
    }),
    {}
  );
}
