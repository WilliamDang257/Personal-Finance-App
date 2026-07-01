/**
 * Firebase Storage Adapter
 * 
 * Stores all data in Firebase Firestore with real-time sync.
 * Features:
 * - Real-time updates across devices
 * - Offline support (IndexedDB cache)
 * - User-scoped data security
 * - Automatic conflict resolution
 */

import {
    collection,
    doc,
    getDoc,
    getDocs,
    setDoc,
    updateDoc,
    deleteDoc,
    onSnapshot,
    serverTimestamp,
    type Unsubscribe,
    type Timestamp
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { auth, db } from '../firebase/firebaseConfig';
import type { StorageAdapter } from './StorageAdapter';
import type { Transaction, Asset, Budget, AppSettings, Reminder, Gathering } from '../../types';
import { ActivityLogService } from '../space/ActivityLogService';
import { EncryptionService } from '../security/EncryptionService';

export class FirebaseAdapter implements StorageAdapter {
    private userId: string | null = null;
    private spaceId: string | null = null;
    private unsubscribers: Unsubscribe[] = [];
    private deviceId: string;
    private ready = false;
    private spaceChangeListeners: Array<(spaceId: string) => void> = [];
    private activityLog = ActivityLogService.getInstance();

    constructor() {
        this.deviceId = this.getOrCreateDeviceId();
    }

    // ===== Space Management =====

    /**
     * Switch to a different space
     */
    switchSpace(spaceId: string): void {
        if (!spaceId) throw new Error('Space ID is required');
        this.spaceId = spaceId;
        // Notify listeners
        this.spaceChangeListeners.forEach(cb => cb(spaceId));
    }

    /**
     * Get current space ID
     */
    getSpaceId(): string | null {
        return this.spaceId;
    }

    /**
     * Subscribe to space changes
     */
    onSpaceChange(callback: (spaceId: string) => void): () => void {
        this.spaceChangeListeners.push(callback);
        return () => {
            const index = this.spaceChangeListeners.indexOf(callback);
            if (index > -1) {
                this.spaceChangeListeners.splice(index, 1);
            }
        };
    }

    /**
     * Get the data path prefix for current context
     */
    private getDataPath(): string {
        if (!this.spaceId) {
            throw new Error('No space selected. Call switchSpace first.');
        }
        return `spaces/${this.spaceId}`;
    }

    /**
     * Encrypt a payload if the session is unlocked
     */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    private async encryptPayload(id: string, data: any): Promise<any> {
        const encryption = EncryptionService.getInstance();

        // We need a spaceId to encrypt. 
        if (!this.spaceId) {
            // Should be rare if we are saving space data
            console.warn("Attempting to save space data without active spaceId");
            return this.cleanData(data);
        }

        // Check if we have a key for this space
        if (!encryption.isSpaceUnlocked(this.spaceId)) {
            // STRICT E2EE ENFORCEMENT for Cloud Spaces
            // We do NOT support plaintext fallback anymore.
            // If the key is missing, we must fail secure.
            console.error(`[Security] No encryption key found for space ${this.spaceId}. Aborting save.`);
            throw new Error(`Security Error: Encryption key missing for space ${this.spaceId}. Cannot save data safely.`);
        }

        try {
            const clean = this.cleanData(data);
            // We keep ID and SpaceID plaintext for indexing/querying basic list
            const json = JSON.stringify(clean);
            const { iv, ciphertext } = await this.encryptRaw(json, this.spaceId);

            return {
                id,
                spaceId: this.spaceId,
                _encrypted: true,
                _iv: iv,
                _data: ciphertext,
                updatedAt: serverTimestamp(),
                deviceId: this.deviceId,
            };
        } catch (e) {
            console.error("Encryption failed", e);
            throw e;
        }
    }

    private async encryptRaw(text: string, spaceId: string): Promise<{ iv: string, ciphertext: string }> {
        const encrypted = await EncryptionService.getInstance().encrypt(text, spaceId);
        const [iv, ciphertext] = encrypted.split(':');
        return { iv, ciphertext };
    }

    /**
     * Decrypt a payload if it is encrypted
     */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    private async decryptPayload<T>(data: any): Promise<T> {
        if (!data || !data._encrypted) return data as T;

        const encryption = EncryptionService.getInstance();
        const spaceId = data.spaceId || this.spaceId;

        if (!spaceId || !encryption.isSpaceUnlocked(spaceId)) {
            console.warn(`Cannot decrypt data: Key missing for space ${spaceId}`);
            // Return placeholder
            return {
                ...data,
                description: '🔒 Encrypted',
                name: '🔒 Encrypted',
                amount: 0,
                category: 'Locked',
                title: '🔒 Encrypted',
                notes: 'Content is encrypted and key is missing.'
            } as unknown as T;
        }

        try {
            const json = await encryption.decrypt(`${data._iv}:${data._data}`, spaceId);
            const decrypted = JSON.parse(json);
            return {
                ...decrypted,
                id: data.id, // Ensure ID matches
                updatedAt: data.updatedAt // Keep metadata
            };
        } catch (e) {
            console.error("Decryption failed", e);
            // Return safe placeholder instead of raw encrypted data to prevent leaking internal fields
            return {
                id: data.id,
                spaceId: data.spaceId || this.spaceId,
                description: '🔒 Decryption Error',
                name: '🔒 Decryption Error',
                amount: 0,
                value: 0,
                category: 'Error',
                title: '🔒 Decryption Error',
                notes: 'Content could not be decrypted. The encryption key may be corrupted.'
            } as unknown as T;
        }
    }


    // ===== Lifecycle =====

    async initialize(): Promise<void> {
        // Check if Firebase is initialized
        if (!auth || !db) {
            throw new Error('Firebase configuration missing. Check your .env setup.');
        }

        // Wait for auth
        // Wait for auth state to resolve using a Promise
        const user = await new Promise<User | null>((resolve) => {
            if (auth.currentUser) {
                resolve(auth.currentUser);
                return;
            }
            const unsubscribe = auth.onAuthStateChanged((u) => {
                unsubscribe();
                resolve(u);
            });
        });

        if (!user) {
            throw new Error('User must be authenticated to use Firebase storage');
        }

        this.userId = user.uid;
        this.ready = true;
    }

    isReady(): boolean {
        return this.ready && !!this.userId && !!auth.currentUser;
    }

    async disconnect(): Promise<void> {
        // Unsubscribe from all listeners
        this.unsubscribers.forEach(unsub => unsub());
        this.unsubscribers = [];
        this.ready = false;
        this.userId = null;
    }

    // ===== Transactions =====

    async getTransactions(options?: { limit?: number; offset?: number }): Promise<Transaction[]> {
        this.ensureReady();

        const snapshot = await getDocs(
            collection(db, `${this.getDataPath()}/transactions`)
        );

        let items = await Promise.all(snapshot.docs.map(doc =>
            this.decryptPayload<Transaction>({ id: doc.id, ...doc.data() })
        ));

        if (options?.offset) {
            items = items.slice(options.offset);
        }
        if (options?.limit) {
            items = items.slice(0, options.limit);
        }

        return items;
    }

    async getTransaction(id: string): Promise<Transaction | null> {
        this.ensureReady();

        const docRef = doc(db, `${this.getDataPath()}/transactions/${id}`);
        const snapshot = await getDoc(docRef);

        if (!snapshot.exists()) return null;

        return this.decryptPayload<Transaction>({ id: snapshot.id, ...snapshot.data() });
    }

    /**
     * Remove undefined fields from object (Firestore doesn't support them)
     */
    private cleanData<T>(data: T): T {
        return JSON.parse(JSON.stringify(data));
    }

    async saveTransaction(transaction: Transaction): Promise<void> {
        this.ensureReady();

        const docRef = doc(db, `${this.getDataPath()}/transactions/${transaction.id}`);
        const payload = await this.encryptPayload(transaction.id, transaction);

        await setDoc(docRef, payload);

        if (this.spaceId) {
            this.activityLog.log(
                this.spaceId,
                'create',
                'transaction',
                transaction.id,
                transaction.description || 'Transaction'
            );
        }
    }

    async updateTransaction(transaction: Transaction): Promise<void> {
        this.ensureReady();

        const docRef = doc(db, `${this.getDataPath()}/transactions/${transaction.id}`);
        const payload = await this.encryptPayload(transaction.id, transaction);

        await updateDoc(docRef, payload);

        if (this.spaceId) {
            this.activityLog.log(
                this.spaceId,
                'update',
                'transaction',
                transaction.id,
                transaction.description || 'Transaction'
            );
        }
    }

    async deleteTransaction(id: string): Promise<void> {
        this.ensureReady();

        const docRef = doc(db, `${this.getDataPath()}/transactions/${id}`);
        await deleteDoc(docRef);

        if (this.spaceId) {
            this.activityLog.log(
                this.spaceId,
                'delete',
                'transaction',
                id,
                'Transaction'
            );
        }
    }

    // ===== Assets =====

    async getAssets(): Promise<Asset[]> {
        this.ensureReady();

        const snapshot = await getDocs(
            collection(db, `${this.getDataPath()}/assets`)
        );

        return Promise.all(snapshot.docs.map(doc =>
            this.decryptPayload<Asset>({ id: doc.id, ...doc.data() })
        ));
    }

    async getAsset(id: string): Promise<Asset | null> {
        this.ensureReady();

        const docRef = doc(db, `${this.getDataPath()}/assets/${id}`);
        const snapshot = await getDoc(docRef);

        if (!snapshot.exists()) return null;

        return this.decryptPayload<Asset>({ id: snapshot.id, ...snapshot.data() });
    }

    async saveAsset(asset: Asset): Promise<void> {
        this.ensureReady();

        const docRef = doc(db, `${this.getDataPath()}/assets/${asset.id}`);
        const payload = await this.encryptPayload(asset.id, asset);

        await setDoc(docRef, payload);

        if (this.spaceId) {
            this.activityLog.log(
                this.spaceId,
                'create',
                'asset',
                asset.id,
                asset.name
            );
        }
    }

    async updateAsset(asset: Asset): Promise<void> {
        this.ensureReady();

        const docRef = doc(db, `${this.getDataPath()}/assets/${asset.id}`);
        const payload = await this.encryptPayload(asset.id, asset);

        await updateDoc(docRef, payload);

        if (this.spaceId) {
            this.activityLog.log(
                this.spaceId,
                'update',
                'asset',
                asset.id,
                asset.name
            );
        }
    }

    async deleteAsset(id: string): Promise<void> {
        this.ensureReady();

        const docRef = doc(db, `${this.getDataPath()}/assets/${id}`);
        await deleteDoc(docRef);

        if (this.spaceId) {
            this.activityLog.log(
                this.spaceId,
                'delete',
                'asset',
                id,
                'Asset'
            );
        }
    }

    // ===== Budgets =====

    async getBudgets(): Promise<Budget[]> {
        this.ensureReady();

        const snapshot = await getDocs(
            collection(db, `${this.getDataPath()}/budgets`)
        );

        return Promise.all(snapshot.docs.map(doc =>
            this.decryptPayload<Budget>({ id: doc.id, ...doc.data() })
        ));
    }

    async getBudget(id: string): Promise<Budget | null> {
        this.ensureReady();

        const docRef = doc(db, `${this.getDataPath()}/budgets/${id}`);
        const snapshot = await getDoc(docRef);

        if (!snapshot.exists()) return null;

        return this.decryptPayload<Budget>({ id: snapshot.id, ...snapshot.data() });
    }

    async saveBudget(budget: Budget): Promise<void> {
        this.ensureReady();

        const docRef = doc(db, `${this.getDataPath()}/budgets/${budget.id}`);
        const payload = await this.encryptPayload(budget.id, budget);

        await setDoc(docRef, payload);

        if (this.spaceId) {
            this.activityLog.log(
                this.spaceId,
                'create',
                'budget',
                budget.id,
                budget.category
            );
        }
    }

    async updateBudget(budget: Budget): Promise<void> {
        this.ensureReady();

        const docRef = doc(db, `${this.getDataPath()}/budgets/${budget.id}`);
        const payload = await this.encryptPayload(budget.id, budget);

        await updateDoc(docRef, payload);

        if (this.spaceId) {
            this.activityLog.log(
                this.spaceId,
                'update',
                'budget',
                budget.id,
                budget.category
            );
        }
    }

    async deleteBudget(id: string): Promise<void> {
        this.ensureReady();

        const docRef = doc(db, `${this.getDataPath()}/budgets/${id}`);
        await deleteDoc(docRef);

        if (this.spaceId) {
            this.activityLog.log(
                this.spaceId,
                'delete',
                'budget',
                id,
                'Budget'
            );
        }
    }

    // ===== Settings =====

    async getSettings(): Promise<AppSettings | null> {
        this.ensureReady();

        const docRef = doc(db, `${this.getDataPath()}/settings/main`);
        const snapshot = await getDoc(docRef);

        if (!snapshot.exists()) return null;


        const data = snapshot.data();

        // DECRYPT IF NEEDED
        let settings: AppSettings;
        if (data._encrypted) {
            settings = await this.decryptPayload<AppSettings>({ id: snapshot.id, ...data });
        } else {
            settings = data as AppSettings;
        }

        // Privacy Fix: Ignore 'spaces' list from Cloud settings
        if ('spaces' in settings) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            delete (settings as any).spaces;
        }

        // Space Switching Fix: Ignore 'activeSpace' from Cloud settings
        if ('activeSpace' in settings) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            delete (settings as any).activeSpace;
        }

        return settings;

    }

    async saveSettings(settings: AppSettings): Promise<void> {
        this.ensureReady();

        const docRef = doc(db, `${this.getDataPath()}/settings/main`);
        const cleanSettings = this.cleanData(settings);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const settingsToEncrypt: any = { ...cleanSettings };

        if (settingsToEncrypt.spaces) delete settingsToEncrypt.spaces;
        if (settingsToEncrypt.activeSpace) delete settingsToEncrypt.activeSpace;

        // ENCRYPT
        // 'main' is just a dummy ID here, since it's a singleton document
        const payload = await this.encryptPayload('main', settingsToEncrypt);

        await setDoc(docRef, payload);

        if (this.spaceId) {
            this.activityLog.log(
                this.spaceId,
                'update',
                'settings',
                'main',
                'Settings'
            );
        }
    }

    // ===== Reminders =====

    async getReminders(): Promise<Reminder[]> {
        this.ensureReady();

        const snapshot = await getDocs(
            collection(db, `${this.getDataPath()}/reminders`)
        );

        return Promise.all(snapshot.docs.map(doc =>
            this.decryptPayload<Reminder>({ id: doc.id, ...doc.data() })
        ));
    }

    async saveReminder(reminder: Reminder): Promise<void> {
        this.ensureReady();

        const docRef = doc(db, `${this.getDataPath()}/reminders/${reminder.id}`);
        const payload = await this.encryptPayload(reminder.id, reminder);

        await setDoc(docRef, payload);

        if (this.spaceId) {
            // Check if it's an update or create - this is a bit naive as saveReminder handles both
            // But realistically the UI calls addReminder or updateReminder
            this.activityLog.log(
                this.spaceId,
                'update', // default to update since we don't know for sure here easily without an extra read
                'reminder',
                reminder.id,
                reminder.title
            );
        }
    }

    async deleteReminder(id: string): Promise<void> {
        this.ensureReady();

        const docRef = doc(db, `${this.getDataPath()}/reminders/${id}`);
        await deleteDoc(docRef);

        if (this.spaceId) {
            this.activityLog.log(
                this.spaceId,
                'delete',
                'reminder',
                id,
                'Reminder'
            );
        }
    }

    // ===== Gatherings =====

    async getGatherings(): Promise<Gathering[]> {
        this.ensureReady();

        const snapshot = await getDocs(
            collection(db, `${this.getDataPath()}/gatherings`)
        );

        return Promise.all(snapshot.docs.map(doc =>
            this.decryptPayload<Gathering>({ id: doc.id, ...doc.data() })
        ));
    }

    async saveGathering(gathering: Gathering): Promise<void> {
        this.ensureReady();

        const docRef = doc(db, `${this.getDataPath()}/gatherings/${gathering.id}`);
        const payload = await this.encryptPayload(gathering.id, gathering);

        await setDoc(docRef, payload);

        if (this.spaceId) {
            this.activityLog.log(
                this.spaceId,
                'create',
                'gathering',
                gathering.id,
                gathering.name
            );
        }
    }

    async updateGathering(gathering: Gathering): Promise<void> {
        this.ensureReady();

        const docRef = doc(db, `${this.getDataPath()}/gatherings/${gathering.id}`);
        const payload = await this.encryptPayload(gathering.id, gathering);

        await updateDoc(docRef, payload);

        if (this.spaceId) {
            this.activityLog.log(
                this.spaceId,
                'update',
                'gathering',
                gathering.id,
                gathering.name
            );
        }
    }

    async deleteGathering(id: string): Promise<void> {
        this.ensureReady();

        const docRef = doc(db, `${this.getDataPath()}/gatherings/${id}`);
        await deleteDoc(docRef);

        if (this.spaceId) {
            this.activityLog.log(
                this.spaceId,
                'delete',
                'gathering',
                id,
                'Gathering'
            );
        }
    }

    // ===== Sync Management =====

    async getLastSyncTime(): Promise<Date | null> {
        this.ensureReady();

        try {
            // Get the latest updatedAt timestamp from any document
            const [transactions, assets, budgets] = await Promise.all([
                this.getTransactions(),
                this.getAssets(),
                this.getBudgets()
            ]);

            const allDocs = [...transactions, ...assets, ...budgets];

            if (allDocs.length === 0) return null;

            // Find the most recent timestamp
            let latest = new Date(0);

            for (const doc of allDocs) {
                const data = doc as { updatedAt?: Timestamp | number | Date | null };
                const timestamp = data.updatedAt;
                if (!timestamp) continue;

                // Handle Firestore Timestamp
                const date = timestamp instanceof Object && 'toDate' in timestamp
                    ? (timestamp as Timestamp).toDate()
                    : new Date(timestamp);

                if (date > latest) {
                    latest = date;
                }
            }

            return latest.getTime() > 0 ? latest : null;
        } catch (error) {
            console.error('Failed to get last sync time:', error);
            return null;
        }
    }

    async syncNow(): Promise<void> {
        // Firebase auto-syncs, this is a no-op
        // Could implement manual refresh if needed
    }

    onDataChanged(callback: () => void): () => void {
        this.ensureReady();

        const dataPath = this.getDataPath();

        // Listen to all collections
        const unsubTransactions = onSnapshot(
            collection(db, `${dataPath}/transactions`),
            () => callback(),
            (error) => console.error('Transaction listener error:', error)
        );

        const unsubAssets = onSnapshot(
            collection(db, `${dataPath}/assets`),
            () => callback(),
            (error) => console.error('Asset listener error:', error)
        );

        const unsubBudgets = onSnapshot(
            collection(db, `${dataPath}/budgets`),
            () => callback(),
            (error) => console.error('Budget listener error:', error)
        );

        const unsubGatherings = onSnapshot(
            collection(db, `${dataPath}/gatherings`),
            () => callback(),
            (error) => console.error('Gathering listener error:', error)
        );

        // Store unsubscribers
        this.unsubscribers.push(unsubTransactions, unsubAssets, unsubBudgets, unsubGatherings);

        // Return combined unsubscribe function
        return () => {
            unsubTransactions();
            unsubAssets();
            unsubBudgets();
            unsubGatherings();
        };
    }

    // ===== Private Helper Methods =====

    /**
     * Ensure adapter is ready to use
     */
    private ensureReady(): void {
        if (!this.isReady()) {
            throw new Error('FirebaseAdapter not initialized or user not authenticated');
        }
    }

    /**
     * Get or create device ID
     */
    private getOrCreateDeviceId(): string {
        const key = 'device-id';
        let id = localStorage.getItem(key);

        if (!id) {
            id = crypto.randomUUID();
            localStorage.setItem(key, id);
        }

        return id;
    }

    /**
     * Get current device ID
     */
    getDeviceId(): string {
        return this.deviceId;
    }

    /**
     * Get current user ID
     */
    getUserId(): string | null {
        return this.userId;
    }
}
