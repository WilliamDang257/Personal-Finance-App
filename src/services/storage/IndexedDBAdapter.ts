import type { StorageAdapter, AppData } from './StorageAdapter';
import type { Transaction, Asset, Budget, AppSettings, Reminder, Gathering } from '../../types';
import { EncryptionService } from '../security/EncryptionService';

export class IndexedDBAdapter implements StorageAdapter {
    private readonly DB_NAME = 'personal-finance-db';
    private readonly DB_VERSION = 1;
    private readonly STORES = {
        TRANSACTIONS: 'transactions',
        ASSETS: 'assets',
        BUDGETS: 'budgets',
        REMINDERS: 'reminders',
        SETTINGS: 'settings',
        GATHERINGS: 'gatherings'
    };
    private db: IDBDatabase | null = null;
    private ready = false;

    constructor() { }

    // ===== Lifecycle =====

    async initialize(): Promise<void> {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.DB_NAME, this.DB_VERSION);

            request.onerror = () => {
                console.error('IndexedDB error:', request.error);
                reject(request.error);
            };

            request.onsuccess = async () => {
                this.db = request.result;
                this.ready = true;

                // Check if we need migration
                try {
                    await this.checkAndMigrate();
                } catch (e) {
                    console.error("Migration failed", e);
                }

                resolve();
            };

