/**
 * Space Service
 * 
 * Manages Spaces (family/group accounts) for collaborative finance management.
 * Features:
 * - Create/delete spaces
 * - Manage members (invite, remove, transfer ownership)
 * - Generate invite links with 3-day expiry
 */

import {
    collection,
    doc,
    getDoc,
    getDocs,
    setDoc,
    updateDoc,
    serverTimestamp,
    writeBatch,
    Timestamp,
    query,
    where
} from 'firebase/firestore';
import { db, auth } from '../firebase/firebaseConfig';
import type { Space, SpaceMember, SpaceInvite, UserProfile, SpaceRole } from '../../types';
import { AuthService } from '../auth/authService';
import { ActivityLogService } from './ActivityLogService';
import { EncryptionService } from '../security/EncryptionService';
import { GoogleDriveKeyService } from '../security/GoogleDriveKeyService';

export class SpaceService {
    private static instance: SpaceService;
    private activityLog = ActivityLogService.getInstance();

    private constructor() { }

    static getInstance(): SpaceService {
        if (!SpaceService.instance) {
            SpaceService.instance = new SpaceService();
        }
        return SpaceService.instance;
    }

    private getCurrentUser() {
        const user = auth?.currentUser;
        if (!user) throw new Error('User must be authenticated');
        return user;
    }

    /**
     * Build a memberRoles map from members array for Firestore security rules.
     * Format: { userId: role } — enables `memberRoles[uid] in ['owner', 'editor']` checks.
     */
    private buildMemberRoles(members: SpaceMember[]): Record<string, SpaceRole> {
        const roles: Record<string, SpaceRole> = {};
        for (const m of members) {
            roles[m.userId] = m.role;
        }
        return roles;
    }

    // ===== Space CRUD =====

    /**
     * Create a new Space (user becomes owner)
     */
    async createSpace(name: string): Promise<Space> {
        const user = this.getCurrentUser();
        const spaceId = crypto.randomUUID();
        const now = new Date().toISOString();

        // Security: Generate Encryption Key for this new space
        const encryptionService = EncryptionService.getInstance();
        const spaceKey = await encryptionService.generateSpaceKey();
        await encryptionService.setSpaceKey(spaceId, spaceKey);

        const member: SpaceMember = {
            userId: user.uid,
            email: user.email || '',
            displayName: user.displayName || 'Unknown',
            photoURL: user.photoURL || undefined,
            role: 'owner',
            joinedAt: now
        };

        const space: Space = {
            id: spaceId,
            name,
            ownerId: user.uid,
            createdAt: now,
            members: [member],
            memberIds: [user.uid],
            isEncrypted: true // Always encrypt cloud spaces
        };

        await setDoc(doc(db, 'spaces', spaceId), {
            ...space,
            memberRoles: this.buildMemberRoles(space.members),
            createdAt: serverTimestamp()
        });

        await this.activityLog.log(spaceId, 'create', 'space', spaceId, name);

        // Security: Backup the key to User Profile
        // 1. Legacy/Internal Backup (Encrypted with Master Key)
        try {
            await this.saveEncryptedSpaceKeyToProfile(user.uid, spaceId, spaceKey);
        } catch (error) {
            console.warn('[Space] Legacy backup failed, but continuing if PIN is available:', error);
        }

        // 2. PIN Vault Backup (The new simpler architecture)
        try {
            const pin = (window as any).__TEMP_PIN__;
            if (pin) {
                const encryptionService = EncryptionService.getInstance();
                const updatedPinData = await encryptionService.saveKeysWithPIN(pin);
                await this.savePinVaultToProfile(user.uid, updatedPinData);
                console.log('[Space] New space key secured in PIN vault');
            }
        } catch (e) {
            console.warn('[Space] Failed to sync new key to PIN vault:', e);
            // We don't throw here as long as the primary backup succeeded
        }

        return space;
    }

