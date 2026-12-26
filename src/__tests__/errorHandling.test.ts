import {
  ApiError,
  ValidationError,
  NetworkError,
  parseApiError,
  getUserFriendlyErrorMessage,
  isRetryableError,
  retryWithBackoff,
} from '../errorHandling';

/**
 * Test cases for error handling utilities
 */

describe('Error Handling Utilities', () => {
  describe('ApiError', () => {
    it('should create an API error', () => {
      const error = new ApiError(500, new Error('Server error'), 'Internal server error');
      expect(error.statusCode).toBe(500);
      expect(error.message).toBe('Internal server error');
      expect(error.name).toBe('ApiError');
    });

    it('should create a 404 error', () => {
      const error = new ApiError(404, new Error('Not found'), 'Case not found');
      expect(error.statusCode).toBe(404);
      expect(error.message).toBe('Case not found');
    });
  });

  describe('ValidationError', () => {
    it('should create a validation error with field errors', () => {
      const fields = {
        email: 'Invalid email format',
        mobile: 'Mobile must be 10+ digits',
      };
      const error = new ValidationError(fields);
      expect(error.fields).toEqual(fields);
      expect(error.message).toBe('Validation failed');
    });
  });

  describe('NetworkError', () => {
    it('should create an offline error', () => {
      const error = new NetworkError(true, 'Device is offline');
      expect(error.isOffline).toBe(true);
      expect(error.message).toBe('Device is offline');
      expect(error.name).toBe('NetworkError');
    });

    it('should create a connection error', () => {
      const error = new NetworkError(false, 'Connection timeout');
      expect(error.isOffline).toBe(false);
    });
  });

  describe('parseApiError', () => {
    it('should parse an ApiError as-is', () => {
      const original = new ApiError(500, new Error('Server error'), 'Error message');
      const parsed = parseApiError(original);
      expect(parsed).toBe(original);
    });

    it('should parse a TypeError as network error', () => {
      const typeError = new TypeError('Failed to fetch');
      const parsed = parseApiError(typeError);
      expect(parsed).toBeInstanceOf(ApiError);
      expect(parsed.statusCode).toBe(0);
    });

    it('should parse a generic Error', () => {
      const error = new Error('Something went wrong');
      const parsed = parseApiError(error);
      expect(parsed).toBeInstanceOf(ApiError);
      expect(parsed.message).toBe('Something went wrong');
    });

    it('should parse a string as error', () => {
      const parsed = parseApiError('Error string');
      expect(parsed).toBeInstanceOf(ApiError);
      expect(parsed.message).toBe('Error string');
    });
  });

  describe('getUserFriendlyErrorMessage', () => {
    it('should return user-friendly message for validation error', () => {
      const error = new ValidationError({ email: 'Invalid' });
      const message = getUserFriendlyErrorMessage(error);
      expect(message).toBe('Please check your entries and try again.');
    });

    it('should return offline message', () => {
      const error = new NetworkError(true);
      const message = getUserFriendlyErrorMessage(error);
      expect(message).toContain('No internet connection');
    });

    it('should return generic message for 500 error', () => {
      const error = new ApiError(500, new Error(), 'Server error');
      const message = getUserFriendlyErrorMessage(error);
      expect(message).toBe('Server error. Please try again later.');
    });

    it('should return not found message for 404 error', () => {
      const error = new ApiError(404, new Error(), 'Not found');
      const message = getUserFriendlyErrorMessage(error);
      expect(message).toBe('The requested item was not found.');
    });

    it('should return permission message for 403 error', () => {
      const error = new ApiError(403, new Error(), 'Forbidden');
      const message = getUserFriendlyErrorMessage(error);
      expect(message).toContain('do not have permission');
    });

    it('should return unauthorized message for 401 error', () => {
      const error = new ApiError(401, new Error(), 'Unauthorized');
      const message = getUserFriendlyErrorMessage(error);
      expect(message).toContain('do not have permission');
    });
  });

  describe('isRetryableError', () => {
    it('should identify network error as retryable', () => {
      const error = new ApiError(0, new Error(), 'Network error');
      expect(isRetryableError(error)).toBe(true);
    });

    it('should identify server error (5xx) as retryable', () => {
      const error = new ApiError(500, new Error(), 'Server error');
      expect(isRetryableError(error)).toBe(true);
    });

    it('should identify 502 as retryable', () => {
      const error = new ApiError(502, new Error(), 'Bad gateway');
      expect(isRetryableError(error)).toBe(true);
    });

    it('should not identify 404 as retryable', () => {
      const error = new ApiError(404, new Error(), 'Not found');
      expect(isRetryableError(error)).toBe(false);
    });

    it('should not identify 401 as retryable', () => {
      const error = new ApiError(401, new Error(), 'Unauthorized');
      expect(isRetryableError(error)).toBe(false);
    });

    it('should not identify 403 as retryable', () => {
      const error = new ApiError(403, new Error(), 'Forbidden');
      expect(isRetryableError(error)).toBe(false);
    });

    it('should identify TypeError as retryable', () => {
      const error = new TypeError('Failed to fetch');
      expect(isRetryableError(error)).toBe(true);
    });
  });

  describe('retryWithBackoff', () => {
    jest.useFakeTimers();

    it('should succeed on first attempt', async () => {
      const fn = jest.fn().mockResolvedValue('success');
      const result = await retryWithBackoff(fn);
      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('should retry on network error', async () => {
      const error = new ApiError(0, new Error(), 'Network error');
      const fn = jest
        .fn()
        .mockRejectedValueOnce(error)
        .mockResolvedValueOnce('success');

      const promise = retryWithBackoff(fn, 2, 100);
      jest.advanceTimersByTime(100);
      const result = await promise;

      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(2);
    });

    it('should not retry on non-retryable error', async () => {
      const error = new ApiError(404, new Error(), 'Not found');
      const fn = jest.fn().mockRejectedValue(error);

      await expect(retryWithBackoff(fn, 3, 100)).rejects.toThrow();
      expect(fn).toHaveBeenCalledTimes(1); // No retry
    });

    it('should use exponential backoff', async () => {
      const error = new ApiError(0, new Error(), 'Network error');
      const fn = jest
        .fn()
        .mockRejectedValueOnce(error)
        .mockRejectedValueOnce(error)
        .mockResolvedValueOnce('success');

      const promise = retryWithBackoff(fn, 3, 100);

      // First retry after ~100ms
      jest.advanceTimersByTime(110);
      await Promise.resolve();

      // Second retry after ~200ms
      jest.advanceTimersByTime(210);
      const result = await promise;

      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(3);
    });

    it('should respect max retries', async () => {
      const error = new ApiError(500, new Error(), 'Server error');
      const fn = jest.fn().mockRejectedValue(error);

      const promise = retryWithBackoff(fn, 2, 50);
      jest.advanceTimersByTime(50);
      await Promise.resolve();
      jest.advanceTimersByTime(100);

      await expect(promise).rejects.toThrow();
      expect(fn).toHaveBeenCalledTimes(3); // 1 original + 2 retries
    });

    jest.useRealTimers();
  });
});
