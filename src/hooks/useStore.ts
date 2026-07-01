import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { migrateState } from '../store/migrations';
import type { Asset, Transaction, Budget, AppSettings, MonthlySummary, ChatMessage, InvestmentLog, Reminder, Gathering } from '../types';
import { createUISlice, type UISlice } from '../store/slices/uiSlice';
import { createSettingsSlice, type SettingsSlice } from '../store/slices/settingsSlice';
import { createSyncSlice, type SyncSlice } from '../store/slices/syncSlice';
import { createSpaceSlice, type SpaceSlice } from '../store/slices/spaceSlice';
import { createTransactionSlice, type TransactionSlice } from '../store/slices/transactionSlice';
import { createAssetSlice, type AssetSlice } from '../store/slices/assetSlice';
import { createBudgetSlice, type BudgetSlice } from '../store/slices/budgetSlice';
import { createReminderSlice, type ReminderSlice } from '../store/slices/reminderSlice';
import { createGatheringSlice, type GatheringSlice } from '../store/slices/gatheringSlice';

export interface AppState extends UISlice, SettingsSlice, SyncSlice, SpaceSlice, TransactionSlice, AssetSlice, BudgetSlice, ReminderSlice, GatheringSlice {
    investmentLogs: InvestmentLog[];
    monthlySummaries: MonthlySummary[];
    chatMessages: ChatMessage[];

    // Investment Log Actions
    addInvestmentLog: (log: InvestmentLog) => void;
    removeInvestmentLog: (id: string) => void;

    // Monthly Summary Actions
    addMonthlySummary: (summary: MonthlySummary) => void;
    updateMonthlySummary: (summary: MonthlySummary) => void;
    deleteMonthlySummary: (id: string) => void;

    // Chat Actions
    addChatMessage: (message: ChatMessage) => void;
    clearChatHistory: (spaceId?: string) => void;

    // Data Import
    importData: (data: { assets: Asset[], budgets: Budget[], transactions: Transaction[], settings: AppSettings, monthlySummaries: MonthlySummary[], chatMessages: ChatMessage[], investmentLogs: InvestmentLog[], reminders: Reminder[], gatherings: Gathering[] }) => void;
}

export const useStore = create<AppState>()(
    persist(
        (set, get, api) => ({
            ...createUISlice(set as any, get as any, api as any), // eslint-disable-line @typescript-eslint/no-explicit-any
            ...createSettingsSlice(set as any, get as any, api as any), // eslint-disable-line @typescript-eslint/no-explicit-any
            ...createSyncSlice(set as any, get as any, api as any), // eslint-disable-line @typescript-eslint/no-explicit-any
            ...createSpaceSlice(set as any, get as any, api as any), // eslint-disable-line @typescript-eslint/no-explicit-any
            ...createTransactionSlice(set as any, get as any, api as any), // eslint-disable-line @typescript-eslint/no-explicit-any
            ...createAssetSlice(set as any, get as any, api as any), // eslint-disable-line @typescript-eslint/no-explicit-any
            ...createBudgetSlice(set as any, get as any, api as any), // eslint-disable-line @typescript-eslint/no-explicit-any
            ...createReminderSlice(set as any, get as any, api as any), // eslint-disable-line @typescript-eslint/no-explicit-any
            ...createGatheringSlice(set as any, get as any, api as any), // eslint-disable-line @typescript-eslint/no-explicit-any

            investmentLogs: [],
            monthlySummaries: [],
            chatMessages: [],

            addInvestmentLog: (l) => set((state) => ({ investmentLogs: [l, ...state.investmentLogs] })),
            removeInvestmentLog: (id) => set((state) => ({ investmentLogs: state.investmentLogs.filter((l) => l.id !== id) })),

            addMonthlySummary: (s) => set((state) => ({ monthlySummaries: [...state.monthlySummaries, s] })),
            updateMonthlySummary: (s) => set((state) => ({
                monthlySummaries: state.monthlySummaries.map((summary) => (summary.id === s.id ? s : summary)),
            })),
            deleteMonthlySummary: (id) => set((state) => ({ monthlySummaries: state.monthlySummaries.filter((s) => s.id !== id) })),

            addChatMessage: (m) => set((state) => {
                const MAX_CHAT_MESSAGES = 200;
                const updated = [...state.chatMessages, m];
                return { chatMessages: updated.length > MAX_CHAT_MESSAGES ? updated.slice(-MAX_CHAT_MESSAGES) : updated };
            }),
            clearChatHistory: (spaceId) => set((state) => ({
                chatMessages: spaceId ? state.chatMessages.filter((m) => m.spaceId !== spaceId) : []
            })),

            importData: (data) => set(() => ({
                assets: data.assets,
                budgets: data.budgets,
                transactions: data.transactions,
                settings: data.settings,
                monthlySummaries: data.monthlySummaries,
                chatMessages: data.chatMessages || [],
                investmentLogs: data.investmentLogs || [],
                reminders: data.reminders || [],
                gatherings: data.gatherings || []
            })),

            // importSpaceData handled by spaceSlice
        }),
        {
            name: 'finance-app-storage',
            version: 7,
            migrate: (persistedState: unknown, version: number) => migrateState(persistedState as Record<string, unknown>, version),
            onRehydrateStorage: () => (state) => {
                // Don't auto-unlock based on flags. Always wait for explicit restoreEncryptionSession in App.tsx
                // This ensures keys are actually present before UI unlocks.
                if (state) {
                    const activeSpaceId = state.settings?.activeSpace;
                    const activeSpaceConfig = state.settings?.spaces?.find(s => s.id === activeSpaceId);
                    const isCloudSpace = activeSpaceConfig?.storageMode === 'cloud';
                    if (state.settings?.security?.enabled || isCloudSpace) {
                        state.isLocked = true;
                    }
                }
            },
            partialize: (state) => ({
                transactions: state.transactions,
                assets: state.assets,
                investmentLogs: state.investmentLogs,
                budgets: state.budgets,
                monthlySummaries: state.monthlySummaries,
                chatMessages: state.chatMessages,
                reminders: state.reminders,
                gatherings: state.gatherings,
                settings: state.settings,
            }),
        }
    )
);
