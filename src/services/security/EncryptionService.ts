/**
 * Encryption Service
 * 
 * Provides AES-GCM encryption for End-to-End Encryption (E2EE) of user data.
 * Key is managed externally (e.g., via GoogleDriveKeyService) and set via setSessionKey().
 */

export class EncryptionService {
    private static instance: EncryptionService;
    private spaceKeys: Map<string, CryptoKey> = new Map();
    private encryptionEnabled: boolean = false;
    private readonly IV_LENGTH = 12;
    private readonly STORAGE_KEY = 'finance_app_enc_keys';

    private constructor() { }

    static getInstance(): EncryptionService {
        if (!EncryptionService.instance) {
            EncryptionService.instance = new EncryptionService();
        }
        return EncryptionService.instance;
    }

    /**
     * Check if any space keys are currently in memory
     */


    /**
     * Check if a specific space is unlocked
     */
    isSpaceUnlocked(spaceId: string): boolean {
        if (this.spaceKeys.has(spaceId)) return true;
        if (spaceId === 'personal') return this.spaceKeys.has('default');
        return false;
    }

    /**
     * Set a key for a specific space and persist it
     */
    async setSpaceKey(spaceId: string, key: CryptoKey): Promise<void> {
        this.spaceKeys.set(spaceId, key);
        await this.saveKeys();
    }

    /**
     * Get key for a space
     */
    getSpaceKey(spaceId: string): CryptoKey | undefined {
        const key = this.spaceKeys.get(spaceId);
        if (!key && spaceId === 'personal') {
            return this.spaceKeys.get('default');
        }
        return key;
    }

    /**
     * Generate a new random AES-GCM key for a space
     */
    async generateSpaceKey(): Promise<CryptoKey> {
        return await crypto.subtle.generateKey(
            {
                name: 'AES-GCM',
                length: 256
            },
            true,
            ['encrypt', 'decrypt']
        );
    }

    /**
     * Export a key to a base64 string (for URL sharing)
     */
    async exportKeyToString(key: CryptoKey): Promise<string> {
        const exported = await crypto.subtle.exportKey('raw', key);
        return btoa(String.fromCharCode(...new Uint8Array(exported)));
    }

    /**
     * Import a key from a base64 string
     */
    async importKeyFromString(str: string): Promise<CryptoKey> {
        const binaryString = atob(str);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
        }

