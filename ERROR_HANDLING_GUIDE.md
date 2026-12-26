# Error Handling & Retry Logic Guide

## Overview

The CSMRDA app now has comprehensive error handling across forms, queries, and mutations with automatic retry logic for network failures.

---

## Error Types

### 1. API Errors
Errors from HTTP requests (fetch failures, server errors)

```typescript
import { ApiError, parseApiError } from './src/errorHandling';

try {
  await fetch('/api/cases');
} catch (error) {
  const apiError = parseApiError(error);
  console.error(`HTTP ${apiError.statusCode}: ${apiError.message}`);
}
```

### 2. Validation Errors
Form field validation failures

```typescript
import { ValidationError } from './src/errorHandling';

const error = new ValidationError({
  email: 'Email is required',
  mobile: 'Invalid phone number',
});
```

### 3. Network Errors
Device is offline or connection lost

```typescript
import { NetworkError } from './src/errorHandling';

const isOffline = !navigator.onLine;
const error = new NetworkError(isOffline, 'Connection lost');
```

---

## Automatic Retry Logic

### Query Retries

TanStack Query automatically retries failed requests with exponential backoff:

```typescript
// Configuration in src/queryClient.ts
{
  retry: 2,                          // Retry 2 times
  retryDelay: (attemptIndex) => 
    Math.min(1000 * 2 ** attemptIndex, 30000),
  // 1st retry after 1s, 2nd after 2s, capped at 30s
}
```

### Manual Retry with Backoff

```typescript
import { retryWithBackoff } from './src/errorHandling';

try {
  const data = await retryWithBackoff(
    () => fetch('/api/cases'),
    maxRetries = 3,
    baseDelayMs = 1000
  );
} catch (error) {
  console.error('Failed after retries:', error);
}
```

### Mutation Retries

```typescript
// Configured in queryClient.ts for mutations
{
  retry: 1,
  retryDelay: 1000,
}
```

---

## Error Handling in Components

### Using Error Boundary

Wrap your entire app to catch unexpected errors:

```typescript
import { ErrorBoundary } from './src/ErrorBoundary';

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
```

### Using Error Display Component

Show errors inline with dismiss and retry options:

```typescript
import { ErrorDisplay } from './src/ErrorBoundary';
import { useErrorHandler } from './src/ErrorBoundary';

export function MyComponent() {
  const { error, handleError, clearError } = useErrorHandler();

  const handleSubmit = async () => {
    try {
      await someAsyncOperation();
    } catch (err) {
      handleError(err);
    }
  };

  return (
    <>
      <ErrorDisplay
        error={error}
        onDismiss={clearError}
        onRetry={handleSubmit}
      />
      <button onClick={handleSubmit}>Submit</button>
    </>
  );
}
```

---

## Error Handling in Forms

### Form Validation Errors

React Hook Form + Zod provides automatic validation:

```typescript
import { FormField } from './src/FormComponents';
import { caseCreationSchema } from './src/schemas/caseSchema';

export function CaseForm() {
  const { control, formState: { errors } } = useForm({
    resolver: zodResolver(caseCreationSchema),
  });

  return (
    <>
      <FormField
        control={control}
        name="email"
        label="Email"
        error={errors.email}  // Shows Zod validation error
        rules={{ required: 'Email is required' }}
      />
      {/* error.message automatically displayed */}
    </>
  );
}
```

### Form Submission Errors

Catch errors from mutation:

```typescript
export function CaseForm() {
  const mutation = useCreateCaseMutation();
  const { control, handleSubmit } = useForm({
    resolver: zodResolver(caseCreationSchema),
  });

  const onSubmit = async (data) => {
    try {
      await mutation.mutateAsync(data);
      Alert.alert('Success', 'Case created');
    } catch (error) {
      Alert.alert('Error', error.message);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      {/* form fields */}
      <FormSubmitButton
        label="Create"
        isLoading={mutation.isPending}
        error={mutation.error?.message}
      />
    </form>
  );
}
```

---

## Error Handling in Queries

### Query with Error Handling

```typescript
import { useCasesWithSync } from './src/hooks/useCasesWithSync';
import { getUserFriendlyErrorMessage } from './src/errorHandling';

export function CasesList() {
  const { data, isLoading, error, refetch } = useCasesWithSync();

  if (isLoading) return <Loading />;

  if (error) {
    const message = getUserFriendlyErrorMessage(error);
    return (
      <ErrorDisplay
        error={new Error(message)}
        onDismiss={() => {}}
        onRetry={() => refetch()}
      />
    );
  }

  return <CaseItems cases={data} />;
}
```

### Handling Different Error Types

```typescript
import { isRetryableError } from './src/errorHandling';

export function MyComponent() {
  const { error, refetch } = useCasesQuery();

  if (error) {
    if (isRetryableError(error)) {
      return (
        <Card>
          <T>Connection issue. Try again?</T>
          <Button onPress={() => refetch()}>Retry</Button>
        </Card>
      );
    } else {
      return (
        <Card>
          <T>This error can't be fixed by retrying.</T>
          <T muted>{error.message}</T>
        </Card>
      );
    }
  }

  return <Content />;
}
```

---

## Offline Support

### Automatic Offline Handling

TanStack Query automatically:
- Uses cached data when offline
- Queues mutations for retry when online
- Shows sync indicator when reconnecting

### Manual Connection Check

```typescript
import { useConnectionStatus } from './src/hooks/useSyncStatus';

export function MyComponent() {
  const { isOnline } = useConnectionStatus();

  if (!isOnline) {
    return (
      <Card>
        <T>You are offline. Using cached data.</T>
      </Card>
    );
  }

  return <Content />;
}
```

