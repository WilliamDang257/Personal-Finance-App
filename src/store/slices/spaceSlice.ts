import type { StateCreator } from 'zustand';
import type { AppSettings, SpaceReference, Asset, Budget, Transaction, Reminder, SpaceRole, MonthlySummary, ChatMessage, InvestmentLog, Gathering } from '../../types';
import type { StorageAdapter } from '../../services/storage/StorageAdapter';
import { StorageFactory } from '../../services/storage';
import { SpaceService } from '../../services/space/SpaceService';
import { auth } from '../../services/firebase/firebaseConfig';
import { generateDemoData } from '../../data/demoData';
import { EncryptionService } from '../../services/security/EncryptionService';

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
    gatherings: Gathering[];
    getSpaceStorageMode: (spaceId: string) => NonNullable<AppSettings['storageMode']>;
    initializeSync: () => void;
}

export interface SpaceSlice {
    switchSpace: (spaceId: string) => Promise<void>;
    addSpace: (name: string) => Promise<void>;
    updateSpace: (id: string, name: string) => Promise<void>;
    removeSpace: (id: string) => Promise<void>;
    leaveSpace: (id: string) => Promise<void>;
    refreshSpaces: () => Promise<void>;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    importSpaceData: (spaceId: string, data?: any) => void;
    resetSpaceData: (spaceId: string) => Promise<void>;
}

export const createSpaceSlice: StateCreator<
    StoreWithData & SpaceSlice & { syncStatus: string; lastSyncError: string | null },
    [['zustand/persist', unknown]],
    [],
    SpaceSlice
