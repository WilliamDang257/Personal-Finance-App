import { describe, it, expect, beforeEach, vi } from 'vitest';
import { LocalStorageAdapter } from '../LocalStorageAdapter';
import { EncryptionService } from '../../security/EncryptionService';
import type { Transaction } from '../../../types';

// Mock EncryptionService module
vi.mock('../../security/EncryptionService', () => ({
    EncryptionService: {
        getInstance: vi.fn(),
    },
}));

describe('LocalStorageAdapter', () => {
    let adapter: LocalStorageAdapter;
    const mockEncryptionService = {
        isUnlocked: vi.fn().mockReturnValue(false),
        isEncryptionEnabled: vi.fn().mockReturnValue(false),
        encrypt: vi.fn(),
        decrypt: vi.fn(),
        setEncryptionEnabled: vi.fn(),
    };

    beforeEach(() => {
        vi.restoreAllMocks();
        localStorage.clear();
        (EncryptionService.getInstance as any).mockReturnValue(mockEncryptionService);
        adapter = new LocalStorageAdapter();
        // Spy on console.error
        vi.spyOn(console, 'error').mockImplementation(() => { });
    });

    it('initialize succeeds if localStorage is available', async () => {
        await expect(adapter.initialize()).resolves.toBeUndefined();
        expect(adapter.isReady()).toBe(true);
    });

    it('saveTransaction saves to localStorage', async () => {
        await adapter.initialize();
        const tx: Transaction = {
            id: 'tx-1',
            date: '2025-01-01',
            amount: 100,
            category: 'Food',
            description: 'Lunch',
            type: 'expense',
            spaceId: 'personal',
        };

        await adapter.saveTransaction(tx);

        // Check for errors
        expect(console.error).not.toHaveBeenCalled();

        const storedString = localStorage.getItem('personal-finance-app-v2');
        console.log('Stored content:', storedString); // Will show in output if run failed

        expect(storedString).toBeTruthy();

        if (storedString) {
            const stored = JSON.parse(storedString);
            expect(stored.transactions).toHaveLength(1);
            expect(stored.transactions[0].id).toBe('tx-1');
        }
    });

    it('getTransactions retrieves from localStorage', async () => {
        await adapter.initialize();
        const tx: Transaction = {
            id: 'tx-1abc',
            date: '2025-01-01',
            amount: 100,
            category: 'Food',
            description: 'Lunch',
            type: 'expense',
            spaceId: 'personal',
        };

        const initialData = {
            transactions: [tx]
        };
        localStorage.setItem('personal-finance-app-v2', JSON.stringify(initialData));

        const retrieved = await adapter.getTransactions();

        expect(retrieved).toHaveLength(1);
        expect(retrieved[0]).toEqual(tx);
    });

    it('deleteTransaction removes from localStorage', async () => {
        await adapter.initialize();
        const tx: Transaction = {
            id: 'tx-del',
            date: '2025-01-01',
            amount: 100,
            category: 'Food',
            description: 'Lunch',
            type: 'expense',
            spaceId: 'personal',
        };

        const initialData = {
            transactions: [tx]
        };
        localStorage.setItem('personal-finance-app-v2', JSON.stringify(initialData));

        await adapter.deleteTransaction('tx-del');

        const retrieved = await adapter.getTransactions();
        expect(retrieved).toHaveLength(0);
    });

    it('encrypts data when encryption is enabled and unlocked', async () => {
        await adapter.initialize();
        mockEncryptionService.isEncryptionEnabled.mockReturnValue(true);
        mockEncryptionService.isUnlocked.mockReturnValue(true);
        mockEncryptionService.encrypt.mockResolvedValue('iv:ciphertext');

        const tx: Transaction = {
            id: 'tx-enc',
            date: '2025-01-01',
            amount: 100,
            category: 'Food',
            description: 'Lunch',
            type: 'expense',
            spaceId: 'personal',
        };

        await adapter.saveTransaction(tx);

        const storedString = localStorage.getItem('personal-finance-app-v2');
        expect(storedString).toBeTruthy();
        if (storedString) {
            const stored = JSON.parse(storedString);
            expect(stored.transactions).toBeDefined();
            expect(stored.transactions[0]._encrypted).toBe(true);
            expect(stored.transactions[0]._data).toBe('ciphertext');
        }
        expect(mockEncryptionService.encrypt).toHaveBeenCalled();
    });

    it('decrypts data when retrieving', async () => {
        await adapter.initialize();
        mockEncryptionService.isUnlocked.mockReturnValue(true);

        const decryptedObj = {
            id: 'tx-dec',
            amount: 100,
            description: 'Secret',
            date: '2025-01-01',
            category: 'Food',
            type: 'expense',
            spaceId: 'personal'
        };
        mockEncryptionService.decrypt.mockResolvedValue(JSON.stringify(decryptedObj));

        const encryptedData = {
            transactions: [{
                id: 'tx-dec',
                _encrypted: true,
                _iv: 'iv',
                _data: 'ciphertext'
            }]
        };
        localStorage.setItem('personal-finance-app-v2', JSON.stringify(encryptedData));

        const transactions = await adapter.getTransactions();
        expect(transactions).toHaveLength(1);
        expect(transactions[0].description).toBe('Secret');
        expect(mockEncryptionService.decrypt).toHaveBeenCalled();
    });
});
