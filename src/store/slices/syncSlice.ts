import type { StateCreator } from 'zustand';
import type { AppSettings, Transaction, Asset, Budget, Reminder, MonthlySummary, ChatMessage, InvestmentLog } from '../../types';
import type { StorageAdapter } from '../../services/storage/StorageAdapter';
import { StorageFactory } from '../../services/storage';
import { showToast } from '../../hooks/useToast';

// Shared store shape for cross-slice access
interface StoreWithData {
    transactions: Transaction[];
    assets: Asset[];
    budgets: Budget[];
    reminders: Reminder[];
    settings: AppSettings;
    monthlySummaries: MonthlySummary[];
    chatMessages: ChatMessage[];
    investmentLogs: InvestmentLog[];
    getSpaceStorageMode: (spaceId: string) => NonNullable<AppSettings['storageMode']>;
}

export interface SyncSlice {
    syncStatus: 'idle' | 'syncing' | 'error';
    lastSyncError: string | null;
    initializeSync: () => void;
    refreshData: () => Promise<void>;
    syncData: () => Promise<void>;
    migrateToCloud: () => Promise<void>;
}

export const createSyncSlice: StateCreator<
    StoreWithData & SyncSlice,
    [['zustand/persist', unknown]],
    [],
    SyncSlice
> = (set, get) => {
    // track the unsubscribe function for the listener
    let syncUnsubscribe: (() => void) | null = null;

    return {
        syncStatus: 'idle',
        lastSyncError: null,

        initializeSync: () => {
            const { settings } = get();
            const cloudSpaces = settings.spaces.filter(s => s.storageMode === 'cloud');
            if (cloudSpaces.length === 0 && settings.storageMode === 'local') return;

            StorageFactory.getAdapter('firebase').then((adapter: StorageAdapter) => {
                const activeSpaceId = settings.activeSpace;
                const activeSpace = settings.spaces.find(s => s.id === activeSpaceId);

                if (!activeSpaceId || activeSpaceId === 'all' || !activeSpace ||
                    (activeSpace.storageMode !== 'cloud')) {
                    return;
                }

                if (activeSpaceId) {
                    try {
                        adapter.switchSpace?.(activeSpaceId);
                    } catch (e) {
                        console.warn("Failed to switch adapter space:", e);
                        return;
                    }
                }

                // Clean up previous listener
                if (syncUnsubscribe) {
                    syncUnsubscribe();
                    syncUnsubscribe = null;
                }

                syncUnsubscribe = adapter.onDataChanged(() => {
                    get().refreshData();
                });
            });
        },

        refreshData: async () => {
            const { settings } = get();

            const mode = get().getSpaceStorageMode(settings.activeSpace);
            const adapter = await StorageFactory.getAdapter(mode);

            // Ensure adapter is on the correct space
            if (adapter.switchSpace) {
                if (settings.activeSpace) {
                    adapter.switchSpace(settings.activeSpace);
                } else {
                    console.warn("refreshData skipped: No active space selected");
                    return;
                }
            }

            try {
                const [remoteTransactions, remoteAssets, remoteBudgets, remoteReminders, remoteSettings] = await Promise.all([
                    adapter.getTransactions(),
                    adapter.getAssets(),
                    adapter.getBudgets(),
                    adapter.getReminders(),
                    adapter.getSettings()
                ]);

                const currentSettings = get().settings;
                const activeSpaceId = settings.activeSpace;

                set((state) => {
                    const otherTransactions = state.transactions.filter(t => t.spaceId !== activeSpaceId);
                    const otherAssets = state.assets.filter(a => a.spaceId !== activeSpaceId);
                    const otherBudgets = state.budgets.filter(b => b.spaceId !== activeSpaceId);
                    const otherReminders = state.reminders.filter(r => r.spaceId !== activeSpaceId);

                    return {
                        transactions: [...otherTransactions, ...remoteTransactions],
                        assets: [...otherAssets, ...remoteAssets],
                        budgets: [...otherBudgets, ...remoteBudgets],
                        reminders: [...otherReminders, ...remoteReminders],
                        settings: remoteSettings ? {
                            ...currentSettings,
                            ...remoteSettings,
                            security: {
                                ...currentSettings.security, // Keep local PIN
                                ...(remoteSettings.security || {}) // Merge any enabled/keyId flags from remote
                            }
                        } : currentSettings
                    };
                });

            } catch (err) {
                console.error('Failed to refresh data:', err);
            }
        },

        syncData: async () => {
            set({ syncStatus: 'syncing', lastSyncError: null });
            try {
                const { settings } = get();
                const activeSpaceId = settings.activeSpace;
                const mode = get().getSpaceStorageMode(activeSpaceId);

                if (mode === 'local') {
                    set({ syncStatus: 'idle' });
                    return;
                }

                const adapter = await StorageFactory.getAdapter(mode);
                await adapter.syncNow();
                set({ syncStatus: 'idle' });
            } catch (error: unknown) {
                const err = error as Error;
                console.error('Sync failed:', err);
                set({ syncStatus: 'error', lastSyncError: err.message || 'Sync failed' });
            }
        },

        migrateToCloud: async () => {
            set({ syncStatus: 'syncing', lastSyncError: null });
            try {
                const { settings } = get();
                const activeSpaceId = settings.activeSpace;
                const adapter = await StorageFactory.getAdapter('cloud');

                if (adapter.switchSpace && activeSpaceId && activeSpaceId !== 'all') {
                    adapter.switchSpace(activeSpaceId);
                }

                const transactions = get().transactions.filter(t => t.spaceId === activeSpaceId);
                const assets = get().assets.filter(a => a.spaceId === activeSpaceId);
                const budgets = get().budgets.filter(b => b.spaceId === activeSpaceId);
                const reminders = get().reminders.filter(r => r.spaceId === activeSpaceId);

                for (const t of transactions) await adapter.saveTransaction(t);
                for (const a of assets) await adapter.saveAsset(a);
                for (const b of budgets) await adapter.saveBudget(b);
                for (const r of reminders) await adapter.saveReminder(r);

                await adapter.saveSettings(settings);

                set({ syncStatus: 'idle' });
                showToast('success', 'Data for current space successfully migrated to cloud!');
            } catch (error: unknown) {
                const err = error as Error;
                console.error('Migration failed:', err);
                set({ syncStatus: 'error', lastSyncError: err.message || 'Migration failed' });
                throw err;
            }
        },
    };
};
