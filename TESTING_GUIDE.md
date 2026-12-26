# Testing Guide for React Hook Form + TanStack Query

## Overview

This guide explains how to test forms and sync behavior in the CSMRDA app.

---

## Unit Tests

### Form Validation Tests

Located in `src/__tests__/formValidation.test.ts`

```bash
npm test formValidation.test.ts
```

Tests cover:
- ✅ Valid form data acceptance
- ✅ Required field validation
- ✅ Field format validation (email, phone)
- ✅ Optional field handling
- ✅ Error message generation

**Example Test:**

```typescript
it('should reject case with missing owner name', () => {
  const invalidData = {
    ownerName: '',
    village: 'Pune',
    gatNo: '123/A',
  };

  const result = caseCreationSchema.safeParse(invalidData);
  expect(result.success).toBe(false);
  expect(result.error.flatten().fieldErrors.ownerName).toBeDefined();
});
```

### Error Handling Tests

Located in `src/__tests__/errorHandling.test.ts`

```bash
npm test errorHandling.test.ts
```

Tests cover:
- ✅ Error class instantiation
- ✅ Error parsing (fetch, http, generic)
- ✅ Retry logic (exponential backoff, max retries)
- ✅ Retryable error detection (5xx, network errors)
- ✅ Non-retryable error handling (404, 403, 401)
- ✅ User-friendly error messages

**Example Test:**

```typescript
it('should identify network error as retryable', () => {
  const error = new ApiError(0, new Error(), 'Network error');
  expect(isRetryableError(error)).toBe(true);
});

it('should not identify 404 as retryable', () => {
  const error = new ApiError(404, new Error(), 'Not found');
  expect(isRetryableError(error)).toBe(false);
});
```

---

## Integration Tests

### Testing React Hook Form

```typescript
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { NewCaseFormRHF } from './NewCaseFormRHF';

describe('NewCaseFormRHF', () => {
  it('should display validation error on blur', async () => {
    render(<NewCaseFormRHF />);
    
    const ownerNameInput = screen.getByLabelText('Owner / holder name');
    fireEvent.blur(ownerNameInput);

    await waitFor(() => {
      expect(screen.getByText('Owner name is required')).toBeVisible();
    });
  });

  it('should submit valid form', async () => {
    const onSubmit = jest.fn();
    render(<NewCaseFormRHF onSubmit={onSubmit} />);

    const ownerNameInput = screen.getByLabelText('Owner / holder name');
    const villageInput = screen.getByLabelText('Village');
    const gatInput = screen.getByLabelText('Gat number');
    const submitButton = screen.getByRole('button', { name: 'Next' });

    fireEvent.changeText(ownerNameInput, 'John Doe');
    fireEvent.changeText(villageInput, 'Pune');
    fireEvent.changeText(gatInput, '123/A');
    fireEvent.press(submitButton);

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          ownerName: 'John Doe',
          village: 'Pune',
          gatNo: '123/A',
        })
      );
    });
  });

  it('should show loading state during submission', async () => {
    const slowSubmit = jest.fn(
      () => new Promise(resolve => setTimeout(resolve, 1000))
    );
    render(<NewCaseFormRHF onSubmit={slowSubmit} />);

    const submitButton = screen.getByRole('button', { name: 'Next' });
    fireEvent.press(submitButton);

    expect(screen.getByText('Saving...')).toBeVisible();
  });

  it('should display error message on submission failure', async () => {
    const failingSubmit = jest.fn(() =>
      Promise.reject(new Error('API error'))
    );
    render(<NewCaseFormRHF onSubmit={failingSubmit} />);

    // ... fill form
    const submitButton = screen.getByRole('button', { name: 'Next' });
    fireEvent.press(submitButton);

    await waitFor(() => {
      expect(screen.getByText('API error')).toBeVisible();
    });
  });
});
```

### Testing TanStack Query Hooks