    /**
     * Ensure a space exists in Firestore (create if it doesn't)
     * Used when local spaces need to be synced to cloud for invites
     */
    async ensureSpaceInFirestore(spaceId: string, name: string): Promise<Space> {
        const encryptionService = EncryptionService.getInstance();

        // Check if it already exists
        const existing = await this.getSpace(spaceId);
        if (existing) {
            // "Upgrade" scenario: If it's a cloud space but we don't have a key locally, 
            // generate one if we are the owner.
            if (!encryptionService.getSpaceKey(spaceId) && existing.ownerId === this.getCurrentUser().uid) {
                const spaceKey = await encryptionService.generateSpaceKey();
                await encryptionService.setSpaceKey(spaceId, spaceKey);

                // Security: Backup key to profile
                await this.saveEncryptedSpaceKeyToProfile(this.getCurrentUser().uid, spaceId, spaceKey);

                // Mark as encrypted if not already
                if (!existing.isEncrypted) {
                    await updateDoc(doc(db, 'spaces', spaceId), { isEncrypted: true });
                    existing.isEncrypted = true;
                }
            }
            return existing;
        }

        // Create it with the specified ID
        const user = this.getCurrentUser();
        const now = new Date().toISOString();

        // Security: Generate Encryption Key for this new space
        let isEncrypted = false;

        // If we already have a key locally (maybe from manual setup?), use it?
        // Or generate one if missing.
        if (!encryptionService.getSpaceKey(spaceId)) {
            const spaceKey = await encryptionService.generateSpaceKey();
            await encryptionService.setSpaceKey(spaceId, spaceKey);

            // Security: Backup key to profile
            await this.saveEncryptedSpaceKeyToProfile(user.uid, spaceId, spaceKey);

            isEncrypted = true;
        } else {
            isEncrypted = true; // Key exists, so it is encrypted
        }

        const member: SpaceMember = {
            userId: user.uid,
            email: user.email || '',
            displayName: user.displayName || 'Unknown',
            photoURL: user.photoURL || undefined,
            role: 'owner',
            joinedAt: now
        };

        const space: Space = {
            id: spaceId,
            name,
            ownerId: user.uid,
            createdAt: now,
            members: [member],
            memberIds: [user.uid],
            isEncrypted: isEncrypted
        };

        await setDoc(doc(db, 'spaces', spaceId), {
            ...space,
            memberRoles: this.buildMemberRoles(space.members),
            createdAt: serverTimestamp()
        });

        await this.activityLog.log(spaceId, 'create', 'space', spaceId, name);

        return space;
    }

    /**
     * Get a specific space by ID
     */
    async getSpace(spaceId: string): Promise<Space | null> {
        const docSnap = await getDoc(doc(db, 'spaces', spaceId));
        if (!docSnap.exists()) return null;
        return this.docToSpace(docSnap);
    }

    /**
     * Get all spaces the current user is a member of
     */
    async getSpacesForUser(): Promise<Space[]> {
        const user = this.getCurrentUser();

        // Use array-contains query on memberIds for efficient and secure querying
        const q = query(
            collection(db, 'spaces'),
            where('memberIds', 'array-contains', user.uid)
        );
        const snapshot = await getDocs(q);

        const spaces: Space[] = [];
        snapshot.forEach(docSnap => {
            spaces.push(this.docToSpace(docSnap));
        });

        return spaces;
    }

    /**
     * Update space name
     */
    async updateSpaceName(spaceId: string, newName: string): Promise<void> {
        const user = this.getCurrentUser();
        const space = await this.getSpace(spaceId);

        if (!space) throw new Error('Space not found');

        const member = space.members.find(m => m.userId === user.uid);
        if (!member || member.role === 'viewer') {
            throw new Error('You do not have permission to edit this space');
        }

        await updateDoc(doc(db, 'spaces', spaceId), { name: newName });
        await this.activityLog.log(spaceId, 'update', 'space', spaceId, newName);
    }

