import { describe, it, expect, beforeEach, vi } from 'vitest';
import { FirebaseAdapter } from '../FirebaseAdapter';
import { EncryptionService } from '../../security/EncryptionService';
import { setDoc, updateDoc } from 'firebase/firestore';

vi.mock('firebase/firestore', async (importOriginal) => {
    const actual = await importOriginal() as any;
    return {
        ...actual,
        setDoc: vi.fn(),
        updateDoc: vi.fn(),
        doc: vi.fn(),
        serverTimestamp: vi.fn(() => ({ type: 'timestamp' })), // Mock a fixed timestamp object
    };
});

vi.mock('../../space/ActivityLogService', () => ({
    ActivityLogService: {
        getInstance: vi.fn(() => ({
            log: vi.fn()
        }))
    }
}));

// Partial mock of Firebase Auth to simulate logged-in user
vi.mock('../../firebase/firebaseConfig', () => ({
    auth: {
        currentUser: { uid: 'user-123' },
        onAuthStateChanged: vi.fn((cb) => {
            cb({ uid: 'user-123' });
            return vi.fn(); // Unsubscribe mock
        }),
    },
    db: {}
}));

describe('FirebaseAdapter Encryption Tests', () => {
    let adapter: FirebaseAdapter;
    let encryptionService: EncryptionService;
    let mockKey: CryptoKey;

    beforeEach(async () => {
        vi.clearAllMocks();

        // Setup FirebaseAdapter
        adapter = new FirebaseAdapter();
        await adapter.initialize();
        adapter.switchSpace('space-1');

        // Setup EncryptionService
        encryptionService = EncryptionService.getInstance();
        encryptionService.lock();
        localStorage.clear();
        sessionStorage.clear();

        if (globalThis.crypto && globalThis.crypto.subtle) {
            mockKey = await globalThis.crypto.subtle.generateKey(
                { name: 'AES-GCM', length: 256 },
                true,
                ['encrypt', 'decrypt']
            );
        } else {
            throw new Error('Web Crypto API not available');
        }
    });

    it('should encrypt transaction payload before calling setDoc', async () => {
        // Unlock space
        await encryptionService.setSpaceKey('space-1', mockKey);

        const mockTransaction: any = {
            id: 'txn-1',
            amount: 100,
            date: '2023-01-01',
            type: 'expense',
            description: 'Top secret transaction',
            category: 'Food',
            walletId: 'wallet-1',
            spaceId: 'space-1'
        };

        // Call the adapter
        await adapter.saveTransaction(mockTransaction);

        // Verify setDoc was called correctly
        expect(setDoc).toHaveBeenCalledOnce();

        // The first argument to setDoc is the document reference, the second is the data
        const callArgs = (setDoc as any).mock.calls[0];
        const payloadToFirebase: any = callArgs[1];

        // Ensure sensitive fields are GONE
        expect(payloadToFirebase).not.toHaveProperty('amount');
        expect(payloadToFirebase).not.toHaveProperty('description');
        expect(payloadToFirebase).not.toHaveProperty('category');

        // Ensure encryption envelope is PRESENT
        expect(payloadToFirebase).toHaveProperty('id', 'txn-1');
        expect(payloadToFirebase).toHaveProperty('spaceId', 'space-1');
        expect(payloadToFirebase).toHaveProperty('_encrypted', true);
        expect(payloadToFirebase).toHaveProperty('_iv');
        expect(payloadToFirebase).toHaveProperty('_data');

        // Assert the _data is not the original description string length exactly, and is a string
        expect(typeof payloadToFirebase._data).toBe('string');
        expect(payloadToFirebase._data.length).toBeGreaterThan(0);
        expect(payloadToFirebase._data).not.toContain('Top secret transaction');
    });

    it('should throw an error and PREVENT save if encryption key is missing', async () => {
        // Space is NOT unlocked (lock() was called in beforeEach)
        expect(encryptionService.isSpaceUnlocked('space-1')).toBe(false);

        const mockTransaction: any = {
            id: 'txn-1',
            amount: 100,
            date: '2023-01-01',
            type: 'expense',
            description: 'Top secret transaction',
            category: 'Food',
            walletId: 'wallet-1',
            spaceId: 'space-1'
        };

        // Should reject immediately when trying to save
        await expect(adapter.saveTransaction(mockTransaction)).rejects.toThrow(
            'Security Error: Encryption key missing for space space-1. Cannot save data safely.'
        );

        // Verify NO DATA was sent to Firebase
        expect(setDoc).not.toHaveBeenCalled();
    });

    it('should encrypt payload before calling updateDoc', async () => {
        await encryptionService.setSpaceKey('space-1', mockKey);

        const mockTransaction: any = {
            id: 'txn-1',
            amount: 100,
            date: '2023-01-01',
            type: 'expense',
            description: 'Top secret transaction updated',
            category: 'Food',
            walletId: 'wallet-1',
            spaceId: 'space-1'
        };

        await adapter.updateTransaction(mockTransaction);

        expect(updateDoc).toHaveBeenCalledOnce();
        const callArgs = (updateDoc as any).mock.calls[0];
        const payloadToFirebase: any = callArgs[1];

        // Should be encrypted
        expect(payloadToFirebase._encrypted).toBe(true);
        expect(payloadToFirebase._data).toBeDefined();
        expect(payloadToFirebase).not.toHaveProperty('description');
    });
});