> = (set, get) => ({
    switchSpace: async (spaceId) => {
        const { settings, initializeSync } = get();
        const space = settings.spaces.find(s => s.id === spaceId);

        // SECURITY: Check if we have keys for this space. If not, try to restore them.
        const encryption = EncryptionService.getInstance();
        if ((space as any)?.storageMode !== 'local' && !encryption.isSpaceUnlocked(spaceId)) {
            console.log(`[SwitchSpace] Keys missing for ${spaceId}. Attempting to restore...`);
            await SpaceService.getInstance().restoreSpaceKeysFromProfile();

            if (!encryption.isSpaceUnlocked(spaceId)) {
                console.error(`[SwitchSpace] Failed to restore keys for ${spaceId}. Aborting switch.`);
                throw new Error(`Cannot enter space "${space?.name}". Encryption keys are missing. Please re-login.`);
            }
        }

        // Update active space in settings and set loading state
        set((state) => ({
            settings: { ...state.settings, activeSpace: spaceId },
            syncStatus: 'syncing',
            lastSyncError: null
        }));

        // If switching to a cloud/hybrid space, fetch data from Firestore
        const mode = space?.storageMode || settings.storageMode || 'local';
        if (mode === 'cloud') {
            try {
                // Immediate Clear: Remove data for this space from local state to prevent "ghosting"
                set((state) => ({
                    transactions: state.transactions.filter(t => t.spaceId !== spaceId),
                    assets: state.assets.filter(a => a.spaceId !== spaceId),
                    budgets: state.budgets.filter(b => b.spaceId !== spaceId),
                    reminders: state.reminders.filter(r => r.spaceId !== spaceId),
                    gatherings: state.gatherings.filter(g => g.spaceId !== spaceId)
                }));

                const adapter = await StorageFactory.getAdapter(mode);

                // Switch adapter to the new space
                adapter.switchSpace?.(spaceId);

                // Fetch all data for this space
                const [remoteTransactions, remoteAssets, remoteBudgets, remoteReminders, remoteGatherings] = await Promise.all([
                    adapter.getTransactions(),
                    adapter.getAssets(),
                    adapter.getBudgets(),
                    adapter.getReminders(),
                    adapter.getGatherings ? adapter.getGatherings() : Promise.resolve([])
                ]);

                // Check for race condition: if activeSpace changed while fetching, abort
                if (get().settings.activeSpace !== spaceId) {
                    console.debug('[switchSpace] Aborted: activeSpace changed during fetch');
                    return;
                }

                // Merge with existing local data (keep local spaces' data)
                const currentState = get();
                const localTransactions = currentState.transactions.filter(t => t.spaceId !== spaceId);
                const localAssets = currentState.assets.filter(a => a.spaceId !== spaceId);
                const localBudgets = currentState.budgets.filter(b => b.spaceId !== spaceId);
                const localReminders = currentState.reminders.filter(r => r.spaceId !== spaceId);

                const localGatherings = currentState.gatherings.filter(g => g.spaceId !== spaceId);

                set({
                    transactions: [...localTransactions, ...remoteTransactions],
                    assets: [...localAssets, ...remoteAssets],
                    budgets: [...localBudgets, ...remoteBudgets],
                    reminders: [...localReminders, ...remoteReminders],
                    gatherings: [...localGatherings, ...remoteGatherings],
                    syncStatus: 'idle'
                });

                // Reinitialize sync listeners for the new space
                initializeSync();
            } catch (error) {
                console.error('[switchSpace] Failed to fetch cloud data:', error);
                set({
                    syncStatus: 'error',
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    lastSyncError: (error as any).message || 'Failed to load space data'
                });
            }
        } else {
            set({ syncStatus: 'idle' });
        }
    },

    addSpace: async (name) => {
        const currentUser = auth.currentUser;
        let newSpace: SpaceReference;

        if (currentUser) {
            try {
                // Create cloud space
                const service = SpaceService.getInstance();
                const cloudSpace = await service.createSpace(name);

                newSpace = {
                    id: cloudSpace.id,
                    name: cloudSpace.name,
                    assetAutomation: { enabled: true },
                    storageMode: 'cloud',
                    role: 'owner'
                };
            } catch (error) {
                console.error("Failed to create cloud space:", error);
                throw error;
            }
        } else {
            // Local only
            newSpace = {
                id: crypto.randomUUID(),
                name,
                assetAutomation: { enabled: true },
                storageMode: 'local'
            };
        }

        set((state) => ({
            settings: {
                ...state.settings,
                spaces: [...state.settings.spaces, newSpace],
                activeSpace: newSpace.id
            }
        }));

        // Trigger save settings
        const state = get();
        StorageFactory.getAdapter(state.settings.storageMode || 'local').then((adapter: StorageAdapter) => {
            if (adapter.switchSpace && state.settings.activeSpace && state.settings.activeSpace !== 'all') {
                try {
                    adapter.switchSpace(state.settings.activeSpace);
                } catch (e) {
                    console.warn("Failed to switch space for addSpace settings update:", e);
                }
            }
            adapter.saveSettings(state.settings);
        });
    },

    updateSpace: async (id, name) => {
        const space = get().settings.spaces.find(s => s.id === id);
        // Sync to Firebase for cloud spaces
        if (space?.storageMode === 'cloud') {
            await SpaceService.getInstance().updateSpaceName(id, name);
        }
        set((state) => ({
            settings: {
                ...state.settings,
                spaces: state.settings.spaces.map(s => s.id === id ? { ...s, name } : s)
            }
        }));
    },

    removeSpace: async (id) => {
        const currentState = get();
        if (currentState.settings.spaces.length <= 1) return;

        // Sync to Firebase for cloud spaces
        const space = currentState.settings.spaces.find(s => s.id === id);
        if (space?.storageMode === 'cloud') {
            await SpaceService.getInstance().deleteSpace(id, `delete ${space.name}`);
        }

        set((state) => {
            if (state.settings.spaces.length <= 1) return state;

            const newSpaces = state.settings.spaces.filter(s => s.id !== id);
            return {
                settings: {
                    ...state.settings,
                    spaces: newSpaces
                },
                transactions: state.transactions.filter(t => t.spaceId !== id),
                assets: state.assets.filter(a => a.spaceId !== id),
                budgets: state.budgets.filter(b => b.spaceId !== id),
                reminders: state.reminders.filter(r => r.spaceId !== id),
                gatherings: state.gatherings.filter(g => g.spaceId !== id),
                monthlySummaries: state.monthlySummaries.filter((s) => s.spaceId !== id),
                chatMessages: state.chatMessages.filter((m) => m.spaceId !== id)
            };
        });

        // If we deleted the active space, switch to the first available space
        const nextState = get();
        if (currentState.settings.activeSpace === id && nextState.settings.spaces.length > 0) {
            await get().switchSpace(nextState.settings.spaces[0].id);
        }
    },

    leaveSpace: async (id) => {
        try {
            const service = SpaceService.getInstance();
            await service.leaveSpace(id);

            const currentState = get();

            set((state) => {
                if (state.settings.spaces.length <= 1) return state;

                const newSpaces = state.settings.spaces.filter(s => s.id !== id);
                return {
                    settings: {
                        ...state.settings,
                        spaces: newSpaces
                    },
                    transactions: state.transactions.filter(t => t.spaceId !== id),
                    assets: state.assets.filter(a => a.spaceId !== id),
                    budgets: state.budgets.filter(b => b.spaceId !== id),
                    reminders: state.reminders.filter(r => r.spaceId !== id),
                    gatherings: state.gatherings.filter(g => g.spaceId !== id),
                    monthlySummaries: state.monthlySummaries.filter((s) => s.spaceId !== id),
                    chatMessages: state.chatMessages.filter((m) => m.spaceId !== id)
                };
            });

            // If we left the active space, switch to the first available space
            const nextState = get();
            if (currentState.settings.activeSpace === id && nextState.settings.spaces.length > 0) {
                await get().switchSpace(nextState.settings.spaces[0].id);
            }
        } catch (error) {
            console.error('Failed to leave space:', error);
            throw error;
        }
    },

    importSpaceData: (spaceId, data) => {
        set((state) => {
            const incomingData = data || generateDemoData(spaceId);

            // Deduplicate by ID to prevent duplicates when importing data multiple times
            const dedup = <T extends { id: string }>(existing: T[], incoming: T[]): T[] => {
                const map = new Map(existing.map(item => [item.id, item]));
                for (const item of incoming) {
                    map.set(item.id, item); // incoming overwrites existing duplicates
                }
                return Array.from(map.values());
            };

            const transactions = dedup(state.transactions, incomingData.transactions);
            const assets = dedup(state.assets, incomingData.assets);
            const budgets = dedup(state.budgets, incomingData.budgets);
            const reminders = dedup(state.reminders, incomingData.reminders);
            const investmentLogs = dedup(state.investmentLogs, incomingData.investmentLogs);
            const gatherings = dedup(state.gatherings, (incomingData.gatherings || []).map((g: Gathering) => ({ ...g, spaceId })));

            // Merge categories from demo data
            const currentCategories = state.settings.categories;
            const newCategories = incomingData.settings?.categories;

            const mergedCategories = {
                expense: Array.from(new Set([...currentCategories.expense, ...(newCategories?.expense || [])])),
                income: Array.from(new Set([...currentCategories.income, ...(newCategories?.income || [])])),
                investment: Array.from(new Set([...currentCategories.investment, ...(newCategories?.investment || [])]))
            };

            const newSettings = {
                ...state.settings,
                categories: mergedCategories,
                spaces: state.settings.spaces,
                activeSpace: state.settings.activeSpace,
                security: state.settings.security
            };

            // Also save settings upgrade
            StorageFactory.getAdapter(get().getSpaceStorageMode(spaceId)).then(async (adapter: StorageAdapter) => {
                if (adapter.switchSpace) adapter.switchSpace(spaceId);

                for (const t of incomingData.transactions) await adapter.saveTransaction(t);
                for (const a of incomingData.assets) await adapter.saveAsset(a);
                for (const b of incomingData.budgets) await adapter.saveBudget(b);
                for (const r of incomingData.reminders) await adapter.saveReminder(r);
                for (const l of incomingData.investmentLogs || []) await adapter.saveInvestmentLog?.(l);
                for (const g of incomingData.gatherings || []) await adapter.saveGathering?.(g);

                if (adapter.switchSpace && spaceId && spaceId !== 'all') {
                    adapter.switchSpace(spaceId);
                }
                await adapter.saveSettings(newSettings);
            });

            return {
                transactions,
                assets,
                budgets,
                reminders,
                investmentLogs,
                gatherings,
                settings: newSettings
            };
        });
    },

    resetSpaceData: async (spaceId) => {
        const state = get();
        const mode = state.getSpaceStorageMode(spaceId);
        const adapter = await StorageFactory.getAdapter(mode);
        if (adapter.switchSpace) adapter.switchSpace(spaceId);

        const toDelete = {
            transactions: state.transactions.filter(t => t.spaceId === spaceId),
            assets: state.assets.filter(a => a.spaceId === spaceId),
            budgets: state.budgets.filter(b => b.spaceId === spaceId),
            reminders: state.reminders.filter(r => r.spaceId === spaceId),
            investmentLogs: state.investmentLogs.filter(l => l.spaceId === spaceId),
            gatherings: state.gatherings.filter(g => g.spaceId === spaceId),
        };

        await Promise.all([
            ...toDelete.transactions.map(t => adapter.deleteTransaction(t.id)),
            ...toDelete.assets.map(a => adapter.deleteAsset(a.id)),
            ...toDelete.budgets.map(b => adapter.deleteBudget(b.id)),
            ...toDelete.reminders.map(r => adapter.deleteReminder(r.id)),
            ...toDelete.gatherings.map(g => adapter.deleteGathering?.(g.id)),
        ]);

        set((s) => ({
            transactions: s.transactions.filter(t => t.spaceId !== spaceId),
            assets: s.assets.filter(a => a.spaceId !== spaceId),
            budgets: s.budgets.filter(b => b.spaceId !== spaceId),
            reminders: s.reminders.filter(r => r.spaceId !== spaceId),
            investmentLogs: s.investmentLogs.filter(l => l.spaceId !== spaceId),
            gatherings: s.gatherings.filter(g => g.spaceId !== spaceId),
            monthlySummaries: s.monthlySummaries.filter(m => m.spaceId !== spaceId),
            chatMessages: s.chatMessages.filter(m => m.spaceId !== spaceId),
        }));
    },

    refreshSpaces: async () => {
        try {
            const service = SpaceService.getInstance();
            const spaces = await service.getSpacesForUser();

            set((state) => {
                const currentSpaces = state.settings.spaces;
                const cloudSpacesMap = new Map(spaces.map(s => [s.id, s]));
                const newSpacesList: SpaceReference[] = [];

                const currentUser = auth.currentUser;
                const spaceService = SpaceService.getInstance();

                spaces.forEach(cloudSpace => {
                    const existing = currentSpaces.find(s => s.id === cloudSpace.id);
                    let role: SpaceRole | undefined;
                    if (currentUser) {
                        role = spaceService.getUserRole(cloudSpace, currentUser.uid) || undefined;
                    }

                    if (existing) {
                        newSpacesList.push({
                            ...existing,
                            name: cloudSpace.name,
                            storageMode: 'cloud',
                            role
                        });
                    } else {
                        newSpacesList.push({
                            id: cloudSpace.id,
                            name: cloudSpace.name,
                            assetAutomation: { enabled: true },
                            storageMode: 'cloud',
                            role
                        });
                    }
                });

                currentSpaces.forEach(existing => {
                    if (cloudSpacesMap.has(existing.id)) return;

                    const mode = existing.storageMode || state.settings.storageMode || 'local';
                    if (mode === 'local') {
                        newSpacesList.push(existing);
                    }
                });

                if (newSpacesList.length === 0) {
                    newSpacesList.push({
                        id: 'personal',
                        name: 'Personal',
                        storageMode: 'local',
                        categories: state.settings.categories
                    });
                }

                const newSettings = {
                    ...state.settings,
                    spaces: newSpacesList
                };

                StorageFactory.getAdapter(newSettings.storageMode || 'local').then((adapter: StorageAdapter) => {
                    // Privacy Fix: Never save 'spaces' list to Cloud adapter
                    const settingsToSave = { ...newSettings };
                    if (newSettings.storageMode === 'cloud') {
                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        delete (settingsToSave as any).spaces;
                    }

                    // Ensure space is switched before saving
                    if (adapter.switchSpace && newSettings.activeSpace && newSettings.activeSpace !== 'all') {
                        try {
                            adapter.switchSpace(newSettings.activeSpace);
                            adapter.saveSettings(settingsToSave);
                        } catch (e) {
                            console.warn("Failed to switch space or save settings:", e);
                        }
                    } else {
                        adapter.saveSettings(settingsToSave);
                    }
                });

                return { settings: newSettings };
            });
        } catch (error) {
            console.error("[refreshSpaces] Failed:", error);
        }
    },
});