    /**
     * Delete a space permanently (owner only, requires confirmation)
     */
    async deleteSpace(spaceId: string, confirmationText: string): Promise<void> {
        const user = this.getCurrentUser();
        const space = await this.getSpace(spaceId);

        if (!space) throw new Error('Space not found');
        if (space.ownerId !== user.uid) {
            throw new Error('Only the owner can delete a space');
        }

        const expectedConfirmation = `delete ${space.name}`;
        if (confirmationText.toLowerCase() !== expectedConfirmation.toLowerCase()) {
            throw new Error(`Please type "delete ${space.name}" to confirm`);
        }

        // Delete all subcollections first
        const batch = writeBatch(db);

        const subcollections = ['transactions', 'assets', 'budgets', 'reminders', 'activityLog'];
        for (const subcol of subcollections) {
            const snapshot = await getDocs(collection(db, `spaces/${spaceId}/${subcol}`));
            snapshot.forEach(doc => batch.delete(doc.ref));
        }

        // Delete the space document
        batch.delete(doc(db, 'spaces', spaceId));

        await batch.commit();
    }

    // ===== Member Management =====

    /**
     * Get user's role in a space
     */
    getUserRole(space: Space, userId: string): SpaceRole | null {
        const member = space.members.find(m => m.userId === userId);
        return member?.role || null;
    }

    /**
     * Remove a member from space (owner only, cannot remove self)
     */
    async removeMember(spaceId: string, targetUserId: string): Promise<void> {
        const user = this.getCurrentUser();
        const space = await this.getSpace(spaceId);

        if (!space) throw new Error('Space not found');
        if (space.ownerId !== user.uid) {
            throw new Error('Only the owner can remove members');
        }
        if (targetUserId === user.uid) {
            throw new Error('Owner cannot remove themselves. Transfer ownership first.');
        }

        const targetMember = space.members.find(m => m.userId === targetUserId);
        if (!targetMember) throw new Error('Member not found in this space');

        const updatedMembers = space.members.filter(m => m.userId !== targetUserId);
        const updatedMemberIds = updatedMembers.map(m => m.userId);

        await updateDoc(doc(db, 'spaces', spaceId), {
            members: updatedMembers,
            memberIds: updatedMemberIds,
            memberRoles: this.buildMemberRoles(updatedMembers)
        });
        await this.activityLog.log(spaceId, 'remove_member', 'member', targetUserId, targetMember.displayName);
    }

    /**
     * Transfer ownership to another member
     */
    async transferOwnership(spaceId: string, newOwnerId: string): Promise<void> {
        const user = this.getCurrentUser();
        const space = await this.getSpace(spaceId);

        if (!space) throw new Error('Space not found');
        if (space.ownerId !== user.uid) {
            throw new Error('Only the owner can transfer ownership');
        }
        if (newOwnerId === user.uid) {
            throw new Error('You are already the owner');
        }

        const newOwner = space.members.find(m => m.userId === newOwnerId);
        if (!newOwner) throw new Error('New owner must be a member of this space');

        // Update member roles
        const updatedMembers = space.members.map(m => {
            if (m.userId === user.uid) {
                return { ...m, role: 'editor' as SpaceRole }; // Old owner becomes editor
            }
            if (m.userId === newOwnerId) {
                return { ...m, role: 'owner' as SpaceRole };
            }
            return m;
        });

        await updateDoc(doc(db, 'spaces', spaceId), {
            ownerId: newOwnerId,
            members: updatedMembers,
            memberRoles: this.buildMemberRoles(updatedMembers)
        });

        await this.activityLog.log(spaceId, 'transfer_ownership', 'member', newOwnerId, newOwner.displayName);
    }

    /**
     * Leave a space (non-owners only)
     */
    async leaveSpace(spaceId: string): Promise<void> {
        const user = this.getCurrentUser();
        const space = await this.getSpace(spaceId);

        if (!space) throw new Error('Space not found');
        if (space.ownerId === user.uid) {
            throw new Error('Owner cannot leave. Transfer ownership first.');
        }

        const updatedMembers = space.members.filter(m => m.userId !== user.uid);
        const updatedMemberIds = updatedMembers.map(m => m.userId);

        await updateDoc(doc(db, 'spaces', spaceId), {
            members: updatedMembers,
            memberIds: updatedMemberIds,
            memberRoles: this.buildMemberRoles(updatedMembers)
        });
        await this.activityLog.log(spaceId, 'leave', 'member', user.uid, user.displayName || 'Unknown');
    }