```typescript
import { renderHook, waitFor } from '@testing-library/react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import { useCasesQuery } from './hooks/useCases';

describe('useCasesQuery', () => {
  it('should fetch cases successfully', async () => {
    const wrapper = ({ children }) => (
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    );

    const { result } = renderHook(() => useCasesQuery(), { wrapper });

    expect(result.current.isLoading).toBe(true);

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
      expect(result.current.data).toBeArray();
    });
  });

  it('should handle fetch error', async () => {
    // Mock fetch to fail
    global.fetch = jest.fn(() =>
      Promise.reject(new TypeError('Failed to fetch'))
    );

    const wrapper = ({ children }) => (
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    );

    const { result } = renderHook(() => useCasesQuery(), { wrapper });

    await waitFor(() => {
      expect(result.current.error).toBeDefined();
      expect(result.current.isError).toBe(true);
    });
  });

  it('should retry on failure', async () => {
    const mockFetch = jest.fn()
      .mockRejectedValueOnce(new TypeError('Network error'))
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve([]) });

    global.fetch = mockFetch;

    const wrapper = ({ children }) => (
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    );

    const { result } = renderHook(() => useCasesQuery(), { wrapper });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
      expect(mockFetch).toHaveBeenCalledTimes(2); // 1 original + 1 retry
    });
  });
});
```

---

## End-to-End Tests

### Testing Form Submission Flow

```typescript
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import { NewCaseFormRHF } from './NewCaseFormRHF';
import { queryClient } from './queryClient';

describe('Form Submission E2E', () => {
  it('should create case end-to-end', async () => {
    // Mock API
    global.fetch = jest.fn((url) => {
      if (url === '/api/cases' && method === 'POST') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            id: 'case-123',
            ownerName: 'John Doe',
            village: 'Pune',
            gatNo: '123/A',
          }),
        });
      }
    });

    const wrapper = ({ children }) => (
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    );

    render(<NewCaseFormRHF />, { wrapper });

    // Fill form
    fireEvent.changeText(screen.getByLabelText('Owner'), 'John Doe');
    fireEvent.changeText(screen.getByLabelText('Village'), 'Pune');
    fireEvent.changeText(screen.getByLabelText('Gat'), '123/A');

    // Submit
    fireEvent.press(screen.getByRole('button', { name: 'Next' }));

    // Verify success
    await waitFor(() => {
      expect(screen.getByText('Case created')).toBeVisible();
    });
  });
});
```

---

## Manual Testing

### Test Offline Sync Behavior

**Setup:**
1. Run app: `npm start`
2. Create a case
3. Observe network tab

**Steps:**

1. **Go Offline:**
   - Browser DevTools → Network → Throttling → Offline
   - Try to fetch data
   - Observe: Uses cached data, shows "Using cached data"

2. **Come Back Online:**
   - Change throttling back to Online
   - Observe: Automatic refetch starts
   - Observe: "Syncing..." indicator appears
   - Observe: Data updates with fresh results

3. **Modify Data Offline:**
   - Go offline
   - Try to create case
   - Observe: Error message shown
   - Observe: Can edit form but submit disabled

**Expected Results:**
- ✅ Cached data always available offline
- ✅ Automatic sync when online
- ✅ Error messages clear and actionable
- ✅ No data loss during sync

---

### Test Retry Logic

**Setup:**
1. Browser DevTools → Network → Throttling → Slow 3G

**Steps:**

1. **Slow Network Request:**
   - Try to fetch cases
   - Observe: First attempt fails
   - Observe: Retry after ~1 second
   - Observe: Success on second attempt

2. **Network Timeout:**
   - Throttle to "Offline"
   - Try to fetch data
   - Change back to "Online" after 2 seconds
   - Observe: Auto-retry and success

3. **Server Error (5xx):**
   - Mock server to return 500
   - Try to fetch data
   - Observe: Retries 2 times
   - Observe: Error message after all retries exhausted

**Expected Results:**
- ✅ Automatic retries on network errors
- ✅ Exponential backoff (1s, 2s, 4s...)
- ✅ No infinite retry loops
- ✅ Clear error after max retries

---

### Test Form Validation

**Steps:**

1. **Empty Form Submission:**
   - Open form
   - Click submit immediately
   - Observe: Validation errors show immediately

2. **Progressive Validation:**
   - Fill owner name
   - Tab out (blur)
   - Observe: Error clears or shows (depending on value)

3. **Email Format:**
   - Enter mobile: "123" (too short)
   - Tab out
   - Observe: Error message
   - Correct to: "+919876543210"
   - Observe: Error clears

4. **Optional Fields:**
   - Leave optional fields blank
   - Submit form
   - Observe: Form submits successfully

