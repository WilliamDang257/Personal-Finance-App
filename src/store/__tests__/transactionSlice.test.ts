import { describe, it, expect, vi, beforeEach } from 'vitest';
import { create } from 'zustand';
import type { Transaction, Asset, AppSettings } from '../../types';

// Mock StorageFactory at the module level
vi.mock('../../services/storage', () => ({
    StorageFactory: {
        getAdapter: vi.fn().mockResolvedValue({
            saveTransaction: vi.fn().mockResolvedValue(undefined),
            deleteTransaction: vi.fn().mockResolvedValue(undefined),
            updateTransaction: vi.fn().mockResolvedValue(undefined),
            updateAsset: vi.fn().mockResolvedValue(undefined),
            switchSpace: vi.fn(),
        }),
    },
}));

// Import after mocking
import { createTransactionSlice, type TransactionSlice } from '../slices/transactionSlice';
import type { StorageMode } from '../../services/storage/StorageAdapter';

// Minimal combined store type
interface TestStore extends TransactionSlice {
    assets: Asset[];
    settings: AppSettings;
    getSpaceSetting: <K extends string>(key: K) => unknown;
    updateSpaceSetting: <K extends string>(key: K, value: unknown) => void;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    getSpaceStorageMode: (spaceId: string) => StorageMode;
}

const defaultSettings: AppSettings = {
    theme: 'light' as const,
    language: 'en' as const,
    activeSpace: 'personal',
    spaces: [
        {
            id: 'personal',
            name: 'Personal',
            assetAutomation: { enabled: false },
        },
    ],
} as AppSettings;

function createTestStore(assets: Asset[] = [], settings = defaultSettings) {
    return create<TestStore>()((set, get, api) => ({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ...(createTransactionSlice as any)(set, get, api),
        assets,
        settings,
        getSpaceSetting: () => undefined,
        updateSpaceSetting: () => { },
        getSpaceStorageMode: () => 'local' as StorageMode,
    }));
}

function makeTx(overrides: Partial<Transaction & { targetWalletId?: string }> = {}): Transaction {
    return {
        id: crypto.randomUUID(),
        date: '2025-01-15',
        amount: 100,
        category: 'Food',
        description: 'Lunch',
        type: 'expense',
        spaceId: 'personal',
        ...overrides,
    } as Transaction;
}

