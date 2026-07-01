# Architecture Overview

## Tech Stack

| Layer | Technology |
|---|---|
| UI Framework | React 19 + TypeScript |
| State Management | Zustand (slice pattern) |
| Routing | React Router v7 |
| Storage | Firebase Firestore + localStorage adapter |
| Encryption | Web Crypto API (AES-GCM 256-bit) |
| AI | Google Gemini API |
| Build | Vite 6 |
| Testing | Vitest + React Testing Library + Playwright |
| Mobile | Capacitor (iOS + Android) |
| Hosting | Firebase Hosting |

## Application Architecture

```
┌─────────────────────────────────────────────┐
│                    UI Layer                   │
│  React Components / Pages / Layout           │
├─────────────────────────────────────────────┤
│                 State Layer                   │
│  Zustand Store (6 slices)                    │
│  ┌──────────┬──────────┬─────────────┐      │
│  │ settings │ transact │   assets    │      │
│  │  Slice   │   Slice  │   Slice     │      │
│  ├──────────┼──────────┼─────────────┤      │
│  │  budget  │    ui    │  reminder   │      │
│  │  Slice   │  Slice   │   Slice     │      │
│  └──────────┴──────────┴─────────────┘      │
├─────────────────────────────────────────────┤
│               Service Layer                   │
│  StorageAdapter │ EncryptionService           │
│  SpaceService   │ GoogleDriveKeyService       │
│  ActivityLog    │ ChatService (Gemini)        │
├─────────────────────────────────────────────┤
│              Storage Layer                    │
│  FirebaseAdapter  │  LocalStorageAdapter      │
│  (E2EE encrypted) │  (plaintext, offline)     │
└─────────────────────────────────────────────┘
```

## Key Design Decisions (ADRs)

### ADR-001: Storage Adapter Pattern
**Decision:** Abstract all persistence behind `StorageAdapter` interface.
**Context:** App supports local-only mode, Firebase cloud sync, and hybrid modes.
**Consequence:** New storage backends can be added without touching business logic.

### ADR-002: End-to-End Encryption (E2EE)
**Decision:** AES-GCM 256-bit encryption via Web Crypto API with 3-layer key recovery (session → PIN → Google Drive).
**Context:** Financial data must remain private, even from Firebase.
**Consequence:** All data is encrypted before leaving the device. Firebase stores only ciphertext.

### ADR-003: Zustand Slice Pattern
**Decision:** Split state into 6 independent slices, composed by a root store creator.
**Context:** Single monolithic store was growing unmanageable (~2000 LOC).
**Consequence:** Each slice is testable independently. Cross-slice communication uses `get()`.

### ADR-004: Space-Based Multi-Tenancy
**Decision:** Each user can have multiple "Spaces" (personal, business, family) with isolated data.
**Context:** Users need to separate financial contexts without multiple accounts.
**Consequence:** All data is space-scoped. Space keys are independent — compromising one doesn't affect others.

### ADR-005: Capacitor for Mobile
**Decision:** Use Capacitor to wrap the web app for iOS/Android.
**Context:** Team expertise is web-focused; native development would be costly.
**Consequence:** Single codebase for all platforms, but native features limited to Capacitor plugins.

## Security Model

```
User → PIN → PBKDF2 → Wrapping Key → Decrypts Space Keys
User → Google Drive → Master Key → Decrypts Space Keys
User → Session Storage → CryptoKey objects (cleared on lock)
```

- **Rate Limiting:** 3 PIN attempts → 30s lockout → 5min → 30min (exponential backoff)
- **Firestore Rules:** Role-based access via `memberRoles` map — viewers cannot write
- **Invite Links:** Server-side expiry validation, authenticated reads only

## Directory Structure

```
src/
├── components/      # Shared UI components (Layout, ErrorBoundary, etc.)
├── features/        # Feature-based modules (dashboard, transactions, etc.)
├── hooks/           # Custom React hooks (useStore, useTranslation, useToast)
├── locales/         # i18n translation files (en, vi, ko)
├── services/        # Business logic services
│   ├── firebase/    # Firebase config and adapters
│   ├── security/    # EncryptionService, key management
│   ├── space/       # SpaceService, ActivityLogService
│   └── storage/     # StorageAdapter interface, implementations
├── store/           # Zustand store + slices
├── types.ts         # Shared TypeScript types
└── utils/           # Utilities (errors, formatting)
```
