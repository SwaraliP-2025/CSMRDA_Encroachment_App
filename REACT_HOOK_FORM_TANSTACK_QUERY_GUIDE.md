# React Hook Form + TanStack Query Integration Guide

## Overview

This guide explains the new React Hook Form and TanStack Query integration added to the CSMRDA app. These libraries improve form responsiveness, caching, and server state management.

---

## What Changed

### Before (Old System)
- Manual form state management with useState
- Manual API calls with fetch
- Zustand for all state (UI + server)
- No automatic caching or retry logic
- Forms re-rendered on every keystroke

### After (New System)
- React Hook Form for form state (minimal re-renders)
- Zod for validation (shared frontend/backend schemas)
- TanStack Query for server state (caching, retries, sync)
- Zustand still used for UI state (backward compatible)
- Automatic refetch on connection restore

---

## Architecture

### File Structure

```
src/
├── queryClient.ts              # TanStack Query configuration
├── QueryProvider.tsx           # Provider wrapper for queries
├── storeAdapter.ts            # Bridge between Zustand and TanStack Query
├── FormComponents.tsx          # Reusable form field components
├── schemas/
│   └── caseSchema.ts          # Zod validation schemas
├── hooks/
│   ├── useCases.ts            # Case CRUD operations
│   ├── useCasesWithSync.ts    # Cases with automatic sync
│   ├── useVillages.ts         # Village data (cached)
│   ├── useAuth.ts             # Auth mutations
│   └── useSyncStatus.ts       # Connection/sync status
├── NewCaseFormRHF.tsx         # Example form using RHF
└── CasesList.tsx              # Case list with TanStack Query
```

---

## Usage Examples

### 1. Using React Hook Form + Zod for Forms

```typescript
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormField, FormSubmitButton } from './FormComponents';
import { caseCreationSchema } from './schemas/caseSchema';

export function MyForm() {
  const { control, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(caseCreationSchema),
    mode: 'onBlur',
  });

  const onSubmit = async (data) => {
    // Data is validated and typed
    console.log(data); // CaseCreationFormData
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <FormField
        control={control}
        name="ownerName"
        label="Owner Name"
        error={errors.ownerName}
        rules={{ required: true }}
      />
      <FormSubmitButton
        label="Submit"
        onPress={handleSubmit(onSubmit)}
      />
    </form>
  );
}
```

### 2. Using TanStack Query for Cases

```typescript
import { useCasesWithSync } from './hooks/useCasesWithSync';

export function CasesDashboard() {
  // Automatic caching, retries, refetch on connection restore
  const { data: cases = [], isLoading, error, isFetching } = useCasesWithSync();

  if (isLoading) return <Loading />;
  if (error) return <Error error={error} />;

  return (
    <div>
      {isFetching && <SyncingIndicator />}
      {cases.map(c => <CaseCard key={c.id} case={c} />)}
    </div>
  );
}
```

### 3. Creating Cases with Mutations

```typescript
import { useCreateCaseMutation } from './hooks/useCases';

export function CreateCaseForm() {
  const mutation = useCreateCaseMutation();

  const onSubmit = async (data) => {
    try {
      const newCase = await mutation.mutateAsync(data);
      console.log('Case created:', newCase.id);
    } catch (error) {
      console.error('Failed:', error);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      {/* form fields */}
      <button disabled={mutation.isPending}>
        {mutation.isPending ? 'Creating...' : 'Create Case'}
      </button>
    </form>
  );
}
```

### 4. Villages (Cached Static Data)

```typescript
import { useVillagesQuery, useVillagesByTaluka } from './hooks/useVillages';

export function VillageForm() {
  // Cached forever (static data)
  const { data: allVillages } = useVillagesQuery();
  
  // Filtered by taluka
  const taluka = 'Pune';
  const { data: villagesInTaluka } = useVillagesByTaluka(taluka);

  return (
    <select>
      {villagesInTaluka?.map(v => (
        <option key={v.nameEn}>{v.nameEn}</option>
      ))}
    </select>
  );
}
```

### 5. Manual Sync/Retry

```typescript
import { useSyncCases } from './hooks/useCasesWithSync';
import { useCasesQuery } from './hooks/useCases';

export function SyncButton() {
  const { refetch } = useCasesQuery();
  
  return (
    <button onClick={() => refetch()}>
      Sync Now
    </button>
  );
}
```

---

## Validation Schemas

### Case Creation Schema

```typescript
// From src/schemas/caseSchema.ts
import { caseCreationSchema } from './schemas/caseSchema';

const data = {
  ownerName: 'John Doe',           // Required, min 3 chars
  mobile: '+919876543210',         // Optional, regex validated
  village: 'Pune',                 // Required
  gatNo: '123/A',                  // Required
  maujeNumber: '45',               // Optional
  address: 'Near temple',          // Optional
  origin: 'complaint',             // 'complaint' | 'routine_survey' | 'pilot_data'
};

// Validate
const result = caseCreationSchema.safeParse(data);
if (result.success) {
  console.log(result.data); // Typed as CaseCreationFormData
} else {
  console.error(result.error); // Validation errors
}
```

---

## Caching Strategy

