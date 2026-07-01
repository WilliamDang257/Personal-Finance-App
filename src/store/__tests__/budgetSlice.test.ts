import { describe, it, expect, vi, beforeEach } from 'vitest';
import { create } from 'zustand';
import type { Budget, AppSettings } from '../../types';
import { createBudgetSlice, type BudgetSlice } from '../slices/budgetSlice';
import type { StorageMode } from '../../services/storage/StorageAdapter';

// Mock StorageFactory
const { mockAdapter } = vi.hoisted(() => {
    return {
        mockAdapter: {
            saveBudget: vi.fn().mockResolvedValue(undefined),
            deleteBudget: vi.fn().mockResolvedValue(undefined),
            updateBudget: vi.fn().mockResolvedValue(undefined),
            switchSpace: vi.fn(),
        }
    };
});

vi.mock('../../services/storage', () => ({
    StorageFactory: {
        getAdapter: vi.fn().mockResolvedValue(mockAdapter),
    },
}));

interface TestStore extends BudgetSlice {
    settings: AppSettings;
    getSpaceStorageMode: (spaceId: string) => StorageMode;
}

const createTestStore = (initialBudgets: Budget[] = []) => {
    return create<TestStore>()((set, get, api) => ({
        settings: {} as AppSettings,
        getSpaceStorageMode: vi.fn().mockReturnValue('local'),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ...(createBudgetSlice as any)(set, get, api),
        budgets: initialBudgets,
    }));
};

const mockBudget: Budget = {
    id: 'budget-1',
    category: 'Food',
    amount: 500,
    period: 'month',
    year: 2025,
    spaceId: 'personal',
};

describe('budgetSlice', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('addBudget adds a budget to state and calls storage', async () => {
        const store = createTestStore();

        store.getState().addBudget(mockBudget);

        expect(store.getState().budgets).toHaveLength(1);
        expect(store.getState().budgets[0]).toEqual(mockBudget);

        await new Promise(resolve => setTimeout(resolve, 0));
        expect(mockAdapter.saveBudget).toHaveBeenCalledWith(mockBudget);
    });

    it('removeBudget removes a budget from state and calls storage', async () => {
        const store = createTestStore([mockBudget]);
        expect(store.getState().budgets).toHaveLength(1);

        store.getState().removeBudget(mockBudget.id);

        expect(store.getState().budgets).toHaveLength(0);

        await new Promise(resolve => setTimeout(resolve, 0));
        expect(mockAdapter.deleteBudget).toHaveBeenCalledWith(mockBudget.id);
    });

    it('updateBudget updates a budget in state and calls storage', async () => {
        const store = createTestStore([mockBudget]);
        const updatedBudget = { ...mockBudget, amount: 600 };

        store.getState().updateBudget(updatedBudget);

        expect(store.getState().budgets[0].amount).toBe(600);

        await new Promise(resolve => setTimeout(resolve, 0));
        expect(mockAdapter.updateBudget).toHaveBeenCalledWith(updatedBudget);
    });
});
