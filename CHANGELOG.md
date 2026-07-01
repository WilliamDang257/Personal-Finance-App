# Changelog

All notable changes to the Personal Finance App are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Security
- **Fixed:** Firestore `canEditSpace()` now uses `memberRoles` map — viewers can no longer write data
- **Fixed:** Removed `.env` from Git history, created `.env.example` template
- **Added:** PIN rate limiting with exponential backoff (3 attempts → 30s → 5min → 30min lockout)
- **Added:** Server-side invite expiry validation in Firestore rules
- **Added:** Invite reads restricted to authenticated users only
- **Added:** `refreshPINCache()` method replaces `'__REFRESH__'` magic string

### Architecture & Code Quality
- **Added:** `AppError` class hierarchy (`StorageError`, `EncryptionError`, `NetworkError`, `AuthError`, `ValidationError`)
- **Added:** Toast notification system (`useToast` hook + `ToastContainer` component)
- **Fixed:** Removed duplicate `getReminders/saveReminder/deleteReminder` declarations in `StorageAdapter.ts`
- **Added:** `buildMemberRoles()` helper in `SpaceService` for Firestore security rule enforcement

### Testing
- **Added:** `EncryptionService.test.ts` — 25 unit tests covering key generation, encrypt/decrypt, PIN protection, rate limiting, and edge cases

### Documentation
- **Added:** `ARCHITECTURE.md` with tech stack, system diagram, 5 ADRs, security model, and directory layout
- **Added:** `CHANGELOG.md` (this file)

### i18n
- **Added:** 8 new translation keys (`dashboard.cashFlowTrends`, `dashboard.spendingByCategory`, `dashboard.addTransaction`, `dashboard.add`, `dashboard.moreInsights`, `dashboard.exportReport`, `settings.aiAssistant`, `settings.aiAssistantSettings`) across all 3 locales (en, vi, ko)
- **Fixed:** 5 hard-coded English strings in `DashboardPage.tsx`

### DevOps
- **Added:** GitHub Actions CI pipeline (`ci.yml`) with lint, typecheck, test, and build stages
- **Updated:** `.gitignore` with build artifact patterns
