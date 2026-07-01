import { describe, it, expect, vi, beforeEach } from 'vitest';
import { create } from 'zustand';
import type { Asset, AppSettings } from '../../types';
import { createAssetSlice, type AssetSlice } from '../slices/assetSlice';
import type { StorageMode } from '../../services/storage/StorageAdapter';

// Mock StorageFactory
const { mockAdapter } = vi.hoisted(() => {
    return {
        mockAdapter: {
            saveAsset: vi.fn().mockResolvedValue(undefined),
            deleteAsset: vi.fn().mockResolvedValue(undefined),
            updateAsset: vi.fn().mockResolvedValue(undefined),
            switchSpace: vi.fn(),
        }
    };
});

vi.mock('../../services/storage', () => ({
    StorageFactory: {
        getAdapter: vi.fn().mockResolvedValue(mockAdapter),
    },
}));

interface TestStore extends AssetSlice {
    settings: AppSettings;
    getSpaceStorageMode: (spaceId: string) => StorageMode;
}

const createTestStore = (initialAssets: Asset[] = []) => {
    return create<TestStore>()((set, get, api) => ({
        settings: {} as AppSettings,
        getSpaceStorageMode: vi.fn().mockReturnValue('local'),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ...(createAssetSlice as any)(set, get, api),
        assets: initialAssets,
    }));
};

const mockAsset: Asset = {
    id: 'asset-1',
    name: 'Cash',
    type: 'cash',
    value: 1000,
    bucket: 'cash',
    spaceId: 'personal',
    lastUpdated: '2025-01-01T00:00:00Z',
};

describe('assetSlice', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('addAsset adds an asset to state and calls storage', async () => {
        const store = createTestStore();

        store.getState().addAsset(mockAsset);

        expect(store.getState().assets).toHaveLength(1);
        expect(store.getState().assets[0]).toEqual(mockAsset);

        // Verification of async storage call might need a small delay or just wait for next tick if strictly async
        // Since we didn't await in the slice (it's void return), we expect it to be called eventually.
        // For testing, we can use setImmediate or just check. 
        // Best practice in these "fire and forget" slices is to ensure the mock was called.
        // However, Promise resolution happens on next tick.
        await new Promise(resolve => setTimeout(resolve, 0));

        expect(mockAdapter.saveAsset).toHaveBeenCalledWith(mockAsset);
    });

    it('removeAsset removes an asset from state and calls storage', async () => {
        const store = createTestStore([mockAsset]);
        expect(store.getState().assets).toHaveLength(1);

        store.getState().removeAsset(mockAsset.id);

        expect(store.getState().assets).toHaveLength(0);

        await new Promise(resolve => setTimeout(resolve, 0));
        expect(mockAdapter.deleteAsset).toHaveBeenCalledWith(mockAsset.id);
    });

    it('updateAsset updates an asset in state and calls storage', async () => {
        const store = createTestStore([mockAsset]);
        const updatedAsset = { ...mockAsset, value: 2000 };

        store.getState().updateAsset(updatedAsset);

        expect(store.getState().assets[0].value).toBe(2000);

        await new Promise(resolve => setTimeout(resolve, 0));
        expect(mockAdapter.updateAsset).toHaveBeenCalledWith(updatedAsset);
    });
});
