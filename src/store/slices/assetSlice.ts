import type { StateCreator } from 'zustand';
import type { Asset } from '../../types';
import { StorageFactory } from '../../services/storage';
import type { StorageMode, StorageAdapter } from '../../services/storage/StorageAdapter';

export interface AssetSlice {
    assets: Asset[];
    addAsset: (asset: Asset) => void;
    removeAsset: (id: string) => void;
    updateAsset: (asset: Asset) => void;
}

// Dependencies expected from the main store
interface StoreDependencies {
    assets: Asset[];
    getSpaceStorageMode: (spaceId: string) => StorageMode;
}

export const createAssetSlice: StateCreator<
    StoreDependencies & AssetSlice,
    [['zustand/persist', unknown]],
    [],
    AssetSlice
> = (set, get) => ({
    assets: [],

    addAsset: (a) => {
        set((state) => ({ assets: [...state.assets, a] }));
        StorageFactory.getAdapter(get().getSpaceStorageMode(a.spaceId)).then((adapter: StorageAdapter) => {
            adapter.switchSpace?.(a.spaceId);
            adapter.saveAsset(a).catch(e => console.error('Failed to save asset', e));
        }).catch(e => console.error('Failed to get adapter', e));
    },

    removeAsset: (id) => {
        const asset = get().assets.find(a => a.id === id);
        set((state) => ({ assets: state.assets.filter((a) => a.id !== id) }));
        if (asset) {
            StorageFactory.getAdapter(get().getSpaceStorageMode(asset.spaceId)).then((adapter: StorageAdapter) => {
                adapter.switchSpace?.(asset.spaceId);
                adapter.deleteAsset(id).catch(e => console.error('Failed to delete asset', e));
            }).catch(e => console.error('Failed to get adapter', e));
        }
    },

    updateAsset: (a) => {
        set((state) => ({
            assets: state.assets.map((asset) => (asset.id === a.id ? a : asset)),
        }));
        StorageFactory.getAdapter(get().getSpaceStorageMode(a.spaceId)).then((adapter: StorageAdapter) => {
            adapter.switchSpace?.(a.spaceId);
            adapter.updateAsset(a).catch(e => console.error('Failed to update asset', e));
        }).catch(e => console.error('Failed to get adapter', e));
    },
});
