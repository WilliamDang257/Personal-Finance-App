/**
 * Local Storage Adapter
 * 
 * Stores all data in browser's localStorage.
 * Features:
 * - Offline-first (always available)
 * - Cross-tab sync (storage events)
 * - Device ID tracking
 * - No network required
 */

import type { StorageAdapter, AppData } from './StorageAdapter';
import type { Transaction, Asset, Budget, AppSettings, Reminder, Gathering } from '../../types';
import { EncryptionService } from '../security/EncryptionService';

export class LocalStorageAdapter implements StorageAdapter {
    private readonly STORAGE_KEY = 'personal-finance-app-v2';
    private readonly DEVICE_ID_KEY = 'device-id';
    private deviceId: string;
    private ready = false;

    constructor() {
        this.deviceId = this.getOrCreateDeviceId();
    }

    // ===== Lifecycle =====

    async initialize(): Promise<void> {
        if (!this.isLocalStorageAvailable()) {
            throw new Error('localStorage is not available in this browser');
        }
        this.ready = true;
    }

    isReady(): boolean {
        return this.ready && this.isLocalStorageAvailable();
    }

    async disconnect(): Promise<void> {
        // Nothing to disconnect for localStorage
        this.ready = false;
    }

    // ===== Transactions =====

    async getTransactions(): Promise<Transaction[]> {
        const data = await this.loadData();
        return Promise.all((data.transactions || []).map(t => this.decryptItem<Transaction>(t)));
    }

    async getTransaction(id: string): Promise<Transaction | null> {
        const data = await this.loadData();
        const item = (data.transactions || []).find(t => t.id === id);
        return item ? this.decryptItem<Transaction>(item) : null;
    }

    async saveTransaction(transaction: Transaction): Promise<void> {
        const data = await this.loadData();
        const encrypted = await this.encryptItem(transaction);
        data.transactions = data.transactions || [];
        data.transactions.push(encrypted);
        await this.saveData({ transactions: data.transactions });
    }

    async updateTransaction(transaction: Transaction): Promise<void> {
        const data = await this.loadData();
        const list = data.transactions || [];
        const index = list.findIndex(t => t.id === transaction.id);

        if (index === -1) {
            throw new Error(`Transaction ${transaction.id} not found`);
        }

        list[index] = await this.encryptItem(transaction);
        await this.saveData({ transactions: list });
    }

    async deleteTransaction(id: string): Promise<void> {
        const data = await this.loadData();
        const filtered = (data.transactions || []).filter(t => t.id !== id);
        await this.saveData({ transactions: filtered });
    }

    // ===== Assets =====

    async getAssets(): Promise<Asset[]> {
        const data = await this.loadData();
        return Promise.all((data.assets || []).map(a => this.decryptItem<Asset>(a)));
    }

    async getAsset(id: string): Promise<Asset | null> {
        const data = await this.loadData();
        const item = (data.assets || []).find(a => a.id === id);
        return item ? this.decryptItem<Asset>(item) : null;
    }

    async saveAsset(asset: Asset): Promise<void> {
        const data = await this.loadData();
        const encrypted = await this.encryptItem(asset);
        data.assets = data.assets || [];
        data.assets.push(encrypted);
        await this.saveData({ assets: data.assets });
    }

    async updateAsset(asset: Asset): Promise<void> {
        const data = await this.loadData();
        const list = data.assets || [];
        const index = list.findIndex(a => a.id === asset.id);

        if (index === -1) {
            throw new Error(`Asset ${asset.id} not found`);
        }

        list[index] = await this.encryptItem(asset);
        await this.saveData({ assets: list });
    }

    async deleteAsset(id: string): Promise<void> {
        const data = await this.loadData();
        const filtered = (data.assets || []).filter(a => a.id !== id);
        await this.saveData({ assets: filtered });
    }

    // ===== Budgets =====

    async getBudgets(): Promise<Budget[]> {
        const data = await this.loadData();
        return Promise.all((data.budgets || []).map(b => this.decryptItem<Budget>(b)));
    }

    async getBudget(id: string): Promise<Budget | null> {
        const data = await this.loadData();
        const item = (data.budgets || []).find(b => b.id === id);
        return item ? this.decryptItem<Budget>(item) : null;
    }