            request.onupgradeneeded = (event) => {
                const db = (event.target as IDBOpenDBRequest).result;

                // Create stores
                if (!db.objectStoreNames.contains(this.STORES.TRANSACTIONS)) {
                    db.createObjectStore(this.STORES.TRANSACTIONS, { keyPath: 'id' });
                }
                if (!db.objectStoreNames.contains(this.STORES.ASSETS)) {
                    db.createObjectStore(this.STORES.ASSETS, { keyPath: 'id' });
                }
                if (!db.objectStoreNames.contains(this.STORES.BUDGETS)) {
                    db.createObjectStore(this.STORES.BUDGETS, { keyPath: 'id' });
                }
                if (!db.objectStoreNames.contains(this.STORES.REMINDERS)) {
                    db.createObjectStore(this.STORES.REMINDERS, { keyPath: 'id' });
                }
                if (!db.objectStoreNames.contains(this.STORES.SETTINGS)) {
                    // Singleton settings, we'll use a fixed key 'app-settings'
                    db.createObjectStore(this.STORES.SETTINGS, { keyPath: 'id' });
                }
                if (!db.objectStoreNames.contains(this.STORES.GATHERINGS)) {
                    db.createObjectStore(this.STORES.GATHERINGS, { keyPath: 'id' });
                }
            };
        });
    }

    private async checkAndMigrate(): Promise<void> {
        // Check if DB is empty
        const count = await this.count(this.STORES.TRANSACTIONS);
        if (count > 0) return; // Already has data

        // Check LocalStorage
        const lsData = localStorage.getItem('personal-finance-app-v2');
        if (!lsData) return;

        console.log("Migrating data from LocalStorage to IndexedDB...");

        try {
            const data = JSON.parse(lsData) as AppData;

            // We use the internal put methods which handle encryption if needed.
            // But wait, data in LS is ALREADY encrypted if encryption was on.
            // If we use 'put', we might double encrypt or mess up if we don't allow raw import.
            // Actually, if we use 'put', it calls 'encryptItem'.
            // If the item from LS is already encrypted (has _encrypted: true), we should probably store it AS IS.
            // My encryptItem logic checks if (!encryption.isUnlocked()) return item.
            // But if it IS unlocked, it re-encrypts.
            // We should check if item is already encrypted.

            // Let's make sure we handle "already encrypted" items in put/encryptItem.

            // Bulk save
            if (data.transactions) await Promise.all(data.transactions.map(t => this.put(this.STORES.TRANSACTIONS, t)));
            if (data.assets) await Promise.all(data.assets.map(a => this.put(this.STORES.ASSETS, a)));
            if (data.budgets) await Promise.all(data.budgets.map(b => this.put(this.STORES.BUDGETS, b)));
            if (data.reminders) await Promise.all(data.reminders.map(r => this.put(this.STORES.REMINDERS, r)));
            if (data.gatherings) await Promise.all(data.gatherings.map(g => this.put(this.STORES.GATHERINGS, g)));

            if (data.settings) {
                // Settings in LS might have encryptedApiKeys. 
                // put logic for settings handles API keys specifically. 
                // We should pass it through saveSettings logic? 
                // saveSettings expects AppSettings object.
                // data.settings IS AppSettings (roughly).
                await this.saveSettings(data.settings);
            }

            console.log("Migration complete.");
            // Optional: Backup or clear LS?
            // keeping it for safety for now.
        } catch (e) {
            console.error("Error parsing LocalStorage data for migration", e);
        }
    }

    private async count(storeName: string): Promise<number> {
        return new Promise((resolve, reject) => {
            if (!this.db) return resolve(0); // Should not happen if called after init
            const transaction = this.db.transaction(storeName, 'readonly');
            const store = transaction.objectStore(storeName);
            const request = store.count();

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    isReady(): boolean {
        return this.ready && !!this.db;
    }

    async disconnect(): Promise<void> {
        if (this.db) {
            this.db.close();
            this.db = null;
            this.ready = false;
        }
    }

    // ===== Transactions =====

    async getTransactions(options?: { limit?: number; offset?: number }): Promise<Transaction[]> {
        return this.getAll<Transaction>(this.STORES.TRANSACTIONS, options);
    }

    async getTransaction(id: string): Promise<Transaction | null> {
        return this.get<Transaction>(this.STORES.TRANSACTIONS, id);
    }

    async saveTransaction(transaction: Transaction): Promise<void> {
        return this.put(this.STORES.TRANSACTIONS, transaction);
    }

    async updateTransaction(transaction: Transaction): Promise<void> {
        return this.put(this.STORES.TRANSACTIONS, transaction);
    }

    async deleteTransaction(id: string): Promise<void> {
        return this.delete(this.STORES.TRANSACTIONS, id);
    }

    // ===== Assets =====

    async getAssets(): Promise<Asset[]> {
        return this.getAll<Asset>(this.STORES.ASSETS);
    }

    async getAsset(id: string): Promise<Asset | null> {
        return this.get<Asset>(this.STORES.ASSETS, id);
    }

    async saveAsset(asset: Asset): Promise<void> {
        return this.put(this.STORES.ASSETS, asset);
    }

    async updateAsset(asset: Asset): Promise<void> {
        return this.put(this.STORES.ASSETS, asset);
    }

    async deleteAsset(id: string): Promise<void> {
        return this.delete(this.STORES.ASSETS, id);
    }

    // ===== Budgets =====

    async getBudgets(): Promise<Budget[]> {
        return this.getAll<Budget>(this.STORES.BUDGETS);
    }

    async getBudget(id: string): Promise<Budget | null> {
        return this.get<Budget>(this.STORES.BUDGETS, id);
    }

    async saveBudget(budget: Budget): Promise<void> {
        return this.put(this.STORES.BUDGETS, budget);
    }

    async updateBudget(budget: Budget): Promise<void> {
        return this.put(this.STORES.BUDGETS, budget);
    }

    async deleteBudget(id: string): Promise<void> {
        return this.delete(this.STORES.BUDGETS, id);
    }

    // ===== Reminders =====

    async getReminders(): Promise<Reminder[]> {
        return this.getAll<Reminder>(this.STORES.REMINDERS);
    }

    async saveReminder(reminder: Reminder): Promise<void> {
        return this.put(this.STORES.REMINDERS, reminder);
    }

    async deleteReminder(id: string): Promise<void> {
        return this.delete(this.STORES.REMINDERS, id);
    }

    // ===== Settings =====

    async getSettings(): Promise<AppSettings | null> {
        const wrapper = await this.get<{ id: string, data: AppSettings }>(this.STORES.SETTINGS, 'app-settings');
        if (!wrapper) return null;

        let settings = wrapper.data;

        // Decrypt API keys if needed (same logic as LocalStorage)
        if (settings.encryptedApiKeys && EncryptionService.getInstance().isUnlocked()) {
            try {
                const json = await EncryptionService.getInstance().decrypt(settings.encryptedApiKeys);
                const apiKeys = JSON.parse(json);
                settings = { ...settings, geminiApiKeys: apiKeys };
            } catch (e) {
                console.error("Failed to decrypt API keys", e);
            }
        }
        return settings;
    }

    async saveSettings(settings: AppSettings): Promise<void> {
        // Handle API key encryption
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const payload: Record<string, any> = { ...settings };
        const encryption = EncryptionService.getInstance();

        if (settings.geminiApiKeys && settings.geminiApiKeys.length > 0 && encryption.isUnlocked()) {
            try {
                const json = JSON.stringify(settings.geminiApiKeys);
                const encrypted = await encryption.encrypt(json);
                payload.encryptedApiKeys = encrypted;
                delete payload.geminiApiKeys;
            } catch (e) {
                console.error("Failed to encrypt API keys", e);
                delete payload.geminiApiKeys;
            }
        } else if (settings.geminiApiKeys) {
            // If locked or keys present but loop didn't run? 
            // Logic: if not unlocked, we shouldn't save keys in plain text if we want security.
            delete payload.geminiApiKeys;
        }

        // We wrap settings in an object with a fixed ID
        await this.put(this.STORES.SETTINGS, { id: 'app-settings', data: payload as AppSettings });
    }

    // ===== Gatherings =====

    async getGatherings(): Promise<Gathering[]> {
        return this.getAll<Gathering>(this.STORES.GATHERINGS);
    }

    async saveGathering(gathering: Gathering): Promise<void> {
        return this.put(this.STORES.GATHERINGS, gathering);
    }

    async updateGathering(gathering: Gathering): Promise<void> {
        return this.put(this.STORES.GATHERINGS, gathering);
    }

    async deleteGathering(id: string): Promise<void> {
        return this.delete(this.STORES.GATHERINGS, id);
    }

    // ===== Sync Management =====

    async getLastSyncTime(): Promise<Date | null> {
        return null; // Not implemented for local-only IDB yet
    }

    async syncNow(): Promise<void> {
        // No-op
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    onDataChanged(callback: () => void): () => void {
        // IndexedDB doesn't have built-in cross-tab events like localStorage.
        // We could use BroadcastChannel for correct multi-tab support.
        const channel = new BroadcastChannel('idb_updates');
        channel.onmessage = () => {
            callback();
        };

        // When we save, we should post message.
        // I need to update my put/delete methods to post message.

        return () => channel.close();
    }

    // ===== Private Helpers with Encryption =====

    private async getAll<T>(storeName: string, options?: { limit?: number; offset?: number }): Promise<T[]> {
        return new Promise((resolve, reject) => {
            if (!this.db) return reject('DB not initialized');
            const transaction = this.db.transaction(storeName, 'readonly');
            const store = transaction.objectStore(storeName);

            // If no options, use getAll for speed
            if (!options?.limit && !options?.offset) {
                const request = store.getAll();
                request.onsuccess = async () => {
                    const items = request.result || [];
                    const decrypted = await Promise.all(items.map(item => this.decryptItem<T>(item)));
                    resolve(decrypted);
                };
                request.onerror = () => reject(request.error);
                return;
            }

            const items: any[] = [];
            let hasAdvanced = false;
            let count = 0;
            const request = store.openCursor();

            request.onsuccess = async (event) => {
                const cursor = (event.target as IDBRequest).result as IDBCursorWithValue;
                if (cursor) {
                    if (options.offset && options.offset > 0 && !hasAdvanced) {
                        hasAdvanced = true;
                        cursor.advance(options.offset);
                        return;
                    }

                    items.push(cursor.value);
                    count++;

                    if (options.limit && count >= options.limit) {
                        // We have enough items
                        const decrypted = await Promise.all(items.map(item => this.decryptItem<T>(item)));
                        resolve(decrypted);
                    } else {
                        cursor.continue();
                    }
                } else {
                    // End of cursor
                    const decrypted = await Promise.all(items.map(item => this.decryptItem<T>(item)));
                    resolve(decrypted);
                }
            };
            request.onerror = () => reject(request.error);
        });
    }

    private async get<T>(storeName: string, key: string): Promise<T | null> {
        return new Promise((resolve, reject) => {
            if (!this.db) return reject('DB not initialized');
            const transaction = this.db.transaction(storeName, 'readonly');
            const store = transaction.objectStore(storeName);
            const request = store.get(key);

            request.onsuccess = async () => {
                const item = request.result;
                if (!item) resolve(null);
                else resolve(await this.decryptItem<T>(item));
            };
            request.onerror = () => reject(request.error);
        });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    private async put(storeName: string, item: any): Promise<void> {
        const encrypted = await this.encryptItem(item);
        return new Promise((resolve, reject) => {
            if (!this.db) return reject('DB not initialized');
            const transaction = this.db.transaction(storeName, 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.put(encrypted);

            request.onsuccess = () => {
                // Notify other tabs
                const channel = new BroadcastChannel('idb_updates');
                channel.postMessage({ type: 'update', store: storeName });
                channel.close();
                resolve();
            };
            request.onerror = () => reject(request.error);
        });
    }

    private async delete(storeName: string, key: string): Promise<void> {
        return new Promise((resolve, reject) => {
            if (!this.db) return reject('DB not initialized');
            const transaction = this.db.transaction(storeName, 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.delete(key);

            request.onsuccess = () => {
                const channel = new BroadcastChannel('idb_updates');
                channel.postMessage({ type: 'delete', store: storeName });
                channel.close();
                resolve();
            };
            request.onerror = () => reject(request.error);
        });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    private async encryptItem(item: any): Promise<any> {
        if (item._encrypted) return item; // Already encrypted

        const encryption = EncryptionService.getInstance();
        if (!encryption.isUnlocked()) return item;
        // If encryption enabled? Logic should match LS
        // We need to check if enabled.
        if (!encryption.isEncryptionEnabled()) return item;

        try {
            const clean = JSON.parse(JSON.stringify(item));
            // We shouldn't encrypt the ID so we can query it?
            // IndexedDB keyPath is 'id'. If we encrypt everything into a blob, we can't key it easily unless we keep ID separate.
            // Let's keep ID top level and encrypt the rest in _data.

            const { id, ...rest } = clean;

            const json = JSON.stringify(rest);
            const encrypted = await encryption.encrypt(json); // Returns iv:ciphertext

            const [iv, ciphertext] = encrypted.split(':');

            return {
                id,
                _encrypted: true,
                _iv: iv,
                _data: ciphertext,
                updatedAt: item.updatedAt || new Date().toISOString()
            };
        } catch (e) {
            console.error("Encryption failed", e);
            throw e;
        }
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    private async decryptItem<T>(item: any): Promise<T> {
        if (!item || !item._encrypted) return item as T;

        const encryption = EncryptionService.getInstance();
        if (!encryption.isUnlocked()) {
            // Return masked data
            return {
                ...item,
                description: '🔒 Encrypted',
                name: '🔒 Encrypted',
                amount: 0,
            } as unknown as T;
        }

        try {
            const json = await encryption.decrypt(`${item._iv}:${item._data}`);
            const data = JSON.parse(json);
            return { ...data, id: item.id };
        } catch (e) {
            console.error("Decryption failed", e);
            return item as T;
        }
    }

    // Helper to get device ID if needed (similar to LS)
    getDeviceId(): string {
        // Can stick use localStorage for this tiny stable ID
        let id = localStorage.getItem('device-id');
        if (!id) {
            id = crypto.randomUUID();
            localStorage.setItem('device-id', id);
        }
        return id;
    }
}