    /**
     * Update a member's role
     */
    async updateMemberRole(spaceId: string, targetUserId: string, newRole: SpaceRole): Promise<void> {
        const user = this.getCurrentUser();
        const space = await this.getSpace(spaceId);

        if (!space) throw new Error('Space not found');
        if (space.ownerId !== user.uid) {
            throw new Error('Only the owner can change roles');
        }
        if (newRole === 'owner') {
            throw new Error('Use transferOwnership to change the owner');
        }
        if (targetUserId === user.uid) {
            throw new Error('Cannot change your own role');
        }

        const updatedMembers = space.members.map(m => {
            if (m.userId === targetUserId) {
                return { ...m, role: newRole };
            }
            return m;
        });

        await updateDoc(doc(db, 'spaces', spaceId), {
            members: updatedMembers,
            memberRoles: this.buildMemberRoles(updatedMembers)
        });
    }

    // ===== Invitation System =====

    /**
     * Generate a single-use invite link (3-day expiry)
     */
    async generateInvite(spaceId: string): Promise<SpaceInvite> {
        const user = this.getCurrentUser();
        const space = await this.getSpace(spaceId);

        if (!space) throw new Error('Space not found');

        const member = space.members.find(m => m.userId === user.uid);
        if (!member || member.role === 'viewer') {
            throw new Error('You do not have permission to invite members');
        }

        const code = this.generateInviteCode();
        const now = new Date();
        const expiresAt = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000); // 3 days

        const invite: SpaceInvite = {
            code,
            spaceId,
            spaceName: space.name,
            createdBy: user.uid,
            createdByName: user.displayName || 'Unknown',
            createdAt: now.toISOString(),
            expiresAt: expiresAt.toISOString(),
            used: false
        };

        await setDoc(doc(db, 'invites', code), {
            ...invite,
            createdAt: serverTimestamp(),
            expiresAt: Timestamp.fromDate(expiresAt)
        });

        await this.activityLog.log(spaceId, 'invite', 'member', code, 'Invite link generated');

