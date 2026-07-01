// ===== Space & Family Mode Types =====

export type SpaceRole = 'owner' | 'editor' | 'viewer';

export interface SpaceMember {
    userId: string;
    email: string;
    displayName: string;
    photoURL?: string;
    role: SpaceRole;
    joinedAt: string; // ISO date
}

export interface Space {
    id: string;
    name: string;
    ownerId: string;
    createdAt: string; // ISO date
    members: SpaceMember[];
    memberIds?: string[]; // For easier Firestore security rules
    isEncrypted?: boolean;
    salt?: string;
}

// Lightweight reference to a space (used in AppSettings)
export interface SpaceReference {
    id: string;
    name: string;
    role?: SpaceRole;
    // Per-space settings
    storageMode?: 'local' | 'cloud';
    currency?: string;
    categories?: {
        income: string[];
        expense: string[];
        investment: string[];
    };
    budgetRules?: {
        enforceUniqueCategory: boolean;
    };
    assetAutomation?: {
        enabled: boolean;
        targetWalletId?: string;
    };
    dateFormat?: 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD';
    numberFormat?: 'comma-dot' | 'dot-comma';
}

export interface SpaceInvite {
    code: string;
    spaceId: string;
    spaceName: string;
    createdBy: string;
    createdByName: string;
    createdAt: string; // ISO date
    expiresAt: string; // ISO date (createdAt + 3 days)
    used: boolean;
}

export type ActivityAction =
    | 'create'
    | 'update'
    | 'delete'
    | 'invite'
    | 'join'
    | 'leave'
    | 'transfer_ownership'
    | 'remove_member';

export type ActivityTargetType =
    | 'transaction'
    | 'asset'
    | 'budget'
    | 'reminder'
    | 'member'
    | 'space'
    | 'settings'
    | 'gathering';

export interface ActivityLogEntry {
    id: string;
    userId: string;
    userDisplayName: string;
    action: ActivityAction;
    targetType: ActivityTargetType;
    targetId?: string;
    targetName?: string;
    timestamp: string; // ISO date
}

export interface UserProfile {
    uid: string;
    email: string;
    displayName: string;
    photoURL?: string;
    defaultSpaceId: string;
    createdAt: string; // ISO date
    encryptedSpaceKeys?: Record<string, string>; // Map of spaceId -> encryptedKey (wrapped by Master Key)
    pinVault?: {
        salt: string;       // Base64-encoded PBKDF2 salt
        verifier: string;   // Encrypted known string to verify PIN correctness
        encryptedKeys: string; // The keys blob (JWKs) encrypted with the PIN
    };
}

export type TransactionType = 'income' | 'expense';

export type Category = {
    id: string;
    name: string;
    type: TransactionType;
};

export interface Transaction {
    id: string;
    date: string;
    amount: number;
    category: string;
    description: string;
    type: TransactionType;
    spaceId: string;
    note?: string;
    tags?: string[];
    splits?: TransactionSplit[];
    targetWalletId?: string; // Auto-update this wallet's balance on add/remove
    sourceWalletId?: string; // For withdrawals (e.g. Lending: paid from Cash)
    destinationWalletId?: string; // For deposits (e.g. Debt: deposited to Cash)
}

export interface TransactionSplit {
    id: string;
    amount: number;
    category: string;
    note?: string;
}

export interface MonthlySummary {
    id: string;
    month: number; // 0-11
    year: number;
    rating: number; // 1-5
    comment: string;
    spaceId: string;
}

export type AssetType = 'cash' | 'saving' | 'stock' | 'bond' | 'crypto' | 'gold' | 'real_estate' | 'receivable' | 'payable' | 'other' | string;

export interface AssetPurchase {
    id: string;
    date: string; // ISO format (YYYY-MM-DD)
    quantity: number;
    pricePerUnit: number;
    type?: 'buy' | 'sell';
    note?: string;
}

