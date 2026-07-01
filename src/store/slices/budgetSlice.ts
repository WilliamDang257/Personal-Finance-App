import type { StateCreator } from 'zustand';
import type { Budget } from '../../types';
import { StorageFactory } from '../../services/storage';
import type { StorageMode, StorageAdapter } from '../../services/storage/StorageAdapter';

export interface BudgetSlice {
    budgets: Budget[];
    addBudget: (budget: Budget) => void;
    removeBudget: (id: string) => void;
    updateBudget: (budget: Budget) => void;
}

// Dependencies expected from the main store
interface StoreDependencies {
    budgets: Budget[];
    getSpaceStorageMode: (spaceId: string) => StorageMode;
}

export const createBudgetSlice: StateCreator<
    StoreDependencies & BudgetSlice,
    [['zustand/persist', unknown]],
    [],
    BudgetSlice
> = (set, get) => ({
    budgets: [],

    addBudget: (b) => {
        set((state) => ({ budgets: [...state.budgets, b] }));
        StorageFactory.getAdapter(get().getSpaceStorageMode(b.spaceId)).then((adapter: StorageAdapter) => {
            adapter.switchSpace?.(b.spaceId);
            adapter.saveBudget(b).catch(e => console.error('Failed to save budget', e));
        }).catch(e => console.error('Failed to get adapter', e));
    },

    removeBudget: (id) => {
        const budget = get().budgets.find(b => b.id === id);
        set((state) => ({ budgets: state.budgets.filter((b) => b.id !== id) }));
        if (budget) {
            StorageFactory.getAdapter(get().getSpaceStorageMode(budget.spaceId)).then((adapter: StorageAdapter) => {
                adapter.switchSpace?.(budget.spaceId);
                adapter.deleteBudget(id).catch(e => console.error('Failed to delete budget', e));
            }).catch(e => console.error('Failed to get adapter', e));
        }
    },

    updateBudget: (b) => {
        set((state) => ({
            budgets: state.budgets.map((budget) => (budget.id === b.id ? b : budget)),
        }));
        StorageFactory.getAdapter(get().getSpaceStorageMode(b.spaceId)).then((adapter: StorageAdapter) => {
            adapter.switchSpace?.(b.spaceId);
            adapter.updateBudget(b).catch((e: unknown) => console.error('Failed to update budget', e));
        }).catch(e => console.error('Failed to get adapter', e));
    },
});
