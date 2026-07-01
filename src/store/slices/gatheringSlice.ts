import type { StateCreator } from 'zustand';
import type { Gathering, GatheringTransaction, AppSettings } from '../../types';
import { StorageFactory } from '../../services/storage';
import type { StorageMode, StorageAdapter } from '../../services/storage/StorageAdapter';
import { showToast } from '../../hooks/useToast';

export interface GatheringSlice {
    gatherings: Gathering[];
    addGathering: (gathering: Gathering) => void;
    removeGathering: (id: string) => void;
    updateGathering: (gathering: Gathering) => void;
    addGatheringTransaction: (gatheringId: string, transaction: GatheringTransaction) => void;
    removeGatheringTransaction: (gatheringId: string, transactionId: string) => void;
    updateGatheringTransaction: (gatheringId: string, transaction: GatheringTransaction) => void;
    setGatheringStatus: (gatheringId: string, status: 'open' | 'settled', snapshot?: any) => void;
}

interface StoreDependencies {
    settings: AppSettings;
    getSpaceStorageMode: (spaceId: string) => StorageMode;
}

export const createGatheringSlice: StateCreator<
    StoreDependencies & GatheringSlice,
    [['zustand/persist', unknown]],
    [],
    GatheringSlice
> = (set, get) => ({
    gatherings: [],

    addGathering: (g) => {
        const prevGatherings = get().gatherings;
        set((state) => ({ gatherings: [g, ...state.gatherings] }));

        const storageMode = get().getSpaceStorageMode(g.spaceId);
        StorageFactory.getAdapter(storageMode).then(async (adapter: StorageAdapter) => {
            try {
                if (adapter.saveGathering) {
                    await adapter.saveGathering(g);
                }
            } catch (error) {
                console.error('[addGathering] Failed to save gathering:', error);
                set({ gatherings: prevGatherings });
                showToast('error', 'Failed to save gathering.', 5000);
            }
        });
    },

    removeGathering: (id) => {
        const gathering = get().gatherings.find(g => g.id === id);
        if (!gathering) return;

        const prevGatherings = get().gatherings;
        set((state) => ({ gatherings: state.gatherings.filter(g => g.id !== id) }));

        const storageMode = get().getSpaceStorageMode(gathering.spaceId);
        StorageFactory.getAdapter(storageMode).then(async (adapter: StorageAdapter) => {
            try {
                if (adapter.deleteGathering) {
                    await adapter.deleteGathering(id);
                }
            } catch (error) {
                console.error('[removeGathering] Failed to delete gathering:', error);
                set({ gatherings: prevGatherings });
                showToast('error', 'Failed to delete gathering.', 5000);
            }
        });
    },

    updateGathering: (g) => {
        const prevGatherings = get().gatherings;
        set((state) => ({
            gatherings: state.gatherings.map(item => item.id === g.id ? g : item)
        }));

        const storageMode = get().getSpaceStorageMode(g.spaceId);
        StorageFactory.getAdapter(storageMode).then(async (adapter: StorageAdapter) => {
            try {
                if (adapter.updateGathering) {
                    await adapter.updateGathering(g);
                }
            } catch (error) {
                console.error('[updateGathering] Failed to update gathering:', error);
                set({ gatherings: prevGatherings });
                showToast('error', 'Failed to update gathering.', 5000);
            }
        });
    },

    addGatheringTransaction: (gatheringId, t) => {
        const gathering = get().gatherings.find(g => g.id === gatheringId);
        if (!gathering || gathering.status === 'settled') return;

        const updatedGathering = {
            ...gathering,
            transactions: [t, ...gathering.transactions]
        };

        get().updateGathering(updatedGathering);
    },

    removeGatheringTransaction: (gatheringId, transactionId) => {
        const gathering = get().gatherings.find(g => g.id === gatheringId);
        if (!gathering || gathering.status === 'settled') return;

        const updatedGathering = {
            ...gathering,
            transactions: gathering.transactions.filter(t => t.id !== transactionId)
        };

        get().updateGathering(updatedGathering);
    },

    updateGatheringTransaction: (gatheringId, t) => {
        const gathering = get().gatherings.find(g => g.id === gatheringId);
        if (!gathering || gathering.status === 'settled') return;

        const updatedGathering = {
            ...gathering,
            transactions: gathering.transactions.map(item => item.id === t.id ? t : item)
        };

        get().updateGathering(updatedGathering);
    },

    setGatheringStatus: (gatheringId, status, snapshot) => {
        const gathering = get().gatherings.find(g => g.id === gatheringId);
        if (!gathering) return;

        const updatedGathering = {
            ...gathering,
            status,
            settlementSnapshot: snapshot
        };

        get().updateGathering(updatedGathering);
    }
});
