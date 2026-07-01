/**
 * Google Drive Key Service
 * 
 * Manages encryption key lifecycle using Google Drive's appDataFolder.
 * The key is auto-generated on first use and stored in a hidden folder
 * accessible only by this application's client ID.
 * 
 * Flow:
 * 1. User signs in with Google (Firebase Auth + Drive scope)
 * 2. Service checks if key file exists in appDataFolder
 * 3. If yes → downloads and imports the CryptoKey
 * 4. If no → generates a new 256-bit AES-GCM key, exports, and uploads
 */

const KEY_FILE_NAME = 'finance_app_encryption_key.json';
const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';

export class GoogleDriveKeyService {
    private static instance: GoogleDriveKeyService;

    private constructor() { }

    static getInstance(): GoogleDriveKeyService {
        if (!GoogleDriveKeyService.instance) {
            GoogleDriveKeyService.instance = new GoogleDriveKeyService();
        }
        return GoogleDriveKeyService.instance;
    }

    /**
     * Main entry point: Get existing key from Drive or create a new one.
     * Returns a ready-to-use CryptoKey for AES-GCM operations.
     */
    async getOrCreateKey(accessToken: string): Promise<CryptoKey> {
        // Try to fetch existing key
        const existingKey = await this.fetchKeyFromDrive(accessToken);
        if (existingKey) {
            return existingKey;
        }

        // No key found — generate and upload
        const newKey = await this.generateKey();
        await this.uploadKeyToDrive(accessToken, newKey);
        return newKey;
    }

    /**
     * Search for the key file in appDataFolder and download it.
     * Returns null if no key file exists.
     */
    private async fetchKeyFromDrive(accessToken: string): Promise<CryptoKey | null> {
        try {
            // Step 1: Search for the file by name in appDataFolder
            const searchUrl = `${DRIVE_API_BASE}/files?spaces=appDataFolder&q=name='${KEY_FILE_NAME}'&fields=files(id,name)`;
            const searchResponse = await fetch(searchUrl, {
                headers: { Authorization: `Bearer ${accessToken}` }
            });

            if (!searchResponse.ok) {
                console.error('Drive API search failed:', searchResponse.status, await searchResponse.text());
                return null;
            }

            const searchResult = await searchResponse.json();
            const files = searchResult.files || [];

            if (files.length === 0) {
                return null; // No key file exists yet
            }

            // Step 2: Download the file content
            const fileId = files[0].id;
            const downloadUrl = `${DRIVE_API_BASE}/files/${fileId}?alt=media`;
            const downloadResponse = await fetch(downloadUrl, {
                headers: { Authorization: `Bearer ${accessToken}` }
            });

            if (!downloadResponse.ok) {
                console.error('Drive API download failed:', downloadResponse.status);
                return null;
            }

            const keyData = await downloadResponse.json();
            return this.importKey(keyData.jwk);
        } catch (error) {
            console.error('Failed to fetch key from Google Drive:', error);
            return null;
        }
    }

    /**
     * Upload a new key file to Google Drive appDataFolder.
     */
    private async uploadKeyToDrive(accessToken: string, key: CryptoKey): Promise<void> {
        const jwk = await this.exportKey(key);
        const keyFileContent = JSON.stringify({
            version: 1,
            algorithm: 'AES-GCM-256',
            createdAt: new Date().toISOString(),
            jwk
        });

        // Use multipart upload for metadata + content
        const metadata = {
            name: KEY_FILE_NAME,
            parents: ['appDataFolder']
        };

        const boundary = '-------finance_app_boundary';
        const body = [
            `--${boundary}`,
            'Content-Type: application/json; charset=UTF-8',
            '',
            JSON.stringify(metadata),
            `--${boundary}`,
            'Content-Type: application/json',
            '',
            keyFileContent,
            `--${boundary}--`
        ].join('\r\n');

        const uploadUrl = `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart`;
        const response = await fetch(uploadUrl, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': `multipart/related; boundary=${boundary}`
            },
            body
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('Drive API upload failed:', response.status, errorText);
            throw new Error(`Failed to upload encryption key to Google Drive: ${response.status} - ${errorText}`);
        }
    }

    /**
     * Delete the key file from Google Drive (when disabling encryption).
     */
    async deleteKeyFromDrive(accessToken: string): Promise<void> {
        try {
            const searchUrl = `${DRIVE_API_BASE}/files?spaces=appDataFolder&q=name='${KEY_FILE_NAME}'&fields=files(id)`;
            const searchResponse = await fetch(searchUrl, {
                headers: { Authorization: `Bearer ${accessToken}` }
            });

            if (!searchResponse.ok) return;

            const searchResult = await searchResponse.json();
            const files = searchResult.files || [];

            for (const file of files) {
                await fetch(`${DRIVE_API_BASE}/files/${file.id}`, {
                    method: 'DELETE',
                    headers: { Authorization: `Bearer ${accessToken}` }
                });
            }
        } catch (error) {
            console.error('Failed to delete key from Google Drive:', error);
        }
    }

    /**
     * Generate a new 256-bit AES-GCM key using Web Crypto API.
     */
    private async generateKey(): Promise<CryptoKey> {
        return crypto.subtle.generateKey(
            { name: 'AES-GCM', length: 256 },
            true, // extractable (needed for export to Drive)
            ['encrypt', 'decrypt']
        );
    }

    /**
     * Export a CryptoKey to JWK format for JSON serialization.
     */
    private async exportKey(key: CryptoKey): Promise<JsonWebKey> {
        return crypto.subtle.exportKey('jwk', key);
    }

    /**
     * Import a JWK back into a CryptoKey.
     */
    private async importKey(jwk: JsonWebKey): Promise<CryptoKey> {
        return crypto.subtle.importKey(
            'jwk',
            jwk,
            { name: 'AES-GCM', length: 256 },
            true, // extractable (needed for PIN protection/export)
            ['encrypt', 'decrypt']
        );
    }
}
