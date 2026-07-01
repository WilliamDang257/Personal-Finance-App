import type { StateCreator } from 'zustand';
import type { Transaction, AppSettings, Asset, SpaceReference } from '../../types';
import { StorageFactory } from '../../services/storage';
import type { StorageMode, StorageAdapter } from '../../services/storage/StorageAdapter';
import { showToast } from '../../hooks/useToast';

export interface TransactionSlice {
    transactions: Transaction[];
    addTransaction: (transaction: Transaction) => void;
    removeTransaction: (id: string) => void;
    updateTransaction: (transaction: Transaction) => void;
}

// Dependencies expected from the main store
interface StoreDependencies {
    assets: Asset[];
    settings: AppSettings;
    getSpaceSetting: <K extends keyof SpaceReference>(key: K) => SpaceReference[K];
    updateSpaceSetting: <K extends keyof SpaceReference>(key: K, value: SpaceReference[K]) => void;
    getSpaceStorageMode: (spaceId: string) => StorageMode;
}

/**
 * Persist an array of assets to storage (fire-and-forget).
 * Used after a successful transaction save, or to revert after a failed one.
 */
function persistAssets(
    assets: Asset[],
    getSpaceStorageMode: (spaceId: string) => StorageMode,
) {
    for (const asset of assets) {
        StorageFactory.getAdapter(getSpaceStorageMode(asset.spaceId))
            .then((adapter: StorageAdapter) => adapter.updateAsset(asset))
            .catch(e => console.error(`[persistAssets] Failed to persist asset ${asset.id}:`, e));
    }
}

/**
 * Collect IDs of all assets that a transaction touches (target, source, destination wallets).
 */
function getAffectedAssetIds(
    transaction: Transaction,
    automation: { enabled?: boolean; targetWalletId?: string } | undefined,
): string[] {
    const ids: string[] = [];

    const targetId = (transaction as Transaction & { targetWalletId?: string }).targetWalletId ||
        (automation?.enabled ? automation.targetWalletId : null);
    if (targetId) ids.push(targetId);

    if (transaction.sourceWalletId) ids.push(transaction.sourceWalletId);
    if (transaction.destinationWalletId) ids.push(transaction.destinationWalletId);

    return ids;
}

export const createTransactionSlice: StateCreator<
    StoreDependencies & TransactionSlice,
    [['zustand/persist', unknown]],
    [],
    TransactionSlice
