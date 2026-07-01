# Contributing to Personal Finance App

Thank you for your interest in contributing! This guide will help you get set up in under 5 minutes.

## Quick Start

```bash
# 1. Clone the repo
git clone https://github.com/WilliamDang257/Personal-Finance-App.git
cd Personal-Finance-App

# 2. Install dependencies
npm install

# 3. Set up environment variables
cp .env.example .env
# Fill in your Firebase credentials in .env

# 4. Start dev server
npm run dev
```

## Architecture Overview

See [ARCHITECTURE.md](./ARCHITECTURE.md) for detailed system diagrams and design decisions.

```
src/
├── components/     # Shared UI (Layout, Sidebar, EmptyState, Toast)
├── features/       # Feature modules (dashboard, transactions, budgets, etc.)
├── hooks/          # Custom React hooks (useStore, useToast, useTranslation)
├── services/       # Business logic layer
│   ├── security/   # E2E encryption (AES-GCM via Web Crypto)
│   ├── storage/    # Storage adapter pattern (Local / IndexedDB / Firebase)
│   ├── space/      # Multi-tenant space management
│   └── ai/         # Gemini AI integration
├── store/          # Zustand state management (slice pattern)
├── locales/        # i18n translations (en, vi, ko)
├── types/          # TypeScript type definitions
└── utils/          # Shared utilities (errors, intlFormat, etc.)
```

## Development Workflow

### Running Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npx vitest

# Run with coverage
npx vitest run --coverage

# Run a specific test file
npx vitest run src/utils/__tests__/errors.test.ts
```

### Type Checking

```bash
npx tsc --noEmit
```

The project uses strict TypeScript with `noUncheckedIndexedAccess` enabled. Always null-check array/object index access.

### Building

```bash
npm run build
```

### Deploying

```bash
# Deploy to Firebase Hosting
npx firebase deploy --only hosting
```

## Code Conventions

### Error Handling

Use the typed error hierarchy from `src/utils/errors.ts`:

```typescript
import { StorageError, NetworkError } from '../utils/errors';

// Throw typed errors
throw new StorageError('Failed to save transaction', { cause: originalError });

// Use getUserMessage() for user-facing text
import { getUserMessage } from '../utils/errors';
showToast('error', getUserMessage(error));
```

### State Management

State is managed via Zustand slices. Access through the `useStore` hook:

```typescript
const { transactions, addTransaction } = useStore();
```

### Internationalization

All user-facing strings must use the `t()` function:

```tsx
import { useTranslation } from '../hooks/useTranslation';

function MyComponent() {
    const { t } = useTranslation();
    return <h1>{t('dashboard.title')}</h1>;
}
```

Add new keys to all three locale files: `en.json`, `vi.json`, `ko.json`.

### Formatting

Use `src/utils/intlFormat.ts` for locale-aware formatting:

```typescript
import { formatCurrency, formatDate, formatRelativeTime } from '../utils/intlFormat';

formatCurrency(1500000, 'VND', 'vi'); // "1.500.000 ₫"
formatDate(new Date(), 'en');          // "Feb 25, 2026"
```

## Common Issues

| Issue | Solution |
|---|---|
| `indexedDB is not defined` in tests | This is a jsdom limitation. Mock the adapter in your test. |
| Firebase auth errors | Ensure `.env` has valid Firebase credentials |
| Encryption keys missing | Log out and log back in to regenerate keys |
| Build fails with unused vars | Remove or prefix with `_` |

## Pull Request Checklist

- [ ] TypeScript compiles without errors (`npx tsc --noEmit`)
- [ ] All existing tests pass (`npm test`)
- [ ] New code has tests where applicable
- [ ] User-facing strings use `t()`
- [ ] No new `eslint-disable` comments without justification
- [ ] `CHANGELOG.md` updated (if user-facing change)
