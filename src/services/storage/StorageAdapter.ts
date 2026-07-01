/**
 * Storage Adapter Interface
 * 
 * Defines a unified interface for different storage backends:
 * - Local: Browser localStorage
 * - Firebase: Real-time cloud sync
 * - Cloud: Firebase-only storage
 * - Hybrid: Local + Firebase for best performance
 */

import type { Transaction, Asset, Budget, AppSettings, Reminder, InvestmentLog, Gathering } from '../../types';

/**
 * Storage modes available
 */
export type StorageMode = 'local' | 'firebase' | 'cloud';

/**
 * Wrapper for syncable documents with metadata
 */
export interface SyncableDocument<T> {
    id: string;
    data: T;
    updatedAt: number;  // Unix timestamp
    deviceId: string;   // Device that made the change
}

/**
 * Base interface that all storage adapters must implement
 */
export interface StorageAdapter {
    // ===== Lifecycle =====

    /**
     * Initialize the adapter (connect to database, authenticate, etc.)
     */
    initialize(): Promise<void>;

    /**
     * Check if adapter is ready to use
     */
    isReady(): boolean;

    /**
     * Disconnect from storage and clean up resources
     */
    disconnect(): Promise<void>;

    /**
     * Switch the active space (for multi-space storage like Firebase)
     */
    switchSpace?(spaceId: string): void;

    // ===== Transactions =====

    /**
     * Get all transactions
     */
    getTransactions(options?: { limit?: number; offset?: number }): Promise<Transaction[]>;

    /**
     * Get a single transaction by ID
     */
    getTransaction(id: string): Promise<Transaction | null>;

    /**
     * Save a new transaction
     */
    saveTransaction(transaction: Transaction): Promise<void>;

    /**
     * Update an existing transaction
     */
    updateTransaction(transaction: Transaction): Promise<void>;

    /**
     * Delete a transaction
     */
    deleteTransaction(id: string): Promise<void>;

    // ===== Assets =====

    /**
     * Get all assets
     */
    getAssets(): Promise<Asset[]>;

    /**
     * Get a single asset by ID
     */
    getAsset(id: string): Promise<Asset | null>;

    /**
     * Save or update an asset.
     * @param asset The asset to save or update.
     */
    saveAsset(asset: Asset): Promise<void>;

    /**
     * Delete an asset by ID.
     * @param id Asset ID
     */
    deleteAsset(id: string): Promise<void>;

    /**
     * Update an existing asset.
     * @param asset The asset to update.
     */
    updateAsset(asset: Asset): Promise<void>;

    // Budgets
    /**
     * Retrieve all budgets.
     * @returns Array of Budget objects.
     */
    getBudgets(): Promise<Budget[]>;

    /**
     * Get a single budget by ID.
     * @param id The ID of the budget to retrieve.
     * @returns The Budget object or null if not found.
     */
    getBudget(id: string): Promise<Budget | null>;

    /**
     * Save or update a budget.
     * @param budget The budget to save or update.
     */
    saveBudget(budget: Budget): Promise<void>;

    /**
     * Delete a budget by ID.
     * @param id Budget ID
     */
    deleteBudget(id: string): Promise<void>;

    /**
     * Update an existing budget.
     * @param budget The budget to update.
     */
    updateBudget(budget: Budget): Promise<void>;

    // Reminders
    /**
     * Retrieve all reminders.
     * @returns Array of Reminder objects.
     */
    getReminders(): Promise<Reminder[]>;

    /**
     * Save or update a reminder.
     * @param reminder The reminder to save or update.
     */
    saveReminder(reminder: Reminder): Promise<void>;

    /**
     * Delete a reminder by ID.
     * @param id Reminder ID
     */
    deleteReminder(id: string): Promise<void>;

    // Settings
    /**
     * Retrieve application settings.
     * @returns The AppSettings object or null if not found.
     */
    getSettings(): Promise<AppSettings | null>;

    /**
     * Save application settings.
     * Note: Settings are typically singleton per space.
     * @param settings The AppSettings object to save.
     */
    saveSettings(settings: AppSettings): Promise<void>;


    /**
     * Get the last synchronization time
     * Returns null for adapters that don't sync (e.g., local-only)
     */
    getLastSyncTime(): Promise<Date | null>;

    /**
     * Manually trigger synchronization
     * No-op for adapters that don't sync
     */
    syncNow(): Promise<void>;

    /**
     * Subscribe to data changes (real-time updates)
     * Returns an unsubscribe function
     * 
     * @param callback Function to call when data changes
     * @returns Function to unsubscribe from changes
     */
    onDataChanged(callback: () => void): () => void;

    // ===== Investment Logs (Optional) =====
    getInvestmentLogs?(): Promise<InvestmentLog[]>;
    saveInvestmentLog?(log: InvestmentLog): Promise<void>;

    // ===== Gatherings =====
    getGatherings?(): Promise<Gathering[]>;
    saveGathering?(gathering: Gathering): Promise<void>;
    updateGathering?(gathering: Gathering): Promise<void>;
    deleteGathering?(id: string): Promise<void>;
}

/**
 * App data structure (for bulk operations)
 */
export interface AppData {
    transactions: Transaction[];
    assets: Asset[];
    budgets: Budget[];
    reminders: Reminder[];
    investmentLogs?: InvestmentLog[];
    gatherings?: Gathering[];
    settings: AppSettings | null;
}