    async saveBudget(budget: Budget): Promise<void> {
        const data = await this.loadData();
        const encrypted = await this.encryptItem(budget);
        data.budgets = data.budgets || [];
        data.budgets.push(encrypted);
        await this.saveData({ budgets: data.budgets });
    }

    async updateBudget(budget: Budget): Promise<void> {
        const data = await this.loadData();
        const list = data.budgets || [];
        const index = list.findIndex(b => b.id === budget.id);

        if (index === -1) {
            throw new Error(`Budget ${budget.id} not found`);
        }

        list[index] = await this.encryptItem(budget);
        await this.saveData({ budgets: list });
    }

    async deleteBudget(id: string): Promise<void> {
        const data = await this.loadData();
        const filtered = (data.budgets || []).filter(b => b.id !== id);
        await this.saveData({ budgets: filtered });
    }

    // ===== Settings =====

    async getSettings(): Promise<AppSettings | null> {
        const data = await this.loadData();
        let settings = data.settings;
        if (!settings) return null;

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
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const payload: Record<string, any> = { ...settings };

        if (settings.geminiApiKeys && settings.geminiApiKeys.length > 0 && EncryptionService.getInstance().isUnlocked()) {
            try {
                const json = JSON.stringify(settings.geminiApiKeys);
                const encrypted = await EncryptionService.getInstance().encrypt(json);
                payload.encryptedApiKeys = encrypted;
                delete payload.geminiApiKeys;
            } catch (e) {
                console.error("Failed to encrypt API keys", e);
                delete payload.geminiApiKeys;
            }
        } else if (settings.geminiApiKeys) {
            // If locked or keys present but loop didn't run? 
            // Logic: if not unlocked, we shouldn't save keys in plain text if we want security.
            // But if we are just saving other settings?
            // If existing keys are encrypted, they are in `settings.encryptedApiKeys` (passed through).
            // If `settings` comes from state, it might have plain `geminiApiKeys`.
            // We should delete plain keys if we can't encrypt them.
            delete payload.geminiApiKeys;
        }

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await this.saveData({ settings: payload as any });
    }

    // ===== Reminders =====

    async getReminders(): Promise<Reminder[]> {
        const data = await this.loadData();
        return Promise.all((data.reminders || []).map(r => this.decryptItem<Reminder>(r)));
    }

    async saveReminder(reminder: Reminder): Promise<void> {
        const data = await this.loadData();
        const encrypted = await this.encryptItem(reminder);

        data.reminders = data.reminders || [];
        const index = data.reminders.findIndex(r => r.id === reminder.id);

        if (index >= 0) {
            data.reminders[index] = encrypted;
        } else {
            data.reminders.push(encrypted);
        }

        await this.saveData({ reminders: data.reminders });
    }

    async deleteReminder(id: string): Promise<void> {
        const data = await this.loadData();
        const filtered = (data.reminders || []).filter(r => r.id !== id);
        await this.saveData({ reminders: filtered });
    }

    // ===== Gatherings =====

    async getGatherings(): Promise<Gathering[]> {
        const data = await this.loadData();
        return Promise.all((data.gatherings || []).map(g => this.decryptItem<Gathering>(g)));
    }

    async saveGathering(gathering: Gathering): Promise<void> {
        const data = await this.loadData();
        const encrypted = await this.encryptItem(gathering);

        data.gatherings = data.gatherings || [];
        const index = data.gatherings.findIndex(g => g.id === gathering.id);

        if (index >= 0) {
            data.gatherings[index] = encrypted;
        } else {
            data.gatherings.push(encrypted);
        }

        await this.saveData({ gatherings: data.gatherings });
    }

    async updateGathering(gathering: Gathering): Promise<void> {
        return this.saveGathering(gathering);
    }

    async deleteGathering(id: string): Promise<void> {
        const data = await this.loadData();
        const filtered = (data.gatherings || []).filter(g => g.id !== id);
        await this.saveData({ gatherings: filtered });
    }

    // ===== Sync Management =====

    async getLastSyncTime(): Promise<Date | null> {
        // Local storage doesn't sync, return null
        return null;
    }

    async syncNow(): Promise<void> {
        // No-op for local storage
    }