> = (set, get) => ({
    transactions: [],

    addTransaction: (t) => {
        // --- Snapshot pre-mutation state for rollback ---
        const prevTransactions = get().transactions;
        const prevAssets = get().assets;

        // Track which assets are mutated so we can persist them on success
        const mutatedAssets: Asset[] = [];

        set((state) => {
            const newState = { transactions: [t, ...state.transactions] };

            // Asset Automation: update wallet balance
            const space = state.settings.spaces.find(s => s.id === t.spaceId);
            const automation = space?.assetAutomation;

            const targetId = (t as Transaction & { targetWalletId?: string }).targetWalletId ||
                (automation?.enabled ? automation.targetWalletId : null);

            if (targetId) {
                const assetIndex = state.assets.findIndex((a) => a.id === targetId);
                if (assetIndex !== -1) {
                    const newAssets = [...state.assets];
                    const asset = { ...newAssets[assetIndex] };

                    // Determine amount change based on asset type
                    // Receivable: Lending (Expense) -> Increase (+), Collection (Income) -> Decrease (-)
                    // Others: Income -> Increase (+), Expense -> Decrease (-)
                    const isReceivable = asset.bucket === 'receivable' || asset.type === 'receivable';
                    const amount = isReceivable
                        ? (t.type === 'expense' ? t.amount : -t.amount)
                        : (t.type === 'income' ? t.amount : -t.amount);

                    asset.value += amount;
                    asset.lastUpdated = new Date().toISOString();
                    newAssets[assetIndex] = asset;
                    mutatedAssets.push(asset);

                    // Handle Secondary Wallets (Smart Connections)
                    // Source Wallet (Paid From): Always decreases value (Expense logic)
                    if (t.sourceWalletId) {
                        const sourceIndex = newAssets.findIndex(a => a.id === t.sourceWalletId);
                        if (sourceIndex !== -1) {
                            const sourceAsset = { ...newAssets[sourceIndex] };
                            sourceAsset.value -= t.amount;
                            sourceAsset.lastUpdated = new Date().toISOString();
                            newAssets[sourceIndex] = sourceAsset;
                            mutatedAssets.push(sourceAsset);
                        }
                    }

                    // Destination Wallet (Deposited To): Always increases value (Income logic)
                    if (t.destinationWalletId) {
                        const destIndex = newAssets.findIndex(a => a.id === t.destinationWalletId);
                        if (destIndex !== -1) {
                            const destAsset = { ...newAssets[destIndex] };
                            destAsset.value += t.amount;
                            destAsset.lastUpdated = new Date().toISOString();
                            newAssets[destIndex] = destAsset;
                            mutatedAssets.push(destAsset);
                        }
                    }

                    return { ...newState, assets: newAssets };
                }
            }
            return newState;
        });

        // Persist transaction, then persist assets on success, rollback everything on failure
        const storageMode = get().getSpaceStorageMode(t.spaceId);
        StorageFactory.getAdapter(storageMode).then(async (adapter: StorageAdapter) => {
            try {
                if (adapter.switchSpace) adapter.switchSpace(t.spaceId);
                await adapter.saveTransaction(t);

                // Transaction saved — now persist the mutated assets
                if (mutatedAssets.length > 0) {
                    persistAssets(mutatedAssets, get().getSpaceStorageMode);
                }
            } catch (error) {
                console.error('[addTransaction] Failed to save transaction:', error);

                // Full rollback: restore both transactions AND assets to pre-mutation state
                set({ transactions: prevTransactions, assets: prevAssets });

                showToast('error', 'Failed to save transaction. All changes have been reverted.', 6000);
            }
        });
    },

    removeTransaction: (id) => {
        const transaction = get().transactions.find((t) => t.id === id);
        if (!transaction) return;

        // --- Snapshot pre-mutation state for rollback ---
        const prevTransactions = get().transactions;
        const prevAssets = get().assets;

        // Track mutated assets for persistence on success
        const mutatedAssets: Asset[] = [];

        set((state) => {
            const newState = { transactions: state.transactions.filter((t) => t.id !== id) };

            // Asset Automation: reverse wallet balance change
            const transactionSpace = state.settings.spaces.find(s => s.id === transaction.spaceId);
            const automation = transactionSpace?.assetAutomation;

            const targetId = (transaction as Transaction & { targetWalletId?: string }).targetWalletId ||
                (automation?.enabled ? automation.targetWalletId : null);

            if (targetId) {
                const assetIndex = state.assets.findIndex((a) => a.id === targetId);
                if (assetIndex !== -1) {
                    const newAssets = [...state.assets];
                    const asset = { ...newAssets[assetIndex] };

                    // Reverse: subtract what was added
                    const isReceivable = asset.bucket === 'receivable' || asset.type === 'receivable';
                    const originalAmount = isReceivable
                        ? (transaction.type === 'expense' ? transaction.amount : -transaction.amount)
                        : (transaction.type === 'income' ? transaction.amount : -transaction.amount);

                    asset.value -= originalAmount;
                    asset.lastUpdated = new Date().toISOString();
                    newAssets[assetIndex] = asset;
                    mutatedAssets.push(asset);

                    // handle Secondary Wallets Reverse
                    if (transaction.sourceWalletId) {
                        const sourceIndex = newAssets.findIndex(a => a.id === transaction.sourceWalletId);
                        if (sourceIndex !== -1) {
                            const sourceAsset = { ...newAssets[sourceIndex] };
                            sourceAsset.value += transaction.amount; // Reverse subtraction
                            sourceAsset.lastUpdated = new Date().toISOString();
                            newAssets[sourceIndex] = sourceAsset;
                            mutatedAssets.push(sourceAsset);
                        }
                    }

                    if (transaction.destinationWalletId) {
                        const destIndex = newAssets.findIndex(a => a.id === transaction.destinationWalletId);
                        if (destIndex !== -1) {
                            const destAsset = { ...newAssets[destIndex] };
                            destAsset.value -= transaction.amount; // Reverse addition
                            destAsset.lastUpdated = new Date().toISOString();
                            newAssets[destIndex] = destAsset;
                            mutatedAssets.push(destAsset);
                        }
                    }

                    return { ...newState, assets: newAssets };
                }
            }
            return newState;
        });

        // Persist deletion, then persist asset reversals on success, rollback on failure
        StorageFactory.getAdapter(get().getSpaceStorageMode(transaction.spaceId)).then(async (adapter: StorageAdapter) => {
            try {
                if (adapter.switchSpace) adapter.switchSpace(transaction.spaceId);
                await adapter.deleteTransaction(id);

                // Deletion saved — now persist the reversed asset balances
                if (mutatedAssets.length > 0) {
                    persistAssets(mutatedAssets, get().getSpaceStorageMode);
                }
            } catch (error) {
                console.error('[removeTransaction] Failed to delete transaction:', error);

                // Full rollback: restore both transactions AND assets to pre-mutation state
                set({ transactions: prevTransactions, assets: prevAssets });

                showToast('error', 'Failed to delete transaction. All changes have been reverted.', 5000);
            }
        }).catch(e => console.error('[removeTransaction] Failed to get adapter:', e));
    },

    updateTransaction: (t) => {
        const oldTransaction = get().transactions.find((trans) => trans.id === t.id);
        if (!oldTransaction) return;

        // --- Snapshot pre-mutation state for rollback ---
        const prevTransactions = get().transactions;
        const prevAssets = get().assets;

        // Track mutated assets for persistence on success
        const mutatedAssets: Asset[] = [];

        set((state) => {
            const newState = {
                transactions: state.transactions.map((trans) => (trans.id === t.id ? t : trans)),
            };

            // Asset Automation: reverse old and apply new
            const oldSpace = state.settings.spaces.find(s => s.id === oldTransaction.spaceId);
            const oldAutomation = oldSpace?.assetAutomation;

            const newSpace = state.settings.spaces.find(s => s.id === t.spaceId);
            const newAutomation = newSpace?.assetAutomation;

            const oldTargetId = (oldTransaction as Transaction & { targetWalletId?: string }).targetWalletId ||
                (oldAutomation?.enabled ? oldAutomation.targetWalletId : null);

            const newTargetId = (t as Transaction & { targetWalletId?: string }).targetWalletId ||
                (newAutomation?.enabled ? newAutomation.targetWalletId : null);

            if (oldTargetId || newTargetId) {
                const newAssets = [...state.assets];

                // Reverse old transaction from old wallet
                if (oldTargetId) {
                    const oldAssetIndex = newAssets.findIndex((a) => a.id === oldTargetId);
                    if (oldAssetIndex !== -1) {
                        const oldAsset = { ...newAssets[oldAssetIndex] };

                        // Reverse old transaction
                        const isReceivable = oldAsset.bucket === 'receivable' || oldAsset.type === 'receivable';
                        const oldAmount = isReceivable
                            ? (oldTransaction.type === 'expense' ? oldTransaction.amount : -oldTransaction.amount)
                            : (oldTransaction.type === 'income' ? oldTransaction.amount : -oldTransaction.amount);

                        oldAsset.value -= oldAmount;
                        oldAsset.lastUpdated = new Date().toISOString();
                        newAssets[oldAssetIndex] = oldAsset;
                        mutatedAssets.push(oldAsset);
                    }

                    // Reverse old secondary wallets
                    if (oldTransaction.sourceWalletId) {
                        const oldSourceIndex = newAssets.findIndex(a => a.id === oldTransaction.sourceWalletId);
                        if (oldSourceIndex !== -1) {
                            const oldSource = { ...newAssets[oldSourceIndex] };
                            oldSource.value += oldTransaction.amount;
                            oldSource.lastUpdated = new Date().toISOString();
                            newAssets[oldSourceIndex] = oldSource;
                            mutatedAssets.push(oldSource);
                        }
                    }
                    if (oldTransaction.destinationWalletId) {
                        const oldDestIndex = newAssets.findIndex(a => a.id === oldTransaction.destinationWalletId);
                        if (oldDestIndex !== -1) {
                            const oldDest = { ...newAssets[oldDestIndex] };
                            oldDest.value -= oldTransaction.amount;
                            oldDest.lastUpdated = new Date().toISOString();
                            newAssets[oldDestIndex] = oldDest;
                            mutatedAssets.push(oldDest);
                        }
                    }
                }

                // Apply new transaction to new wallet
                if (newTargetId) {
                    const newAssetIndex = newAssets.findIndex((a) => a.id === newTargetId);
                    if (newAssetIndex !== -1) {
                        const newAsset = { ...newAssets[newAssetIndex] };

                        // Apply new transaction
                        const isReceivable = newAsset.bucket === 'receivable' || newAsset.type === 'receivable';
                        const newAmount = isReceivable
                            ? (t.type === 'expense' ? t.amount : -t.amount)
                            : (t.type === 'income' ? t.amount : -t.amount);

                        newAsset.value += newAmount;
                        newAsset.lastUpdated = new Date().toISOString();
                        newAssets[newAssetIndex] = newAsset;
                        mutatedAssets.push(newAsset);
                    }

                    // Apply new secondary wallets
                    if (t.sourceWalletId) {
                        const newSourceIndex = newAssets.findIndex(a => a.id === t.sourceWalletId);
                        if (newSourceIndex !== -1) {
                            const newSource = { ...newAssets[newSourceIndex] };
                            newSource.value -= t.amount;
                            newSource.lastUpdated = new Date().toISOString();
                            newAssets[newSourceIndex] = newSource;
                            mutatedAssets.push(newSource);
                        }
                    }
                    if (t.destinationWalletId) {
                        const newDestIndex = newAssets.findIndex(a => a.id === t.destinationWalletId);
                        if (newDestIndex !== -1) {
                            const newDest = { ...newAssets[newDestIndex] };
                            newDest.value += t.amount;
                            newDest.lastUpdated = new Date().toISOString();
                            newAssets[newDestIndex] = newDest;
                            mutatedAssets.push(newDest);
                        }
                    }
                }

                return { ...newState, assets: newAssets };
            }
            return newState;
        });

        // Persist transaction update, then persist asset changes on success, rollback on failure
        StorageFactory.getAdapter(get().getSpaceStorageMode(t.spaceId)).then(async (adapter: StorageAdapter) => {
            try {
                if (adapter.switchSpace) adapter.switchSpace(t.spaceId);
                await adapter.updateTransaction(t);

                // Transaction update saved — now persist the mutated assets
                if (mutatedAssets.length > 0) {
                    persistAssets(mutatedAssets, get().getSpaceStorageMode);
                }
            } catch (error) {
                console.error('[updateTransaction] Failed to update transaction:', error);

                // Full rollback: restore both transactions AND assets to pre-mutation state
                set({ transactions: prevTransactions, assets: prevAssets });

                // Also revert persisted assets back to their original values
                const affectedIds = getAffectedAssetIds(t, get().settings.spaces.find(s => s.id === t.spaceId)?.assetAutomation);
                if (oldTransaction) {
                    const oldAffectedIds = getAffectedAssetIds(oldTransaction, get().settings.spaces.find(s => s.id === oldTransaction.spaceId)?.assetAutomation);
                    affectedIds.push(...oldAffectedIds);
                }
                const uniqueIds = [...new Set(affectedIds)];
                const originalAssets = uniqueIds
                    .map(id => prevAssets.find(a => a.id === id))
                    .filter((a): a is Asset => a !== undefined);
                if (originalAssets.length > 0) {
                    persistAssets(originalAssets, get().getSpaceStorageMode);
                }

                showToast('error', 'Failed to save changes. All changes have been reverted.', 5000);
            }
        }).catch(e => console.error('[updateTransaction] Failed to get adapter:', e));
    },

    // Google Sheets sync removed
});