### Force Offline Mode (for testing)

```typescript
// In browser console
navigator.onLine = false; // Go offline
window.dispatchEvent(new Event('offline'));

navigator.onLine = true; // Go online
window.dispatchEvent(new Event('online'));
```

---

## User-Friendly Error Messages

### Automatic Message Generation

```typescript
import { getUserFriendlyErrorMessage } from './src/errorHandling';

try {
  await someOperation();
} catch (error) {
  const message = getUserFriendlyErrorMessage(error);
  // Returns: "No internet connection. Please check your connectivity."
  // Or: "Server error. Please try again later."
  // Or: "You do not have permission to perform this action."
  Alert.alert('Error', message);
}
```

### Custom Error Messages

```typescript
// Define in your schema
export const caseCreationSchema = z.object({
  email: z
    .string()
    .min(1, 'Email is required')
    .email('Invalid email format'),
  mobile: z
    .string()
    .regex(/^\+?[0-9]{10,}$/, 'Mobile must be 10+ digits'),
});

// Zod automatically generates these messages
// They appear in form field error displays
```

---

## Testing Error Scenarios

### Test Network Failures

```typescript
// Mock fetch to simulate network error
global.fetch = jest.fn(() => 
  Promise.reject(new TypeError('Failed to fetch'))
);

// Should trigger retry logic
await expect(useCasesQuery()).rejects.toThrow();
```

### Test Offline Mode

```typescript
// Simulate going offline
Object.defineProperty(navigator, 'onLine', {
  writable: true,
  value: false,
});

// Query should use cached data
const { data } = useCasesWithSync();
expect(data).toBeDefined(); // Uses cache
```

### Test Validation Errors

```typescript
// Try to create case with invalid data
await expect(
  useCasesQuery().mutateAsync({
    ownerName: 'J', // Too short
    email: 'invalid', // Invalid format
  })
).rejects.toThrow('Validation failed');
```

---

## Error Logging

### Production Error Tracking

For production, integrate Sentry (already in package.json):

```typescript
// In app/_layout.tsx
import * as Sentry from '@sentry/react-native';

Sentry.init({
  dsn: 'YOUR_SENTRY_DSN',
  environment: 'production',
});

// Errors automatically captured and sent to Sentry
```

### Local Error Logging

Errors automatically logged to console in development:

```
❌ Failed to fetch cases: HTTP 500: Internal Server Error
❌ Retry attempt 1 of 3 after 1000ms
❌ Retry attempt 2 of 3 after 2000ms
✅ Success after retry
```

---

## Best Practices

### 1. Always Handle Mutations Errors

```typescript
// ✅ Good
try {
  await mutation.mutateAsync(data);
} catch (error) {
  showErrorToUser(error);
}

// ❌ Avoid
await mutation.mutateAsync(data); // Error swallowed
```

### 2. Provide Retry Options

```typescript
// ✅ Good - gives user control
<ErrorDisplay
  error={error}
  onRetry={() => refetch()}
/>

// ❌ Avoid - no way to recover
{error && <Text>{error.message}</Text>}
```

### 3. Use Appropriate Timeouts

```typescript
// ✅ Good - reasonable retry attempts
retry: 2, // 2 retries = 1s + 2s = 3s total
retryDelay: (i) => Math.min(1000 * 2 ** i, 10000),

// ❌ Avoid - infinite retries or no timeout
retry: Infinity, // Could retry forever
retryDelay: () => 1000, // No exponential backoff
```

### 4. Clear Errors When Appropriate

```typescript
// ✅ Good - clears error when user dismisses
<ErrorDisplay
  error={error}
  onDismiss={() => clearError()}
/>

// ❌ Avoid - error persists forever
{error && <ErrorDisplay error={error} />}
```

### 5. Distinguish Retryable vs Non-Retryable

```typescript
// ✅ Good
if (isRetryableError(error)) {
  showRetryButton();
} else {
  showDismissButton();
}

// ❌ Avoid
showRetryButton(); // May never succeed
```

---

## Troubleshooting

### Mutations Not Retrying

**Problem**: API error but no automatic retry
**Solution**: Check queryClient configuration - mutations have `retry: 1`

```typescript
// In src/queryClient.ts
mutations: {
  retry: 1, // ← Make sure this is set
  retryDelay: 1000,
}
```

### Errors Not Showing in UI

**Problem**: Error happens but user sees nothing
**Solution**: Wrap component with ErrorBoundary or add error display

```typescript
// Add to component
const { error, handleError } = useErrorHandler();
return <ErrorDisplay error={error} />;
```

### Infinite Retry Loop

**Problem**: Component keeps retrying same failing request
**Solution**: Check if error is retryable before retrying

```typescript
if (isRetryableError(error)) {
  refetch(); // Only retry network errors
} else {
  showErrorMessage(error); // Show permanent errors
}
```

### Offline Sync Issues

**Problem**: Data doesn't sync when coming back online
**Solution**: Ensure `refetchOnReconnect: true` in queryClient

```typescript
// In src/queryClient.ts
refetchOnReconnect: true, // ← Must be enabled
refetchOnWindowFocus: true,
```

---

## Related Files

- Error Utilities: `src/errorHandling.ts`
- Error Components: `src/ErrorBoundary.tsx`
- Query Configuration: `src/queryClient.ts`
- Form Components: `src/FormComponents.tsx`
- API Hooks: `src/hooks/useCases.ts`
- Error Guide: This file

---

## Next Steps

1. ✅ Install error handling utilities
2. 📝 Add ErrorBoundary to root component
3. 📝 Test error scenarios (offline, timeout, 500s)
4. 📝 Set up Sentry for production monitoring
5. 📝 Document team error handling standards