        return await crypto.subtle.importKey(
            'raw',
            bytes,
            { name: 'AES-GCM' },
            true,
            ['encrypt', 'decrypt']
        );
    }

    /**
     * Save all known keys to session storage
     */
    private async saveKeys(): Promise<void> {
        try {
            const exportedKeys: Record<string, JsonWebKey> = {};

            for (const [spaceId, key] of this.spaceKeys.entries()) {
                exportedKeys[spaceId] = await crypto.subtle.exportKey('jwk', key);
            }

            const json = JSON.stringify(exportedKeys);
            sessionStorage.setItem(this.STORAGE_KEY, json);

            // Mobile Persistence: On Native (Capacitor), save to localStorage (persistent)
            // On Web, do NOT save to localStorage for security (cleared on tab close)
            // ALSO: Do NOT save plaintext keys if PIN protection is active (hasPINKeys)
            if (this.isNativePlatform() && !this.hasPINKeys()) {
                localStorage.setItem(this.STORAGE_KEY, json);
            }
        } catch (e) {
            console.error('Failed to save encryption keys:', e);
        }
    }

    /**
     * Restore keys from session storage
     */
    async restoreKeys(): Promise<boolean> {
        try {
            let stored = sessionStorage.getItem(this.STORAGE_KEY);

            // Mobile Persistence: Fallback to localStorage on Native if session is empty
            if (!stored && this.isNativePlatform()) {
                stored = localStorage.getItem(this.STORAGE_KEY);
                // If found in local, re-populate session for consistency
                if (stored) {
                    sessionStorage.setItem(this.STORAGE_KEY, stored);
                }
            }

            if (!stored) return false;

            const exportedKeys: Record<string, JsonWebKey> = JSON.parse(stored);

            for (const [spaceId, jwk] of Object.entries(exportedKeys)) {
                const key = await crypto.subtle.importKey(
                    'jwk',
                    jwk,
                    { name: 'AES-GCM', length: 256 },
                    true,
                    ['encrypt', 'decrypt']
                );
                this.spaceKeys.set(spaceId, key);
            }

            if (this.spaceKeys.size > 0) {
                this.encryptionEnabled = true;
                return true;
            }
            return false;
        } catch (e) {
            console.error('Failed to restore encryption keys:', e);
            sessionStorage.removeItem(this.STORAGE_KEY);
            if (this.isNativePlatform()) {
                localStorage.removeItem(this.STORAGE_KEY);
            }
            return false;
        }
    }

    /**
     * [LEGACY] Check if any key is loaded
     */
    isUnlocked(): boolean {
        return this.encryptionEnabled || this.spaceKeys.size > 0;
    }

    /**
     * [LEGACY] Set a key for the "default" session (used by legacy Google Drive path)
     */
    async setSessionKey(key: CryptoKey): Promise<void> {
        this.spaceKeys.set('default', key);
        this.encryptionEnabled = true;
        await this.saveKeys();
    }

    /**
     * Set whether encryption logic should be active
    */
    setEncryptionEnabled(enabled: boolean): void {
        this.encryptionEnabled = enabled;
    }

    /**
     * Check if encryption is enabled by policy
     */
    isEncryptionEnabled(): boolean {
        return this.encryptionEnabled;
    }

    /**
     * Lock the session (clear all keys)
     */
    lock(): void {
        this.spaceKeys.clear();
        this.encryptionEnabled = false;
        sessionStorage.removeItem(this.STORAGE_KEY);
        if (this.isNativePlatform()) {
            localStorage.removeItem(this.STORAGE_KEY);
        }
    }

    private isNativePlatform(): boolean {
        // Capacitor check
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const win = window as any;
        return win.Capacitor && win.Capacitor.isNativePlatform();
    }

    // --- PIN-Based Key Protection ---
    private readonly PIN_STORAGE_KEY = 'finance_app_pin_keys';
    private readonly PIN_VERIFIER_PLAINTEXT = 'PIN_VERIFIED_OK';
    private readonly PBKDF2_ITERATIONS = 100000;

    // --- PIN Rate Limiting ---
    private pinFailedAttempts: number = 0;
    private pinLockoutUntil: number = 0;
    private readonly PIN_MAX_ATTEMPTS = 3;
    private readonly PIN_LOCKOUT_DURATIONS = [30_000, 300_000, 1_800_000]; // 30s, 5min, 30min

    /**
     * Check if PIN entry is currently rate-limited.
     * Returns 0 if allowed, or milliseconds remaining until unlock.
     */
    getPINLockoutRemaining(): number {
        if (this.pinLockoutUntil <= Date.now()) return 0;
        return this.pinLockoutUntil - Date.now();
    }

    /**
     * Record a failed PIN attempt and apply exponential backoff.
     */
    private recordPINFailure(): void {
        this.pinFailedAttempts++;
        if (this.pinFailedAttempts >= this.PIN_MAX_ATTEMPTS) {
            const lockoutIndex = Math.min(
                Math.floor((this.pinFailedAttempts - this.PIN_MAX_ATTEMPTS) / this.PIN_MAX_ATTEMPTS),
                this.PIN_LOCKOUT_DURATIONS.length - 1
            );
            const lockoutMs = this.PIN_LOCKOUT_DURATIONS[lockoutIndex] ?? this.PIN_LOCKOUT_DURATIONS[0] ?? 30_000;
            this.pinLockoutUntil = Date.now() + lockoutMs;
            console.warn(`[PIN] Too many attempts. Locked out for ${lockoutMs / 1000}s`);
        }
    }

    /**
     * Reset PIN attempt counter (call after successful unlock).
     */
    private resetPINAttempts(): void {
        this.pinFailedAttempts = 0;
        this.pinLockoutUntil = 0;
    }

    /**
     * Derive an AES-GCM key from a PIN using PBKDF2
     */
    async deriveKeyFromPIN(pin: string, salt: Uint8Array): Promise<CryptoKey> {
        const encoder = new TextEncoder();
        const pinKey = await crypto.subtle.importKey(
            'raw',
            encoder.encode(pin),
            'PBKDF2',
            false,
            ['deriveKey']
        );

        return crypto.subtle.deriveKey(
            {
                name: 'PBKDF2',
                salt: salt.buffer as ArrayBuffer,
                iterations: this.PBKDF2_ITERATIONS,
                hash: 'SHA-256'
            },
            pinKey,
            { name: 'AES-GCM', length: 256 },
            false,
            ['encrypt', 'decrypt']
        );
    }

    /**
     * Encrypt all current space keys with a PIN.
     * Returns salt, verifier, and the encrypted keys blob for storage in settings/cloud.
     */
    async saveKeysWithPIN(pin: string): Promise<{ salt: string; verifier: string; encryptedKeys: string }> {
        // Generate random salt
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const wrappingKey = await this.deriveKeyFromPIN(pin, salt);

        // Export all space keys to JWK
        const exportedKeys: Record<string, JsonWebKey> = {};
        for (const [spaceId, key] of this.spaceKeys.entries()) {
            exportedKeys[spaceId] = await crypto.subtle.exportKey('jwk', key);
        }

        // Encrypt the keys blob
        const keysJson = JSON.stringify(exportedKeys);
        const encryptedKeys = await this.encryptWithKey(keysJson, wrappingKey);

        // Encrypt a known verifier to validate PIN on restore
        const verifier = await this.encryptWithKey(this.PIN_VERIFIER_PLAINTEXT, wrappingKey);

        // Save encrypted keys to localStorage (local cache for performance/offline)
        localStorage.setItem(this.PIN_STORAGE_KEY, encryptedKeys);

        // Security: Remove plaintext keys from localStorage on Native to enforce PIN unlock
        if (this.isNativePlatform()) {
            localStorage.removeItem(this.STORAGE_KEY);
        }

        // Return everything for storage in settings/profile
        return {
            salt: btoa(String.fromCharCode(...salt)),
            verifier,
            encryptedKeys
        };
    }

    /**
     * Restore space keys using a PIN and an optional encrypted blob (from Cloud).
     * Returns true if PIN was correct and keys were restored.
     */
    async restoreKeysWithPIN(pin: string, saltBase64: string, verifier: string, cloudBlob?: string): Promise<boolean> {
        // Rate limiting check
        const lockoutRemaining = this.getPINLockoutRemaining();
        if (lockoutRemaining > 0) {
            throw new Error(`Too many failed attempts. Try again in ${Math.ceil(lockoutRemaining / 1000)} seconds.`);
        }

        try {
            // Decode salt
            const saltBinary = atob(saltBase64);
            const salt = new Uint8Array(saltBinary.length);
            for (let i = 0; i < saltBinary.length; i++) {
                salt[i] = saltBinary.charCodeAt(i);
            }

            const wrappingKey = await this.deriveKeyFromPIN(pin, salt);

            // Verify PIN by decrypting the verifier
            const decryptedVerifier = await this.decryptWithKey(verifier, wrappingKey);
            if (decryptedVerifier !== this.PIN_VERIFIER_PLAINTEXT) {
                this.recordPINFailure();
                return false; // PIN mismatch
            }

            // Try cloud blob first, then localStorage as an independent fallback.
            // They can be encrypted with different salts if the vault was re-saved after
            // a Google-based unlock without updating local settings — so try each separately.
            let keysJson = '';
            let successfulBlob: string | null = null;

            if (cloudBlob) {
                try {
                    keysJson = await this.decryptWithKey(cloudBlob, wrappingKey);
                    successfulBlob = cloudBlob;
                } catch (e) {
                    console.warn('[PIN] Cloud vault decryption failed, trying local cache as fallback...');
                }
            }

            if (!keysJson) {
                const localBlob = localStorage.getItem(this.PIN_STORAGE_KEY);
                if (localBlob && localBlob !== cloudBlob) {
                    try {
                        keysJson = await this.decryptWithKey(localBlob, wrappingKey);
                        successfulBlob = localBlob;
                    } catch (e) {
                        console.warn('[PIN] Local vault decryption also failed:', e);
                    }
                }
            }

            // Reset attempts on successful PIN verification
            this.resetPINAttempts();
            this.encryptionEnabled = true;

            // If we have keys, restore them to memory
            if (keysJson) {
                try {
                    const exportedKeys: Record<string, JsonWebKey> = JSON.parse(keysJson);
                    for (const [spaceId, jwk] of Object.entries(exportedKeys)) {
                        const key = await crypto.subtle.importKey(
                            'jwk',
                            jwk,
                            { name: 'AES-GCM', length: 256 },
                            true,
                            ['encrypt', 'decrypt']
                        );
                        this.spaceKeys.set(spaceId, key);
                    }
                } catch (e) {
                    console.error('[PIN] Failed to parse/import keys from vault:', e);
                }
            }

            // Persist to sessionStorage so refresh within the same tab skips PIN
            if (this.spaceKeys.size > 0) {
                await this.saveKeys();
            }

            // Only sync localStorage with a blob we actually decrypted successfully
            if (successfulBlob) {
                localStorage.setItem(this.PIN_STORAGE_KEY, successfulBlob);
            }

            return true;
        } catch (e) {
            // Decryption failure = wrong PIN (unless it's a rate limit error)
            if (e instanceof Error && e.message.startsWith('Too many failed attempts')) {
                throw e; // Re-throw rate limit errors
            }
            this.recordPINFailure();
            console.warn('[PIN] Unlock failed (wrong PIN or corrupt data):', e);
            return false;
        }
    }

    /**
     * Re-encrypt current in-memory keys with the existing PIN salt and a NEW PIN.
     * Call after keys change or when migrating to cloud-synced PIN mode.
     */
    async refreshPINCache(pin: string, existingSalt: string): Promise<{ salt: string; verifier: string; encryptedKeys: string }> {
        if (this.spaceKeys.size === 0) {
            throw new Error('No keys in memory to cache');
        }

        // Decode existing salt
        const saltBinary = atob(existingSalt);
        const salt = new Uint8Array(saltBinary.length);
        for (let i = 0; i < saltBinary.length; i++) {
            salt[i] = saltBinary.charCodeAt(i);
        }

        const wrappingKey = await this.deriveKeyFromPIN(pin, salt);

        // Re-export and re-encrypt all keys
        const exportedKeys: Record<string, JsonWebKey> = {};
        for (const [spaceId, key] of this.spaceKeys.entries()) {
            exportedKeys[spaceId] = await crypto.subtle.exportKey('jwk', key);
        }

        const keysJson = JSON.stringify(exportedKeys);
        const encryptedKeys = await this.encryptWithKey(keysJson, wrappingKey);
        const verifier = await this.encryptWithKey(this.PIN_VERIFIER_PLAINTEXT, wrappingKey);

        localStorage.setItem(this.PIN_STORAGE_KEY, encryptedKeys);

        if (this.isNativePlatform()) {
            localStorage.removeItem(this.STORAGE_KEY);
        }

        return { salt: existingSalt, verifier, encryptedKeys };
    }

    /**
     * Check if PIN-encrypted keys exist in localStorage
     */
    hasPINKeys(): boolean {
        return !!localStorage.getItem(this.PIN_STORAGE_KEY);
    }

    /**
     * Clear PIN-encrypted keys from localStorage
     */
    clearPINKeys(): void {
        localStorage.removeItem(this.PIN_STORAGE_KEY);
    }

    /**
     * Reset PIN rate limiting state (e.g., after successful Drive-based unlock).
     */
    resetPINRateLimit(): void {
        this.resetPINAttempts();
    }

    // Helper: encrypt a string with a given key
    private async encryptWithKey(data: string, key: CryptoKey): Promise<string> {
        const iv = crypto.getRandomValues(new Uint8Array(this.IV_LENGTH));
        const encoder = new TextEncoder();
        const ciphertext = await crypto.subtle.encrypt(
            { name: 'AES-GCM', iv },
            key,
            encoder.encode(data)
        );
        return this.arrayBufferToHex(iv.buffer) + ':' + this.arrayBufferToHex(ciphertext);
    }

    // Helper: decrypt a string with a given key
    private async decryptWithKey(encrypted: string, key: CryptoKey): Promise<string> {
        const parts = encrypted.split(':');
        const ivHex = parts[0];
        const ciphertextHex = parts[1];
        if (!ivHex || !ciphertextHex) throw new Error('Invalid encrypted format: expected iv:ciphertext');
        const iv = this.hexToArrayBuffer(ivHex);
        const ciphertext = this.hexToArrayBuffer(ciphertextHex);
        const decrypted = await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv },
            key,
            ciphertext
        );
        return new TextDecoder().decode(decrypted);
    }

    /**
     * Encrypt data using a specific space key or default
     */
    async encrypt(data: string, spaceId: string = 'default'): Promise<string> {
        const key = this.getSpaceKey(spaceId);
        // Fallback: If no key for space, and we're in local mode, maybe skip encryption?
        // OR throw error? 
        // For Cloud spaces, we MUST throw if key is missing.
        // For Local spaces, we might not have a key concept yet? 
        // Assuming all usage passes valid spaceId.

        if (!key) {
            throw new Error(`No encryption key found for space: ${spaceId}`);
        }

        const iv = crypto.getRandomValues(new Uint8Array(this.IV_LENGTH));
        const encoder = new TextEncoder();
        const encodedData = encoder.encode(data);

        const ciphertextParams = await crypto.subtle.encrypt(
            {
                name: 'AES-GCM',
                iv: iv
            },
            key,
            encodedData
        );

        const ivHex = this.arrayBufferToHex(iv.buffer);
        const ciphertextHex = this.arrayBufferToHex(ciphertextParams);

        return `${ivHex}:${ciphertextHex}`;
    }

    /**
     * Decrypt data using a specific space key or default
     */
    async decrypt(encryptedString: string, spaceId: string = 'default'): Promise<string> {
        const key = this.getSpaceKey(spaceId);
        if (!key) {
            throw new Error(`No encryption key found for space: ${spaceId}`);
        }

        const [ivHex, ciphertextHex] = encryptedString.split(':');
        if (!ivHex || !ciphertextHex) throw new Error('Invalid encrypted format');

        const iv = this.hexToArrayBuffer(ivHex);
        const ciphertext = this.hexToArrayBuffer(ciphertextHex);

        try {
            const decryptedBuffer = await crypto.subtle.decrypt(
                {
                    name: 'AES-GCM',
                    iv: iv
                },
                key,
                ciphertext
            );

            const decoder = new TextDecoder();
            return decoder.decode(decryptedBuffer);
        } catch (e) {
            console.error('Decryption failed', e);
            throw new Error('Decryption failed');
        }
    }

    /**
     * Encrypt an object
     */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    async encryptObject(obj: any, spaceId: string = 'default'): Promise<string> {
        return this.encrypt(JSON.stringify(obj), spaceId);
    }

    /**
     * Decrypt an object
     */

    async decryptObject<T>(encryptedString: string, spaceId: string = 'default'): Promise<T> {
        const json = await this.decrypt(encryptedString, spaceId);
        return JSON.parse(json) as T;
    }




    /**
     * Encrypt a Space Key using the Master Key (for storage in User Profile)
     */
    async encryptSpaceKey(spaceKey: CryptoKey, masterKey: CryptoKey): Promise<string> {
        // 1. Export Space Key to JWK
        const jwk = await crypto.subtle.exportKey('jwk', spaceKey);
        const jwkString = JSON.stringify(jwk);

        // 2. Encrypt the JWK string with the Master Key
        const iv = crypto.getRandomValues(new Uint8Array(this.IV_LENGTH));
        const encoder = new TextEncoder();
        const encodedData = encoder.encode(jwkString);

        const ciphertextParams = await crypto.subtle.encrypt(
            {
                name: 'AES-GCM',
                iv: iv
            },
            masterKey,
            encodedData
        );

        const ivHex = this.arrayBufferToHex(iv.buffer);
        const ciphertextHex = this.arrayBufferToHex(ciphertextParams);

        return `${ivHex}:${ciphertextHex}`;
    }

    /**
     * Decrypt a Space Key using the Master Key (restoring from User Profile)
     */
    async decryptSpaceKey(encryptedString: string, masterKey: CryptoKey): Promise<CryptoKey> {
        const [ivHex, ciphertextHex] = encryptedString.split(':');
        if (!ivHex || !ciphertextHex) throw new Error('Invalid encrypted key format');

        const iv = this.hexToArrayBuffer(ivHex);
        const ciphertext = this.hexToArrayBuffer(ciphertextHex);

        const decryptedBuffer = await crypto.subtle.decrypt(
            {
                name: 'AES-GCM',
                iv: iv
            },
            masterKey,
            ciphertext
        );

        const decoder = new TextDecoder();
        const jwkString = decoder.decode(decryptedBuffer);
        const jwk = JSON.parse(jwkString);

        return await crypto.subtle.importKey(
            'jwk',
            jwk,
            { name: 'AES-GCM', length: 256 },
            true,
            ['encrypt', 'decrypt']
        );
    }


    // --- Helpers ---


    private arrayBufferToHex(buffer: ArrayBuffer): string {
        return Array.from(new Uint8Array(buffer))
            .map(b => b.toString(16).padStart(2, '0'))
            .join('');
    }

    private hexToArrayBuffer(hex: string): ArrayBuffer {
        const bytes = new Uint8Array(hex.length / 2);
        for (let i = 0; i < hex.length; i += 2) {
            bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16);
        }
        return bytes.buffer;
    }
}