### Query Configuration (in queryClient.ts)

```typescript
{
  staleTime: 5 * 60 * 1000,        // Fresh for 5 minutes
  gcTime: 10 * 60 * 1000,          // Keep for 10 minutes
  retry: 2,                         // Retry failed requests 2x
  refetchOnWindowFocus: true,       // Refetch when app regains focus
  refetchOnReconnect: true,         // Refetch when connection restored
}
```

### Cache Keys

- `['cases']` - All cases list
- `['cases', id]` - Single case by ID
- `['villages']` - All villages (cached forever)
- `['villages', 'taluka', talukaName]` - Villages by taluka
- `['talukas']` - All talukas

---

## Migration Path

### Phase 1: New Forms (This Week)
✅ Use React Hook Form + Zod for new forms
✅ Existing forms continue to work (backward compatible)

### Phase 2: Queries (Next Week)
✅ Use TanStack Query for new data fetches
✅ Store still works for existing features

### Phase 3: Full Migration (Later)
- Gradually move all server state to TanStack Query
- Keep Zustand for UI-only state (dialogs, modals, etc.)
- Use storeAdapter for smooth transition

---

## Error Handling

### Form Validation Errors

```typescript
<FormField
  control={control}
  name="mobile"
  label="Mobile"
  error={errors.mobile}  // Shows error message from Zod schema
  rules={{ required: 'Mobile is required' }}
/>
```

### Query Errors

```typescript
const { data, error, isError } = useCasesQuery();

if (isError) {
  return (
    <ErrorCard
      message={error?.message}
      onRetry={() => refetch()}
    />
  );
}
```

### Mutation Errors

```typescript
const mutation = useCreateCaseMutation();

try {
  await mutation.mutateAsync(data);
} catch (error) {
  // Handle error (toast, alert, etc.)
  console.error(error);
}
```

---

## Retry Logic

### Automatic Retries

```typescript
// Configured in queryClient.ts
retry: 2,                          // Retry 2 times
retryDelay: (attemptIndex) => 
  Math.min(1000 * 2 ** attemptIndex, 30000),  // Exponential backoff
```

### Manual Retry

```typescript
const { refetch } = useCasesQuery();

// Try again
refetch();
```

---

## Offline Support

### Automatic Behavior

1. **Online → Offline**: Data stays cached, queries disabled
2. **Offline → Online**: Automatic refetch triggered
3. **Slow Network**: Longer staleTime, more aggressive caching
4. **No Network**: Uses cached data

### Manual Check

```typescript
import { useConnectionStatus } from './hooks/useSyncStatus';

export function MyComponent() {
  const { isOnline } = useConnectionStatus();
  
  return isOnline ? <SyncButton /> : <CachedDataInfo />;
}
```

---

## Performance Tips

### 1. Component Re-renders

React Hook Form only re-renders the specific field that changed:

```typescript
// Only firstName field re-renders when user types
<FormField control={control} name="firstName" />
<FormField control={control} name="lastName" />
```

### 2. Query Deduplication

Identical queries within 1 second are deduplicated automatically:

```typescript
// Both get same cached data
useCasesQuery(); // First
useCasesQuery(); // Instant, no network call
```

### 3. Background Sync

Queries refetch in background without blocking UI:

```typescript
// User sees cached data immediately
// New data fetches silently in background
const { data, isFetching } = useCasesQuery();

if (isFetching) {
  // Optional: show sync indicator
}
```

---

## Troubleshooting

### Form Not Validating

```typescript
// Make sure to add rules to FormField
<FormField
  control={control}
  name="email"
  rules={{
    required: 'Email is required',
    pattern: { value: /^\S+@\S+$/, message: 'Invalid email' }
  }}
/>
```

### Queries Not Updating

```typescript
// Make sure QueryProvider is at root level in app/_layout.tsx
<QueryProvider>
  <Stack />
</QueryProvider>
```

### Cache Not Invalidating

```typescript
// After mutation, invalidate manually if needed
const { mutate } = useCreateCaseMutation();

mutate(data, {
  onSuccess: () => {
    // Cases cache is auto-invalidated by mutation hook
    queryClient.invalidateQueries({ queryKey: ['cases'] });
  }
});
```

---

## Configuration Files Modified

- `app/_layout.tsx` - Added QueryProvider wrapper
- `package.json` - Added dependencies (react-hook-form, @tanstack/react-query, zod)
- `src/queryClient.ts` - New Query configuration
- `src/QueryProvider.tsx` - New Provider component
- `src/FormComponents.tsx` - New form field components

---

## Next Steps

1. ✅ Install dependencies
2. ✅ Create form components
3. ✅ Create API hooks
4. 📝 Migrate existing forms (one by one)
5. 📝 Replace manual API calls with TanStack Query
6. 📝 Test offline behavior
7. 📝 Monitor performance improvements

---

## Resources

- [React Hook Form Docs](https://react-hook-form.com/)
- [TanStack Query Docs](https://tanstack.com/query/latest)
- [Zod Docs](https://zod.dev/)
- [Schema Examples](./src/schemas/caseSchema.ts)
- [Component Examples](./src/FormComponents.tsx)
- [Hook Examples](./src/hooks/)