export interface Asset {
    id: string;
    name: string;
    type: AssetType;
    value: number;
    quantity?: number; // For stocks/crypto/gold
    pricePerUnit?: number; // Value of each unit
    spaceId: string;
    bucket: 'cash' | 'investment' | 'receivable' | 'payable' | 'other';
    lastUpdated: string;
    cafefUrl?: string; // CafeF.vn URL for Vietnamese stock price auto-update
    goldCity?: 'Hà Nội' | 'Đà Nẵng' | 'TP.HCM'; // City for gold price (deprecated, use goldType)
    goldType?: string; // Specific gold type code from vang.today (e.g. DOHNL)
    dnseSymbol?: string; // Stock ticker on DNSE (e.g. "VNM", "HPG") for price sync
    description?: string;
    sourceWalletId?: string; // For receivables: which wallet was deducted when lending
    excludeFromTotal?: boolean;
    purchases?: AssetPurchase[];
}

export interface BudgetItem {
    id: string;
    name: string;
    amount: number;
}

export interface Budget {
    id: string;
    category: string;
    amount: number;
    period: 'month' | 'year';
    year: number;
    spaceId: string;
    subItems?: BudgetItem[];
}

export interface InvestmentLog {
    id: string;
    date: string;
    amount: number;
    note: string;
    spaceId: string;
}

// Prediction / Forecasting
export interface FinancialForecast {
    year: number;
    expectedIncome: number;
    expectedExpense: number;
    projectedSavings: number;
    projectedNetWorth: number;
}

export interface ChatMessage {
    id: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    timestamp: string;
    spaceId: string;
    tokens?: {
        prompt: number;
        response: number;
        total: number;
    };
}

export interface ChatSettings {
    enabled: boolean;
    provider: 'gemini';
    apiKey?: string;
    enableProactive: boolean;
    exportLegacyData?: boolean;
}

export interface AppSettings {
    appName?: string;
    currency: string;
    language: 'en' | 'vi' | 'ko';
    theme: 'light' | 'dark' | 'system' | 'pink' | 'red' | 'spring' | 'summer' | 'sea' | 'space' | 'fall';
    storageMode?: 'local' | 'cloud';
    activeSpace: string;
    spaces: SpaceReference[];
    budgetRules: {
        enforceUniqueCategory: boolean;
    };
    categories: {
        income: string[];
        expense: string[];
        investment: string[];
    };
    chat: ChatSettings;
    security: {
        enabled: boolean;
        keyId?: string; // Reference to the Drive key file ID
        pin?: {
            salt: string;       // Base64-encoded PBKDF2 salt
            verifier: string;   // Encrypted known string to verify PIN correctness
            encryptedKeys?: string; // Optional: The keys blob (for cloud sync)
        };
    };
    assetAutomation?: {
        enabled: boolean;
        targetWalletId?: string;
    };

    notifications?: {
        enabled: boolean;
    };
    geminiApiKeys?: string[];
    encryptedApiKeys?: string;
    dnse?: {
        apiKey?: string;
        apiSecret?: string;
    };
}

export interface Reminder {
    id: string;
    title: string;
    description: string;
    amount?: number;
    date: string; // ISO Date string for the next occurrence
    time: string; // HH:mm format
    isRecurring: boolean;
    frequency?: 'daily' | 'weekly' | 'monthly' | 'yearly';
    category?: string;
    type: 'payment' | 'note';
    spaceId: string;
    isCompleted: boolean;
}

// ===== Gatherings Types =====

export type GatheringSplitMode = 'equal' | 'custom_amount' | 'custom_percentage';

export interface GatheringMember {
    name: string;
}

export interface GatheringTransaction {
    id: string;
    title: string;
    amount: number;
    currency: string;
    paidBy: string; // Member name
    sharedBy: string[]; // Member names
    splitMode: GatheringSplitMode;
    customShares?: Record<string, number>; // memberName -> amount or percentage
    date: string;
    note?: string;
}

export interface Gathering {
    id: string;
    name: string;
    description?: string;
    date: string;
    currency: string;
    members: GatheringMember[];
    transactions: GatheringTransaction[];
    status: 'open' | 'settled' | 'archived';
    spaceId: string;
    settlementSnapshot?: GatheringSettlement[];
}

export interface GatheringSettlement {
    from: string;
    to: string;
    amount: number;
}