    onDataChanged(callback: () => void): () => void {
        // Listen for storage events (cross-tab sync)
        const handler = (e: StorageEvent) => {
            if (e.key === this.STORAGE_KEY && e.oldValue !== e.newValue) {
                callback();
            }
        };

        window.addEventListener('storage', handler);

        // Return unsubscribe function
        return () => window.removeEventListener('storage', handler);
    }

    // ===== Private Helper Methods =====

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    private async encryptItem(item: any): Promise<any> {
        const encryption = EncryptionService.getInstance();
        if (!encryption.isUnlocked()) throw new Error("Cannot save data while locked");

        const clean = JSON.parse(JSON.stringify(item));
        const json = JSON.stringify(clean);
        const encrypted = await encryption.encrypt(json); // Returns iv:ciphertext

        const [iv, ciphertext] = encrypted.split(':');

        return {
            id: item.id,
            _encrypted: true,
            _iv: iv,
            _data: ciphertext,
            updatedAt: item.updatedAt || new Date().toISOString()
        };
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    private async decryptItem<T>(item: any): Promise<T> {
        if (!item || !item._encrypted) return item as T;

        const encryption = EncryptionService.getInstance();
        if (!encryption.isUnlocked()) {
            return {
                ...item,
                description: '🔒 Encrypted',
                name: '🔒 Encrypted',
                amount: 0,
            } as unknown as T;
        }

        try {
            const json = await encryption.decrypt(`${item._iv}:${item._data}`);
            return { ...JSON.parse(json), id: item.id };
        } catch (e) {
            console.error("Decryption failed", e);
            return item as T;
        }
    }

    private async loadData(): Promise<AppData> {
        const json = localStorage.getItem(this.STORAGE_KEY);
        if (!json) return this.getDefaultData();

        try {
            const parsed = JSON.parse(json) as AppData;
            const data = this.migrateData(parsed);

            // Update Encryption Config
            if (data.settings?.security?.enabled) {
                EncryptionService.getInstance().setEncryptionEnabled(true);
            } else {
                EncryptionService.getInstance().setEncryptionEnabled(false);
            }

            // Decrypt Lists
            data.transactions = await Promise.all(data.transactions.map(t => this.decryptPayload<Transaction>(t)));
            data.assets = await Promise.all(data.assets.map(a => this.decryptPayload<Asset>(a)));
            data.budgets = await Promise.all(data.budgets.map(b => this.decryptPayload<Budget>(b)));
            data.reminders = await Promise.all(data.reminders.map(r => this.decryptPayload<Reminder>(r)));
            data.gatherings = await Promise.all((data.gatherings || []).map(g => this.decryptPayload<Gathering>(g)));

            // Decrypt API keys
            if (data.settings && data.settings.encryptedApiKeys && EncryptionService.getInstance().isUnlocked()) {
                try {
                    const apiKeysString = await EncryptionService.getInstance().decrypt(data.settings.encryptedApiKeys);
                    const apiKeys = JSON.parse(apiKeysString);
                    // Ensure full object spread to satisfy types
                    const currentSettings = data.settings;
                    data.settings = { ...currentSettings, geminiApiKeys: apiKeys };
                } catch (e) {
                    console.error("Failed to decrypt settings API keys", e);
                }
            }

            return data;
        } catch (e) {
            console.error('Failed to parse localStorage data', e);
            return this.getDefaultData();
        }
    }

    /**
     * Save data to localStorage
     */
    private async saveData(data: Partial<AppData>): Promise<void> {
        const current = await this.loadData();
        const newState: AppData = { ...current, ...data };

        // Update encryption policy based on new settings
        const settingSecurity = newState.settings?.security;
        if (settingSecurity?.enabled !== undefined) {
            EncryptionService.getInstance().setEncryptionEnabled(settingSecurity.enabled);
        }

        const encryption = EncryptionService.getInstance();
        if (encryption.isEncryptionEnabled() && !encryption.isUnlocked()) {
            console.error("Cannot save data: Encryption is enabled but session is locked. Aborting to prevent data corruption.");
            return;
        }

        // Encrypt Lists
        // We map each item through encryptPayload
        const transactions = await Promise.all(newState.transactions.map((t: Transaction) => this.encryptPayload(t.id, t)));
        const assets = await Promise.all(newState.assets.map((a: Asset) => this.encryptPayload(a.id, a)));
        const budgets = await Promise.all(newState.budgets.map((b: Budget) => this.encryptPayload(b.id, b)));
        const reminders = await Promise.all(newState.reminders.map((r: Reminder) => this.encryptPayload(r.id, r)));
        const gatherings = await Promise.all((newState.gatherings || []).map((g: Gathering) => this.encryptPayload(g.id, g)));

        // Encrypt Settings API Keys
        // Create shallow copy to modify
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const settingsCopy = { ...newState.settings } as Record<string, any>;

        if (settingsCopy.geminiApiKeys && settingsCopy.geminiApiKeys.length > 0 &&
            encryption.isEncryptionEnabled() && encryption.isUnlocked()) {
            try {
                // Perform encryption
                const apiKeysJson = JSON.stringify(settingsCopy.geminiApiKeys);
                const encryptedKeys = await encryption.encrypt(apiKeysJson);
                settingsCopy.encryptedApiKeys = encryptedKeys;
                delete settingsCopy.geminiApiKeys;
            } catch (e) {
                console.error("Failed to encrypt settings API keys", e);
            }
        }
        else if (settingsCopy.geminiApiKeys && encryption.isEncryptionEnabled() && !encryption.isUnlocked()) {
            // Prevent plaintext leak if locked
            delete settingsCopy.geminiApiKeys;
        }

        const finalState = {
            ...newState,
            transactions,
            assets,
            budgets,
            reminders,
            gatherings,
            settings: settingsCopy as AppSettings
        };

        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(finalState));
        window.dispatchEvent(new Event('storage'));
    }

