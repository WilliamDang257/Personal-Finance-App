/**
 * Storage Factory
 * 
 * Manages the creation and retrieval of storage adapters based on the selected mode.
 * Implements the Singleton pattern to ensure only one adapter is active at a time.
 */

import type { StorageAdapter, StorageMode } from './StorageAdapter';
// import { LocalStorageAdapter } from './LocalStorageAdapter';
import { IndexedDBAdapter } from './IndexedDBAdapter';
import { FirebaseAdapter } from './FirebaseAdapter';

export class StorageFactory {
    private static adapters: Map<StorageMode, StorageAdapter> = new Map();

    /**
     * Get the current storage adapter instance.
     * Creates it if it doesn't exist.
     */
    static async getAdapter(mode: StorageMode = 'local'): Promise<StorageAdapter> {
        if (!this.adapters.has(mode)) {
            const adapter = this.createAdapter(mode);
            await adapter.initialize();
            this.adapters.set(mode, adapter);
        }
        return this.adapters.get(mode)!;
    }

    private static createAdapter(mode: StorageMode | string): StorageAdapter {
        switch (mode) {
            case 'local':
                return new IndexedDBAdapter();
            case 'firebase':
            case 'cloud':
                return new FirebaseAdapter();
            default:
                console.warn(`Unknown storage mode: ${mode}, falling back to local`);
                return new IndexedDBAdapter();
        }
    }

    /**
     * Force reset the adapter (useful when settings change)
     */
    static async reset(): Promise<void> {
        this.adapters.clear();
    }
}
