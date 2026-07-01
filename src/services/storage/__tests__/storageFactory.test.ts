import { describe, it, expect, vi, beforeEach } from 'vitest';

// We need to mock the adapter constructors BEFORE importing StorageFactory
// Use class-based mocks so `new LocalStorageAdapter()` and `new FirebaseAdapter()` work

vi.mock('../LocalStorageAdapter', () => {
    return {
        LocalStorageAdapter: class MockLocalStorageAdapter {
            _type = 'local';
            initialize = vi.fn().mockResolvedValue(undefined);
            isReady = vi.fn().mockReturnValue(true);
            disconnect = vi.fn().mockResolvedValue(undefined);
        },
    };
});

vi.mock('../FirebaseAdapter', () => {
    return {
        FirebaseAdapter: class MockFirebaseAdapter {
            _type = 'firebase';
            initialize = vi.fn().mockResolvedValue(undefined);
            isReady = vi.fn().mockReturnValue(true);
            disconnect = vi.fn().mockResolvedValue(undefined);
        },
    };
});

// Import AFTER mocking
import { StorageFactory } from '../storageFactory';

describe('StorageFactory', () => {
    beforeEach(async () => {
        await StorageFactory.reset();
    });

    it('returns a local adapter for mode "local"', async () => {
        const adapter = await StorageFactory.getAdapter('local');
        expect(adapter).toBeDefined();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((adapter as any)._type).toBe('local');
    });

    it('returns a firebase adapter for mode "firebase"', async () => {
        const adapter = await StorageFactory.getAdapter('firebase');
        expect(adapter).toBeDefined();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((adapter as any)._type).toBe('firebase');
    });

    it('returns a firebase adapter for mode "cloud"', async () => {
        const adapter = await StorageFactory.getAdapter('cloud');
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((adapter as any)._type).toBe('firebase');
    });

    it('falls back to local adapter for unknown mode', async () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const adapter = await StorageFactory.getAdapter('unknown-mode' as any);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((adapter as any)._type).toBe('local');
    });

    it('defaults to local when no mode specified', async () => {
        const adapter = await StorageFactory.getAdapter();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((adapter as any)._type).toBe('local');
    });

    it('returns the same instance for the same mode (singleton)', async () => {
        const adapter1 = await StorageFactory.getAdapter('local');
        const adapter2 = await StorageFactory.getAdapter('local');
        expect(adapter1).toBe(adapter2);
    });

    it('returns different instances for different modes', async () => {
        const local = await StorageFactory.getAdapter('local');
        const firebase = await StorageFactory.getAdapter('firebase');
        expect(local).not.toBe(firebase);
    });

    it('creates new instances after reset()', async () => {
        const before = await StorageFactory.getAdapter('local');
        await StorageFactory.reset();
        const after = await StorageFactory.getAdapter('local');
        expect(before).not.toBe(after);
    });
});
