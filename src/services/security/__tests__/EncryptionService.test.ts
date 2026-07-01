import { describe, it, expect, beforeEach, vi } from 'vitest';

// EncryptionService uses Web Crypto API which is available in Node 20+

describe('EncryptionService', () => {
    let EncryptionService: typeof import('../../security/EncryptionService').EncryptionService;

    beforeEach(async () => {
        vi.resetModules();
        sessionStorage.clear();
        localStorage.clear();
        const mod = await import('../../security/EncryptionService');
        EncryptionService = mod.EncryptionService;
    });

    describe('Key Generation & Export/Import', () => {
        it('generates a valid AES-GCM 256-bit key', async () => {
            const service = EncryptionService.getInstance();
            const key = await service.generateSpaceKey();
            expect(key).toBeDefined();
            expect(key.algorithm).toMatchObject({ name: 'AES-GCM', length: 256 });
            expect(key.extractable).toBe(true);
            expect(key.usages).toContain('encrypt');
            expect(key.usages).toContain('decrypt');
        });

        it('exports and re-imports a key correctly', async () => {
            const service = EncryptionService.getInstance();
            const originalKey = await service.generateSpaceKey();
            const exported = await service.exportKeyToString(originalKey);
            expect(typeof exported).toBe('string');
            expect(exported.length).toBeGreaterThan(0);

            const reimported = await service.importKeyFromString(exported);
            expect(reimported.algorithm).toMatchObject({ name: 'AES-GCM' });

            // Verify they produce same ciphertext-decryptable result
            await service.setSpaceKey('test', originalKey);
            const encrypted = await service.encrypt('hello', 'test');
            await service.setSpaceKey('test', reimported);
            const decrypted = await service.decrypt(encrypted, 'test');
            expect(decrypted).toBe('hello');
        });

        it('generates unique keys each time', async () => {
            const service = EncryptionService.getInstance();
            const key1 = await service.generateSpaceKey();
            const key2 = await service.generateSpaceKey();
            const str1 = await service.exportKeyToString(key1);
            const str2 = await service.exportKeyToString(key2);
            expect(str1).not.toBe(str2);
        });
    });

    describe('Encrypt / Decrypt Roundtrip', () => {
        it('encrypts and decrypts a string correctly', async () => {
            const service = EncryptionService.getInstance();
            const key = await service.generateSpaceKey();
            await service.setSpaceKey('space1', key);

            const plaintext = 'Hello, World! This is sensitive financial data.';
            const ciphertext = await service.encrypt(plaintext, 'space1');

            expect(ciphertext).not.toBe(plaintext);
            expect(ciphertext).toContain(':');

            const decrypted = await service.decrypt(ciphertext, 'space1');
            expect(decrypted).toBe(plaintext);
        });

        it('produces different ciphertexts for same plaintext (random IV)', async () => {
            const service = EncryptionService.getInstance();
            const key = await service.generateSpaceKey();
            await service.setSpaceKey('space1', key);

            const plaintext = 'same data';
            const ct1 = await service.encrypt(plaintext, 'space1');
            const ct2 = await service.encrypt(plaintext, 'space1');

            expect(ct1).not.toBe(ct2);
            expect(await service.decrypt(ct1, 'space1')).toBe(plaintext);
            expect(await service.decrypt(ct2, 'space1')).toBe(plaintext);
        });

        it('handles empty string', async () => {
            const service = EncryptionService.getInstance();
            const key = await service.generateSpaceKey();
            await service.setSpaceKey('space1', key);

            const ct = await service.encrypt('', 'space1');
            expect(await service.decrypt(ct, 'space1')).toBe('');
        });

        it('handles unicode text', async () => {
            const service = EncryptionService.getInstance();
            const key = await service.generateSpaceKey();
            await service.setSpaceKey('space1', key);

            const text = '🔐 Tiền cá nhân 개인 재무 💰';
            const ct = await service.encrypt(text, 'space1');
            expect(await service.decrypt(ct, 'space1')).toBe(text);
        });
    });

    describe('Object Encrypt / Decrypt', () => {
        it('encrypts and decrypts objects correctly', async () => {
            const service = EncryptionService.getInstance();
            const key = await service.generateSpaceKey();
            await service.setSpaceKey('space1', key);

            const obj = { amount: 1500.50, category: 'Food', description: 'Lunch' };
            const ct = await service.encryptObject(obj, 'space1');
            const decrypted = await service.decryptObject<typeof obj>(ct, 'space1');
            expect(decrypted).toEqual(obj);
        });
    });

    describe('Per-Space Key Isolation', () => {
        it('cannot decrypt with wrong space key', async () => {
            const service = EncryptionService.getInstance();
            const key1 = await service.generateSpaceKey();
            const key2 = await service.generateSpaceKey();
            await service.setSpaceKey('spaceA', key1);
            await service.setSpaceKey('spaceB', key2);

            const ciphertext = await service.encrypt('secret', 'spaceA');
            await expect(service.decrypt(ciphertext, 'spaceB'))
                .rejects.toThrow('Decryption failed');
        });

        it('throws when space key is missing', async () => {
            const service = EncryptionService.getInstance();
            await expect(service.encrypt('data', 'nonexistent'))
                .rejects.toThrow('No encryption key found for space: nonexistent');
        });
    });

    describe('Lock / Unlock', () => {
        it('lock() clears all space keys and session storage', async () => {
            const service = EncryptionService.getInstance();
            const key = await service.generateSpaceKey();
            await service.setSpaceKey('space1', key);
            expect(service.isSpaceUnlocked('space1')).toBe(true);
            expect(sessionStorage.getItem('finance_app_enc_keys')).not.toBeNull();

            service.lock();
            expect(service.isSpaceUnlocked('space1')).toBe(false);
            expect(service.isUnlocked()).toBe(false);
            expect(sessionStorage.getItem('finance_app_enc_keys')).toBeNull();
        });
    });

    describe('PIN-Based Protection', () => {
        it('saves and restores keys with PIN', async () => {
            const service = EncryptionService.getInstance();
            const key = await service.generateSpaceKey();
            await service.setSpaceKey('space1', key);

            const pin = '123456';
            const { salt, verifier } = await service.saveKeysWithPIN(pin);
            expect(typeof salt).toBe('string');
            expect(typeof verifier).toBe('string');
            expect(service.hasPINKeys()).toBe(true);

            // Encrypt some data before locking
            const ct = await service.encrypt('secret', 'space1');

            // Lock and restore
            service.lock();
            expect(service.isSpaceUnlocked('space1')).toBe(false);

            const restored = await service.restoreKeysWithPIN(pin, salt, verifier);
            expect(restored).toBe(true);
            expect(service.isSpaceUnlocked('space1')).toBe(true);

            // Verify decryption still works
            const pt = await service.decrypt(ct, 'space1');
            expect(pt).toBe('secret');
        });

        it('rejects wrong PIN', async () => {
            const service = EncryptionService.getInstance();
            const key = await service.generateSpaceKey();
            await service.setSpaceKey('space1', key);
            const { salt, verifier } = await service.saveKeysWithPIN('123456');
            service.lock();

            const restored = await service.restoreKeysWithPIN('000000', salt, verifier);
            expect(restored).toBe(false);
            expect(service.isSpaceUnlocked('space1')).toBe(false);
        });

        it('clearPINKeys removes stored PIN keys', async () => {
            const service = EncryptionService.getInstance();
            const key = await service.generateSpaceKey();
            await service.setSpaceKey('space1', key);
            await service.saveKeysWithPIN('123456');
            expect(service.hasPINKeys()).toBe(true);

            service.clearPINKeys();
            expect(service.hasPINKeys()).toBe(false);
        });
    });

    describe('PIN Rate Limiting', () => {
        it('locks out after max failed attempts', async () => {
            const service = EncryptionService.getInstance();
            const key = await service.generateSpaceKey();
            await service.setSpaceKey('space1', key);
            const { salt, verifier } = await service.saveKeysWithPIN('123456');
            service.lock();

            await service.restoreKeysWithPIN('wrong1', salt, verifier);
            await service.restoreKeysWithPIN('wrong2', salt, verifier);
            await service.restoreKeysWithPIN('wrong3', salt, verifier);

            expect(service.getPINLockoutRemaining()).toBeGreaterThan(0);
            await expect(service.restoreKeysWithPIN('123456', salt, verifier))
                .rejects.toThrow('Too many failed attempts');
        });

        it('resetPINRateLimit clears lockout', () => {
            const service = EncryptionService.getInstance();
            service.resetPINRateLimit();
            expect(service.getPINLockoutRemaining()).toBe(0);
        });
    });

    describe('Space Key Encryption (Profile backup)', () => {
        it('encrypts and decrypts space key with master key', async () => {
            const service = EncryptionService.getInstance();
            const spaceKey = await service.generateSpaceKey();
            const masterKey = await service.generateSpaceKey();

            const encrypted = await service.encryptSpaceKey(spaceKey, masterKey);
            expect(typeof encrypted).toBe('string');

            const decrypted = await service.decryptSpaceKey(encrypted, masterKey);

            await service.setSpaceKey('original', spaceKey);
            await service.setSpaceKey('restored', decrypted);

            const ct = await service.encrypt('test data', 'original');
            const pt = await service.decrypt(ct, 'restored');
            expect(pt).toBe('test data');
        });

        it('fails to decrypt with wrong master key', async () => {
            const service = EncryptionService.getInstance();
            const spaceKey = await service.generateSpaceKey();
            const masterKey1 = await service.generateSpaceKey();
            const masterKey2 = await service.generateSpaceKey();

            const encrypted = await service.encryptSpaceKey(spaceKey, masterKey1);
            await expect(service.decryptSpaceKey(encrypted, masterKey2)).rejects.toThrow();
        });
    });

    describe('Edge Cases', () => {
        it('throws on invalid encrypted format', async () => {
            const service = EncryptionService.getInstance();
            const key = await service.generateSpaceKey();
            await service.setSpaceKey('space1', key);
            await expect(service.decrypt('invalid-no-colon', 'space1'))
                .rejects.toThrow('Invalid encrypted format');
        });

        it('isEncryptionEnabled toggles correctly', () => {
            const service = EncryptionService.getInstance();
            expect(service.isEncryptionEnabled()).toBe(false);
            service.setEncryptionEnabled(true);
            expect(service.isEncryptionEnabled()).toBe(true);
            service.setEncryptionEnabled(false);
            expect(service.isEncryptionEnabled()).toBe(false);
        });

        it('restoreKeys returns false when no stored keys', async () => {
            const service = EncryptionService.getInstance();
            const result = await service.restoreKeys();
            expect(result).toBe(false);
        });
    });
});
