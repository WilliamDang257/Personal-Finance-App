import { describe, it, expect, vi, beforeEach } from 'vitest';
import { create } from 'zustand';
import type { AppSettings, Transaction, Asset, Budget, Reminder, MonthlySummary, ChatMessage, InvestmentLog } from '../../types';
import { createSettingsSlice, type SettingsSlice } from '../slices/settingsSlice';
import { createSyncSlice, type SyncSlice } from '../slices/syncSlice';
import { createSpaceSlice, type SpaceSlice } from '../slices/spaceSlice';

// ... (imports remain)

// Mock global window.alert
globalThis.alert = vi.fn();

interface TestStore extends SettingsSlice, SyncSlice, SpaceSlice {
    transactions: Transaction[];
    assets: Asset[];
    budgets: Budget[];
    reminders: Reminder[];
    monthlySummaries: MonthlySummary[];
    chatMessages: ChatMessage[];
    investmentLogs: InvestmentLog[];
}

const defaultSettings: AppSettings = {
    appName: 'Personal Wealth',
    currency: 'VND',
    language: 'en',
    theme: 'spring',
    storageMode: 'local',
    activeSpace: 'personal',
    spaces: [
        { id: 'personal', name: 'Personal', storageMode: 'local' }
    ],
    budgetRules: { enforceUniqueCategory: true },
    categories: {
        expense: [],
        income: [],
        investment: []
    },
    chat: {
        enabled: false,
        provider: 'gemini',
        enableProactive: false
    },
    security: {
        enabled: true
    },
    geminiApiKeys: []
};

function createTestStore(settings: AppSettings = defaultSettings) {
    return create<TestStore>()((set, get, api) => ({
        transactions: [],
        assets: [],
        budgets: [],
        reminders: [],
        monthlySummaries: [],
        chatMessages: [],
        investmentLogs: [],
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ...(createSettingsSlice as any)(set, get, api),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ...(createSyncSlice as any)(set, get, api),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ...(createSpaceSlice as any)(set, get, api),
        settings, // Override initial settings if needed
    }));
}

describe('settingsSlice', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('Space Management', () => {
        it('activeSpace returns the current active space object', () => {
            const store = createTestStore();
            const space = store.getState().activeSpace();
            expect(space.id).toBe('personal');
            expect(space.name).toBe('Personal');
        });

        it('addSpace adds a new space and switches to it', () => {
            const store = createTestStore();
            store.getState().addSpace('New Space');

            const settings = store.getState().settings;
            expect(settings.spaces).toHaveLength(2);
            expect(settings.spaces[1].name).toBe('New Space');
            expect(settings.activeSpace).toBe(settings.spaces[1].id);
        });

        it('updateSpace updates the name of a space', () => {
            const store = createTestStore();
            store.getState().updateSpace('personal', 'My Space');

            const space = store.getState().settings.spaces.find(s => s.id === 'personal');
            expect(space?.name).toBe('My Space');
        });

        it('removeSpace removes a space and switches to personal', () => {
            const store = createTestStore();
            // Add a space first
            store.getState().addSpace('Temp Space');
            const tempSpaceId = store.getState().settings.activeSpace;
            expect(store.getState().settings.spaces).toHaveLength(2);

            // Remove it
            store.getState().removeSpace(tempSpaceId);

            expect(store.getState().settings.spaces).toHaveLength(1);
            expect(store.getState().settings.activeSpace).toBe('personal');
        });

        it('does not remove the last space', () => {
            const store = createTestStore();
            store.getState().removeSpace('personal');
            expect(store.getState().settings.spaces).toHaveLength(1);
        });
    });

    describe('Settings Updates', () => {
        it('updateSettings updates top-level settings', () => {
            const store = createTestStore();
            store.getState().updateSettings({ currency: 'USD', language: 'vi' });

            const settings = store.getState().settings;
            expect(settings.currency).toBe('USD');
            expect(settings.language).toBe('vi');
        });

        it('updateSpaceSetting updates a setting for the active space', () => {
            const store = createTestStore();
            // Set initial state
            store.getState().updateSpaceSetting('currency', 'EUR');

            const space = store.getState().activeSpace();
            expect(space.currency).toBe('EUR');

            // Check global settings didn't change (unless logic dictates otherwise, but updateSpaceSetting targets space ref)
            // Implementation detail: updateSpaceSetting updates the SpaceReference in the spaces array.
            const settingsSpace = store.getState().settings.spaces.find(s => s.id === 'personal');
            expect(settingsSpace?.currency).toBe('EUR');
        });

        it('getSpaceStorageMode returns correct mode', () => {
            const store = createTestStore();
            const mode = store.getState().getSpaceStorageMode('personal');
            expect(mode).toBe('local');
        });
    });
});
