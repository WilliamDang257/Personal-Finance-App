import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { IndexedDBAdapter } from '../IndexedDBAdapter';
import { EncryptionService } from '../../security/EncryptionService';

// Mock EncryptionService
vi.mock('../../security/EncryptionService', () => {
    return {
        EncryptionService: {
            getInstance: vi.fn(),
        },
    };
});

describe('IndexedDBAdapter', () => {
    let adapter: IndexedDBAdapter;
    const mockEncryptionService = {
        isUnlocked: vi.fn().mockReturnValue(false),
        isEncryptionEnabled: vi.fn().mockReturnValue(false),
        encrypt: vi.fn(),
        decrypt: vi.fn(),
    };

    beforeEach(async () => {
        vi.restoreAllMocks();
        (EncryptionService.getInstance as any).mockReturnValue(mockEncryptionService);

        // Reset IDB
        const req = indexedDB.deleteDatabase('personal-finance-db');
        await new Promise<void>((resolve, reject) => {
            req.onsuccess = () => resolve();
            req.onerror = () => reject(req.error);
            req.onblocked = () => resolve();
        });

        adapter = new IndexedDBAdapter();
    });

    afterEach(async () => {
        if (adapter) await adapter.disconnect();
    });

    it('initialize creates schema', async () => {
        await adapter.initialize();
        expect(adapter.isReady()).toBe(true);
    });

    it('saves and retrieves transactions', async () => {
        await adapter.initialize();
        const tx = { id: 'tx-1', amount: 100, description: 'Test' } as any;
        await adapter.saveTransaction(tx);

        const retrieved = await adapter.getTransactions();
        expect(retrieved).toHaveLength(1);
        expect(retrieved[0].id).toBe('tx-1');
    });

    it('migrates from localStorage if DB empty', async () => {
        // Setup LS
        const lsData = {
            transactions: [{ id: 'ls-tx-1', amount: 50, description: 'From LS' }]
        };
        localStorage.setItem('personal-finance-app-v2', JSON.stringify(lsData));

        // Initialize (should trigger migration)
        await adapter.initialize();

        const retrieved = await adapter.getTransactions();
        expect(retrieved).toHaveLength(1);
        expect(retrieved[0].description).toBe('From LS');

        // Cleanup
        localStorage.removeItem('personal-finance-app-v2');
    });

    it('encrypts data when encryption is enabled', async () => {
        await adapter.initialize();
        mockEncryptionService.isEncryptionEnabled.mockReturnValue(true);
        mockEncryptionService.isUnlocked.mockReturnValue(true);
        mockEncryptionService.encrypt.mockResolvedValue('iv:ciphertext');
        mockEncryptionService.decrypt.mockResolvedValue('{"id":"tx-enc","amount":100,"description":"Secret"}');

        const tx = { id: 'tx-enc', amount: 100, description: 'Secret' } as any;
        await adapter.saveTransaction(tx);

        expect(mockEncryptionService.encrypt).toHaveBeenCalled();

        const retrieved = await adapter.getTransactions();
        expect(retrieved).toHaveLength(1);
        expect(retrieved[0].description).toBe('Secret');
        expect(mockEncryptionService.decrypt).toHaveBeenCalled();
    });
});