describe('transactionSlice', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('addTransaction', () => {
        it('adds a transaction to the list', () => {
            const store = createTestStore();
            const tx = makeTx({ id: 'tx-1' });

            store.getState().addTransaction(tx);

            expect(store.getState().transactions).toHaveLength(1);
            expect(store.getState().transactions[0].id).toBe('tx-1');
        });

        it('prepends new transactions (most recent first)', () => {
            const store = createTestStore();
            const tx1 = makeTx({ id: 'tx-1', description: 'First' });
            const tx2 = makeTx({ id: 'tx-2', description: 'Second' });

            store.getState().addTransaction(tx1);
            store.getState().addTransaction(tx2);

            expect(store.getState().transactions[0].id).toBe('tx-2');
            expect(store.getState().transactions[1].id).toBe('tx-1');
        });

        it('updates wallet balance on income with targetWalletId', () => {
            const wallet: Asset = {
                id: 'wallet-1',
                name: 'Cash',
                type: 'cash',
                value: 1000,
                bucket: 'cash',
                spaceId: 'personal',
                lastUpdated: '2025-01-01',
            };
            const store = createTestStore([wallet]);

            const tx = makeTx({
                type: 'income',
                amount: 500,
                targetWalletId: 'wallet-1',
            });

            store.getState().addTransaction(tx);

            const updatedWallet = store.getState().assets.find(a => a.id === 'wallet-1');
            expect(updatedWallet!.value).toBe(1500); // 1000 + 500
        });

        it('updates wallet balance on expense with targetWalletId', () => {
            const wallet: Asset = {
                id: 'wallet-1',
                name: 'Cash',
                type: 'cash',
                value: 1000,
                bucket: 'cash',
                spaceId: 'personal',
                lastUpdated: '2025-01-01',
            };
            const store = createTestStore([wallet]);

            const tx = makeTx({
                type: 'expense',
                amount: 300,
                targetWalletId: 'wallet-1',
            });

            store.getState().addTransaction(tx);

            const updatedWallet = store.getState().assets.find(a => a.id === 'wallet-1');
            expect(updatedWallet!.value).toBe(700); // 1000 - 300
        });

        it('handles receivable wallet (expense = lending increases value)', () => {
            const receivable: Asset = {
                id: 'recv-1',
                name: 'John owes me',
                type: 'receivable',
                value: 0,
                bucket: 'receivable',
                spaceId: 'personal',
                lastUpdated: '2025-01-01',
            };
            const store = createTestStore([receivable]);

            const tx = makeTx({
                type: 'expense',
                amount: 200,
                targetWalletId: 'recv-1',
            });

            store.getState().addTransaction(tx);

            const updated = store.getState().assets.find(a => a.id === 'recv-1');
            expect(updated!.value).toBe(200);
        });
    });

    describe('removeTransaction', () => {
        it('removes a transaction by ID', () => {
            const store = createTestStore();
            const tx = makeTx({ id: 'tx-to-remove' });

            store.getState().addTransaction(tx);
            expect(store.getState().transactions).toHaveLength(1);

            store.getState().removeTransaction('tx-to-remove');
            expect(store.getState().transactions).toHaveLength(0);
        });

        it('does nothing when removing non-existent ID', () => {
            const store = createTestStore();
            const tx = makeTx({ id: 'tx-1' });

            store.getState().addTransaction(tx);
            store.getState().removeTransaction('non-existent');

            expect(store.getState().transactions).toHaveLength(1);
        });

        it('reverses wallet balance on removal', () => {
            const wallet: Asset = {
                id: 'wallet-1',
                name: 'Cash',
                type: 'cash',
                value: 1000,
                bucket: 'cash',
                spaceId: 'personal',
                lastUpdated: '2025-01-01',
            };
            const store = createTestStore([wallet]);

            const tx = makeTx({
                id: 'tx-reverse',
                type: 'income',
                amount: 500,
                targetWalletId: 'wallet-1',
            });

            store.getState().addTransaction(tx);
            expect(store.getState().assets.find(a => a.id === 'wallet-1')!.value).toBe(1500);

            store.getState().removeTransaction('tx-reverse');
            expect(store.getState().assets.find(a => a.id === 'wallet-1')!.value).toBe(1000);
        });
    });

    describe('updateTransaction', () => {
        it('replaces a transaction with matching ID', () => {
            const store = createTestStore();
            const tx = makeTx({ id: 'tx-update', description: 'Old' });

            store.getState().addTransaction(tx);

            const updated = { ...tx, description: 'New' };
            store.getState().updateTransaction(updated);

            expect(store.getState().transactions[0].description).toBe('New');
        });

        it('preserves other transactions during update', () => {
            const store = createTestStore();
            const tx1 = makeTx({ id: 'tx-1', description: 'Keep' });
            const tx2 = makeTx({ id: 'tx-2', description: 'Update me' });

            store.getState().addTransaction(tx1);
            store.getState().addTransaction(tx2);

            const updated = { ...tx2, description: 'Updated' };
            store.getState().updateTransaction(updated);

            expect(store.getState().transactions.find(t => t.id === 'tx-1')?.description).toBe('Keep');
            expect(store.getState().transactions.find(t => t.id === 'tx-2')?.description).toBe('Updated');
        });

        it('adjusts wallet balance when amount changes', () => {
            const wallet: Asset = {
                id: 'wallet-1',
                name: 'Cash',
                type: 'cash',
                value: 1000,
                bucket: 'cash',
                spaceId: 'personal',
                lastUpdated: '2025-01-01',
            };
            const store = createTestStore([wallet]);

            const tx = makeTx({
                id: 'tx-adjust',
                type: 'expense',
                amount: 100,
                targetWalletId: 'wallet-1',
            });

            store.getState().addTransaction(tx);
            // Wallet: 1000 - 100 = 900
            expect(store.getState().assets.find(a => a.id === 'wallet-1')!.value).toBe(900);

            const updated = { ...tx, amount: 300 };
            store.getState().updateTransaction(updated);
            // Reverse old (900 + 100 = 1000), apply new (1000 - 300 = 700)
            expect(store.getState().assets.find(a => a.id === 'wallet-1')!.value).toBe(700);
        });
    });
});
