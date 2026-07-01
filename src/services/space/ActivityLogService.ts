/**
 * Activity Log Service
 * 
 * Tracks all actions within a Space for audit and transparency.
 * Logs who did what and when.
 */

import {
    collection,
    doc,
    setDoc,
    getDocs,
    query,
    orderBy,
    limit,
    serverTimestamp
} from 'firebase/firestore';
import { db, auth } from '../firebase/firebaseConfig';
import type { ActivityLogEntry, ActivityAction, ActivityTargetType } from '../../types';
import { EncryptionService } from '../security/EncryptionService';

export class ActivityLogService {
    private static instance: ActivityLogService;

    private constructor() { }

    static getInstance(): ActivityLogService {
        if (!ActivityLogService.instance) {
            ActivityLogService.instance = new ActivityLogService();
        }
        return ActivityLogService.instance;
    }

    private getCurrentUser() {
        const user = auth?.currentUser;
        if (!user) throw new Error('User must be authenticated');
        return user;
    }

    /**
     * Log an activity in a space
     */
    async log(
        spaceId: string,
        action: ActivityAction,
        targetType: ActivityTargetType,
        targetId?: string,
        targetName?: string
    ): Promise<void> {
        const user = this.getCurrentUser();
        const logId = crypto.randomUUID();
        const timestamp = serverTimestamp();

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const entryData: Omit<ActivityLogEntry, 'timestamp' | 'id'> = {
            userId: user.uid,
            userDisplayName: user.displayName || user.email || 'Unknown',
            action,
            targetType,
            targetId,
            targetName,
        };

        const encryption = EncryptionService.getInstance();
        let payload: any;

        if (encryption.isSpaceUnlocked(spaceId)) {
            // Encrypt payload
            try {
                const json = JSON.stringify(entryData);
                const encrypted = await encryption.encrypt(json, spaceId);
                const [iv, ciphertext] = encrypted.split(':');

                payload = {
                    id: logId,
                    timestamp,
                    _encrypted: true,
                    _iv: iv,
                    _data: ciphertext
                };
            } catch (e) {
                console.error("Failed to encrypt activity log:", e);
                // Fallback to plaintext if encryption fails? 
                // Or maybe just log what we can. 
                // For now, consistent with other parts, we try to fail safe or log minimal.
                // But logging is critical for audit. 
                // Let's log plaintext but sanitize sensitive names? 
                // No, complex. Let's just log plaintext if encryption fails BUT properly warn.
                // Actually, if we are enforcing E2EE, we should prioritize encryption.
                // If encryption fails, it's likely a key issue.
                // We'll log plaintext as fallback to ensure the action is recorded, 
                // but this might violate strict E2EE. 
                // Given the User requirement "no sensitive info... leaked", we should probably NOT log sensitive fields if encryption fails.

                payload = {
                    id: logId,
                    timestamp,
                    userId: user.uid,
                    userDisplayName: user.displayName || 'Unknown',
                    action, // Action type is usually safe
                    targetType, // Target type safe
                    targetId, // ID safe
                    targetName: 'Encryption Failed', // Hide name
                    _encryptionFailed: true
                };
            }
        } else {
            // No key available (e.g. maybe during join before key sync?)
            // Log with hidden details
            payload = {
                id: logId,
                timestamp,
                userId: user.uid,
                userDisplayName: user.displayName || 'Unknown',
                action,
                targetType,
                targetId,
                targetName: 'Encrypted (Key Locked)',
            };
        }

        try {
            await setDoc(doc(db, `spaces/${spaceId}/activityLog`, logId), payload);
        } catch (e) {
            console.error("Failed to write activity log:", e);
        }
    }

    /**
     * Get recent activity for a space
     */
    async getActivityLog(spaceId: string, maxItems: number = 50): Promise<ActivityLogEntry[]> {
        const q = query(
            collection(db, `spaces/${spaceId}/activityLog`),
            orderBy('timestamp', 'desc'),
            limit(maxItems)
        );

        const snapshot = await getDocs(q);
        const encryption = EncryptionService.getInstance();
        const isUnlocked = encryption.isSpaceUnlocked(spaceId);

        const entries = await Promise.all(snapshot.docs.map(async doc => {
            const data = doc.data();

            if (data._encrypted) {
                if (isUnlocked) {
                    try {
                        const json = await encryption.decrypt(`${data._iv}:${data._data}`, spaceId);
                        const decrypted = JSON.parse(json);
                        return {
                            id: doc.id,
                            ...decrypted,
                            timestamp: data.timestamp?.toDate?.()?.toISOString() || data.timestamp
                        } as ActivityLogEntry;
                    } catch (e) {
                        console.error("Failed to decrypt log entry", doc.id, e);
                        return {
                            id: doc.id,
                            timestamp: data.timestamp?.toDate?.()?.toISOString() || data.timestamp,
                            userDisplayName: 'Unknown',
                            action: 'update', // generic
                            targetType: 'settings', // generic
                            targetName: 'Decryption Failed'
                        } as ActivityLogEntry;
                    }
                } else {
                    return {
                        id: doc.id,
                        timestamp: data.timestamp?.toDate?.()?.toISOString() || data.timestamp,
                        userDisplayName: 'Locked',
                        action: 'update',
                        targetType: 'settings',
                        targetName: 'Locked'
                    } as ActivityLogEntry;
                }
            }

            // Legacy plaintext
            return {
                id: doc.id,
                userId: data.userId,
                userDisplayName: data.userDisplayName,
                action: data.action,
                targetType: data.targetType,
                targetId: data.targetId,
                targetName: data.targetName,
                timestamp: data.timestamp?.toDate?.()?.toISOString() || data.timestamp
            } as ActivityLogEntry;
        }));

        return entries;
    }

    /**
     * Get human-readable description of an activity
     */
    getActivityDescription(entry: ActivityLogEntry): string {
        const { userDisplayName, action, targetType, targetName } = entry;
        const target = targetName || targetType;

        switch (action) {
            case 'create':
                return `${userDisplayName} created ${targetType} "${target}"`;
            case 'update':
                return `${userDisplayName} updated ${targetType} "${target}"`;
            case 'delete':
                return `${userDisplayName} deleted ${targetType} "${target}"`;
            case 'invite':
                return `${userDisplayName} generated an invite link`;
            case 'join':
                return `${userDisplayName} joined the space`;
            case 'leave':
                return `${userDisplayName} left the space`;
            case 'transfer_ownership':
                return `${userDisplayName} transferred ownership to "${target}"`;
            case 'remove_member':
                return `${userDisplayName} removed "${target}" from the space`;
            default:
                return `${userDisplayName} performed ${action} on ${targetType}`;
        }
    }
}