        return invite;
    }

    /**
     * Get invite details by code
     */
    async getInvite(code: string): Promise<SpaceInvite | null> {
        const docSnap = await getDoc(doc(db, 'invites', code));
        if (!docSnap.exists()) return null;

        const data = docSnap.data();
        return {
            code: docSnap.id,
            spaceId: data.spaceId,
            spaceName: data.spaceName,
            createdBy: data.createdBy,
            createdByName: data.createdByName,
            createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
            expiresAt: data.expiresAt?.toDate?.()?.toISOString() || data.expiresAt,
            used: data.used
        };
    }

    /**
     * Accept an invite and join the space
     */
    async acceptInvite(code: string): Promise<Space> {
        const user = this.getCurrentUser();
        const invite = await this.getInvite(code);

        if (!invite) throw new Error('Invalid invite code');
        if (invite.used) throw new Error('This invite has already been used');

        const expiresAt = new Date(invite.expiresAt);
        if (new Date() > expiresAt) {
            throw new Error('This invite has expired');
        }

        const space = await this.getSpace(invite.spaceId);
        if (!space) throw new Error('Space no longer exists');

        // Check if already a member
        if (space.members.some(m => m.userId === user.uid)) {
            // Check if they are just a viewer or left? 
            // If they are already a member, mostly we just return the space.
            // But the UI might want to know they "accepted" it?
            throw new Error('You are already a member of this space');
        }

        // Add user as editor
        const newMember: SpaceMember = {
            userId: user.uid,
            email: user.email || '',
            displayName: user.displayName || 'Unknown',
            photoURL: user.photoURL || undefined,
            role: 'editor',
            joinedAt: new Date().toISOString()
        };

        const updatedMembers = [...space.members, newMember];
        const updatedMemberIds = updatedMembers.map(m => m.userId);

        // Update space and mark invite as used
        await updateDoc(doc(db, 'spaces', invite.spaceId), {
            members: updatedMembers,
            memberIds: updatedMemberIds,
            memberRoles: this.buildMemberRoles(updatedMembers)
        });
        await updateDoc(doc(db, 'invites', code), { used: true });

        await this.activityLog.log(invite.spaceId, 'join', 'member', user.uid, user.displayName || 'Unknown');

        return { ...space, members: updatedMembers };
    }

    /**
     * Get the invite link URL with Magic Key if available
     */
    async getInviteLink(code: string, spaceId: string): Promise<string> {
        const baseUrl = window.location.origin;
        let url = `${baseUrl}/invite?code=${code}`;

        // Security: Append the encryption key to the URL hash (fragment)
        // so it is NOT sent to the server, but available to the JS client.
        const encryptionService = EncryptionService.getInstance();
        const key = encryptionService.getSpaceKey(spaceId);

        if (key) {
            const keyStr = await encryptionService.exportKeyToString(key);
            url += `#key=${encodeURIComponent(keyStr)}`;
        }

        return url;
    }

    // ===== User Profile =====

    /**
     * Get or create user profile (including default personal space)
     */
    async getOrCreateUserProfile(): Promise<{ profile: UserProfile; space: Space }> {
        const user = this.getCurrentUser();

        const profileDoc = await getDoc(doc(db, 'users', user.uid));

        if (profileDoc.exists()) {
            // Security: Auto-restore space keys if possible
            await this.restoreSpaceKeysFromProfile();

            const profile = profileDoc.data() as UserProfile;
            const space = await this.getSpace(profile.defaultSpaceId);
            if (space) {
                return { profile, space };
            }
        }

        // Create new personal space
        const space = await this.createSpace('Personal');

        const profile: UserProfile = {
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName || 'Unknown',
            photoURL: user.photoURL || undefined,
            defaultSpaceId: space.id,
            createdAt: new Date().toISOString()
        };

        await setDoc(doc(db, 'users', user.uid), {
            ...profile,
            createdAt: serverTimestamp()
        });

        return { profile, space };
    }

    // ===== Helpers =====

    /**
     * Encrypt space key with Master Key and save to User Profile.
     * Public so it can be called during initialization to repair missing backups.
     */
    async saveEncryptedSpaceKeyToProfile(userId: string, spaceId: string, spaceKey: CryptoKey): Promise<void> {
        // 1. PIN Vault Backup (Preferred in new architecture)
        try {
            const pin = (window as any).__TEMP_PIN__;
            if (pin) {
                const encryption = EncryptionService.getInstance();
                const updatedPinData = await encryption.saveKeysWithPIN(pin);
                await this.savePinVaultToProfile(userId, updatedPinData);
            }
        } catch (e) {
            console.warn('[KeyBackup] PIN vault sync failed:', e);
        }

        // 2. Legacy Backup (Encrypted with Master Key from Drive)
        // This is kept for backward compatibility and as a secondary backup.
        const authService = AuthService.getInstance();
        const token = authService.getAccessToken();

        if (!token) {
            console.warn('[KeyBackup] Google Token missing, skipping legacy backup');
            return;
        }
        const keyService = GoogleDriveKeyService.getInstance();
        const masterKey = await keyService.getOrCreateKey(token);

        // 2. Encrypt Space Key
        const encryptionService = EncryptionService.getInstance();
        const encryptedKey = await encryptionService.encryptSpaceKey(spaceKey, masterKey);

        // 3. Save to User Profile
        // Use setDoc with merge to ensure we don't overwrite other fields
        // and to create the doc if it somehow doesn't exist (though it should)
        const userRef = doc(db, 'users', userId);
        await setDoc(userRef, {
            encryptedSpaceKeys: {
                [spaceId]: encryptedKey
            }
        }, { merge: true });

        console.log(`Saved encrypted key for space ${spaceId} to user profile`);
    }

    /**
     * Save the PIN-wrapped keys vault to the user profile for cross-device sync.
     */
    async savePinVaultToProfile(userId: string, vault: Required<UserProfile>['pinVault']): Promise<void> {
        const userRef = doc(db, 'users', userId);
        await updateDoc(userRef, {
            pinVault: vault
        });
        console.log('[SpaceService] PIN Vault synced to cloud profile');
    }

    /**
     * Get the PIN-wrapped keys vault from the user profile.
     */
    async getPinVaultFromProfile(userId: string): Promise<UserProfile['pinVault']> {
        const profileDoc = await getDoc(doc(db, 'users', userId));
        if (!profileDoc.exists()) return undefined;
        return (profileDoc.data() as UserProfile).pinVault;
    }

    /**
     * Helper: Decrypt and restore space keys from User Profile
     */
    async restoreSpaceKeysFromProfile(): Promise<{ restored: number; failed: number; total: number }> {
        const result = { restored: 0, failed: 0, total: 0 };

        try {
            const user = this.getCurrentUser();
            const profileDoc = await getDoc(doc(db, 'users', user.uid));

            if (!profileDoc.exists()) return result;
            const profile = profileDoc.data() as UserProfile;

            if (!profile.encryptedSpaceKeys) return result;

            const authService = AuthService.getInstance();
            const token = authService.getAccessToken();
            if (!token) {
                console.error('[KeyRestore] No Google Access Token. Cannot restore keys.');
                // Count all as failed
                result.total = Object.keys(profile.encryptedSpaceKeys).length;
                result.failed = result.total;
                return result;
            }

            const keyService = GoogleDriveKeyService.getInstance();
            const masterKey = await keyService.getOrCreateKey(token);

            const encryptionService = EncryptionService.getInstance();

            for (const [spaceId, encryptedKey] of Object.entries(profile.encryptedSpaceKeys)) {
                result.total++;
                // Only restore if we don't have it already
                if (!encryptionService.getSpaceKey(spaceId)) {
                    try {
                        const spaceKey = await encryptionService.decryptSpaceKey(encryptedKey, masterKey);
                        await encryptionService.setSpaceKey(spaceId, spaceKey);
                        console.log(`[KeyRestore] ✅ Restored key for space ${spaceId}`);
                        result.restored++;
                    } catch (e) {
                        console.error(`[KeyRestore] ❌ Failed to decrypt key for space ${spaceId}`, e);
                        result.failed++;
                    }
                } else {
                    result.restored++; // Already had it
                }
            }

            // Safety Net: Check for keys in memory that are MISSING from the profile
            // This auto-repairs the case where a key was generated but never backed up
            const spaces = await this.getSpacesForUser();
            for (const space of spaces) {
                const memoryKey = encryptionService.getSpaceKey(space.id);
                if (space.isEncrypted && !profile.encryptedSpaceKeys?.[space.id]) {
                    if (memoryKey) {
                        // KEY IS IN MEMORY BUT NOT IN PROFILE — auto-backup now!
                        try {
                            console.warn(`[KeyRestore] 🔧 Auto-backing up in-memory key for space ${space.id} to profile`);
                            await this.saveEncryptedSpaceKeyToProfile(user.uid, space.id, memoryKey);
                            console.log(`[KeyRestore] ✅ Successfully backed up key for space ${space.id}`);
                            result.restored++;
                            result.total++;
                        } catch (backupErr) {
                            console.error(`[KeyRestore] ❌ Failed to auto-backup key for space ${space.id}`, backupErr);
                            result.failed++;
                            result.total++;
                        }
                    } else {
                        // Key is missing from BOTH memory and profile — truly lost
                        console.error(`[KeyRestore] ❌ CRITICAL: Space ${space.id} key missing from both memory and profile`);
                        result.failed++;
                        result.total++;
                    }
                }
            }

        } catch (e) {
            console.error('[KeyRestore] Failed to restore space keys', e);
        }

        console.log(`[KeyRestore] Summary: ${result.restored}/${result.total} restored, ${result.failed} failed`);
        return result;
    }

    private generateInviteCode(): string {
        // Generate a readable 8-character code
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Excluding confusing chars
        let code = '';
        for (let i = 0; i < 8; i++) {
            code += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return code;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    private docToSpace(doc: any): Space {
        const data = doc.data();
        return {
            id: doc.id,
            name: data.name,
            ownerId: data.ownerId,
            createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
            members: data.members || [],
            memberIds: data.memberIds || [],
            isEncrypted: data.isEncrypted || false,
            salt: data.salt
        };
    }
}