**Expected Results:**
- ✅ Validation on blur
- ✅ Error messages match schema
- ✅ Optional fields don't block submission
- ✅ Clear error/success states

---

### Test Error Boundary

**Steps:**

1. **Component Throws Error:**
   - Trigger a component that throws
   - Observe: Error boundary catches it
   - Observe: Error UI shows with message
   - Observe: Retry button available

2. **Error Persistence:**
   - Close error display
   - Observe: Error state clears
   - Observe: Normal UI renders

**Expected Results:**
- ✅ Errors don't crash app
- ✅ Clear error messages
- ✅ Retry option works
- ✅ Can recover from errors

---

## Automation Testing

### Setting Up Jest + React Native Testing Library

```bash
npm install --save-dev @testing-library/react-native @testing-library/jest-native jest
```

Create `jest.config.js`:

```typescript
module.exports = {
  preset: 'react-native',
  setupFilesAfterEnv: ['@testing-library/jest-native/extend-expect'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  testMatch: ['**/__tests__/**/*.test.ts', '**/**/*.test.ts'],
};
```

Run tests:

```bash
npm test                          # Run all tests
npm test formValidation.test.ts   # Specific test file
npm test -- --watch              # Watch mode
npm test -- --coverage           # Coverage report
```

---

## Continuous Integration

### GitHub Actions Workflow

Create `.github/workflows/test.yml`:

```yaml
name: Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      - run: npm install
      - run: npm run typecheck
      - run: npm test -- --coverage
      - uses: codecov/codecov-action@v3
```

---

## Coverage Goals

Aim for these coverage targets:

- **Statements**: 80%+
- **Branches**: 75%+
- **Functions**: 80%+
- **Lines**: 80%+

Check coverage:

```bash
npm test -- --coverage
```

View HTML report:

```bash
npm test -- --coverage
open coverage/lcov-report/index.html
```

---

## Common Test Patterns

### Mocking API Responses

```typescript
global.fetch = jest.fn((url) => {
  if (url === '/api/cases') {
    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve([
        { id: 'case-1', ownerName: 'John' },
      ]),
    });
  }
});
```

### Mocking Mutations

```typescript
jest.mock('./hooks/useCases', () => ({
  useCreateCaseMutation: () => ({
    mutateAsync: jest.fn().mockResolvedValue({ id: 'case-123' }),
    isPending: false,
    error: null,
  }),
}));
```

### Testing Async Operations

```typescript
it('should handle async operation', async () => {
  const { result } = renderHook(() => useMyHook());

  await waitFor(() => {
    expect(result.current.data).toBeDefined();
  });
});
```

### Testing Error States

```typescript
it('should handle error', async () => {
  global.fetch = jest.fn(() =>
    Promise.reject(new Error('API error'))
  );

  const { result } = renderHook(() => useCasesQuery());

  await waitFor(() => {
    expect(result.current.error).toBeDefined();
  });
});
```

---

## Troubleshooting

### Tests Not Finding Modules

**Problem**: `Cannot find module '@/hooks'`
**Solution**: Check `jest.config.js` has correct `moduleNameMapper`

### Async Tests Timing Out

**Problem**: Test times out waiting for Promise
**Solution**: Increase timeout or use `waitFor()` with options:

```typescript
await waitFor(
  () => { /* assertion */ },
  { timeout: 5000 }
);
```

### Mock Not Working

**Problem**: Fetch still calls real API
**Solution**: Clear mocks between tests:

```typescript
beforeEach(() => {
  jest.clearAllMocks();
});
```

### QueryClient Contamination

**Problem**: Tests affect each other
**Solution**: Create fresh QueryClient per test:

```typescript
beforeEach(() => {
  queryClient.clear();
});
```

---

## Resources

- [Jest Documentation](https://jestjs.io/)
- [React Native Testing Library](https://testing-library.com/docs/react-native-testing-library/intro/)
- [TanStack Query Testing](https://tanstack.com/query/latest/docs/framework/react/testing)
- [Test Examples](./src/__tests__/)

---

## Next Steps

1. ✅ Set up Jest and testing libraries
2. ✅ Write unit tests for validation
3. ✅ Write integration tests for forms
4. 📝 Add E2E tests with Cypress
5. 📝 Set up CI/CD pipeline
6. 📝 Achieve 80%+ code coverage