    /**
     * Get empty data structure
     */
    private getEmptyData(): AppData {
        return {
            transactions: [],
            assets: [],
            budgets: [],
            reminders: [],
            gatherings: [],
            settings: null
        };
    }

    /**
     * Check if localStorage is available
     */
    private isLocalStorageAvailable(): boolean {
        try {
            const test = '__storage_test__';
            localStorage.setItem(test, test);
            localStorage.removeItem(test);
            return true;
        } catch {
            return false;
        }
    }

    /**
     * Get or create device ID
     */
    private getOrCreateDeviceId(): string {
        let id = localStorage.getItem(this.DEVICE_ID_KEY);

        if (!id) {
            id = crypto.randomUUID();
            localStorage.setItem(this.DEVICE_ID_KEY, id);
        }

        return id;
    }

    /**
     * Get current device ID
     */
    getDeviceId(): string {
        return this.deviceId;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    private async encryptPayload(id: string, data: any): Promise<any> {
        const encryption = EncryptionService.getInstance();
        if (!encryption.isEncryptionEnabled() || !encryption.isUnlocked()) return data;

        try {
            const json = JSON.stringify(data);
            const encrypted = await encryption.encrypt(json);
            const [iv, ciphertext] = encrypted.split(':');

            return {
                id,
                _encrypted: true,
                _iv: iv,
                _data: ciphertext,
                updatedAt: data.updatedAt
            };
        } catch (e) {
            console.error("Encryption failed", e);
            return data;
        }
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    private async decryptPayload<T>(data: any): Promise<T> {
        if (!data || !data._encrypted) return data as T;

        const encryption = EncryptionService.getInstance();
        if (!encryption.isUnlocked()) {
            return {
                ...data,
                description: '🔒 Encrypted',
                name: '🔒 Encrypted',
                amount: 0
            } as unknown as T;
        }

        try {
            const json = await encryption.decrypt(`${data._iv}:${data._data}`);
            return { ...JSON.parse(json), id: data.id, updatedAt: data.updatedAt };
        } catch (e) {
            console.error("Decryption failed", e);
            return data as T;
        }
    }

    // Help migration
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    private migrateData(data: any): AppData {
        // Basic migration: ensure arrays exist
        if (!data.transactions) data.transactions = [];
        if (!data.assets) data.assets = [];
        if (!data.budgets) data.budgets = [];
        if (!data.reminders) data.reminders = [];
        if (!data.gatherings) data.gatherings = [];
        if (!data.settings) data.settings = {};

        return data as AppData;
    }

    private getDefaultData(): AppData {
        return this.getEmptyData();
    }
}
