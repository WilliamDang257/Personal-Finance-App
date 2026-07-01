import type { StateCreator } from 'zustand';
import type { AppSettings } from '../../types';
import { AuthService } from '../../services/auth/authService';
import { EncryptionService } from '../../services/security/EncryptionService';
import { SpaceService } from '../../services/space/SpaceService';

// Define the slice state and actions
export interface UISlice {
    // Mobile Menu
    isMobileMenuOpen: boolean;
    setMobileMenuOpen: (open: boolean) => void;

    // Guide Tour
    activeGuide: string | null;
    currentStep: number;
    startGuide: (guideId: string) => void;
    nextStep: () => void;
    prevStep: () => void;
    stopGuide: () => void;
    setGuideStep: (step: number) => void;

    // Security (Google Drive E2EE)
    isLocked: boolean;
    initializeEncryption: (forceGoogle?: boolean) => Promise<void>;
    restoreEncryptionSession: () => Promise<boolean>;
    unlockUI: () => Promise<void>;
    lock: () => void;
}

// Need a way to access settings from the main store for persistence
// We can use a generic approach where we assume the merged state has 'settings'
interface StoreWithSettings {
    settings: AppSettings;
    isLocked: boolean;
    refreshData: () => Promise<void>;
}

export const createUISlice: StateCreator<
    StoreWithSettings & UISlice,
    [],
    [],
    UISlice
> = (set, get) => ({
    // Mobile Menu
    isMobileMenuOpen: false,
    setMobileMenuOpen: (open) => set({ isMobileMenuOpen: open }),

    // Guide Tour
    activeGuide: null,
    currentStep: 0,
    startGuide: (guideId: string) => {
        set({
            activeGuide: guideId,
            currentStep: 0
        });
    },
    nextStep: () => set((state) => ({ currentStep: state.currentStep + 1 })),
    prevStep: () => set((state) => ({ currentStep: Math.max(0, state.currentStep - 1) })),
    stopGuide: () => {
        set({
            activeGuide: null,
            currentStep: 0
        });
    },
    setGuideStep: (step) => set({ currentStep: step }),

    // Security (Google Drive E2EE)
    isLocked: true, // Locked by default until encryption is initialized

    initializeEncryption: async (forceGoogle = false) => {
        try {
            // 2. Check if we have PIN configuration (Local or Cloud-Synced)
            const settings = get().settings;
            const pinConfig = settings?.security?.pin;
            const encryptionService = EncryptionService.getInstance();
            const hasLocalPINKeys = encryptionService.hasPINKeys();
            const hasCloudPINKeys = !!pinConfig?.encryptedKeys;

            if (!forceGoogle && pinConfig?.salt && (hasLocalPINKeys || hasCloudPINKeys)) {
                console.log('[Unlock] PIN-based unlock is available. Skipping Drive initialization.');
                // App stays locked, LockScreen will handle PIN entry
                return;
            }
            
            // 3. Need fresh master key from Google Drive (Legacy/Fallback flow)
            const authService = AuthService.getInstance();
            await authService.initializeEncryption();

            // Enforce E2EE: Restore Space Keys after Auth (includes auto-backup safety net)
            const result = await SpaceService.getInstance().restoreSpaceKeysFromProfile();
            console.log('[Unlock] Key restore result:', result);

            // CRITICAL: Verify we actually have the key for the active space
            const activeSpaceId = get().settings?.activeSpace;
            
            // Fetch fresh space list from SpaceService as local settings might be out of sync
            const allSpaces = await SpaceService.getInstance().getSpacesForUser();
            const activeSpaceConfig = allSpaces.find(s => s.id === activeSpaceId) || 
                                     get().settings?.spaces?.find((s: any) => s.id === activeSpaceId);

            if (activeSpaceId && !encryptionService.isSpaceUnlocked(activeSpaceId)) {
                console.error(`[Unlock] Active space ${activeSpaceId} key still missing after restore`);
                
                if ((activeSpaceConfig as any)?.storageMode === 'local') {
                    set({ isLocked: false });
                    await get().refreshData();
                    return;
                }

                // Try to find ANY fallback space that is accessible
                const fallbackSpace = allSpaces.find(s => (s as any).storageMode === 'local' || encryptionService.isSpaceUnlocked(s.id));
                
                if (fallbackSpace) {
                    console.warn(`[Unlock] Falling back to space '${fallbackSpace.name}' (${fallbackSpace.id})`);
                    if ((get() as any).updateSettings) {
                        (get() as any).updateSettings({ activeSpace: fallbackSpace.id });
                    }
                    set({ isLocked: false });
                    await get().refreshData();
                    return;
                }

                // Resilience: Instead of hard-blocking the user, we unlock and let them handle the missing key
                // in the Settings or by switching spaces.
                console.warn(`[Unlock] Active space ${activeSpaceId} key is missing or corrupted. Unlocking with limited access.`);
                set({ isLocked: false });
                return;
            }

            // After successful initialization, unlock
            set({ isLocked: false });

            // 2. Auto-save keys with PIN if PIN is configured (Sync to Cloud)
            if (pinConfig?.salt) {
                try {
                    const pin = (window as any).__TEMP_PIN__; // Use the PIN used to unlock if available
                    if (pin) {
                        const updatedPinData = await encryptionService.saveKeysWithPIN(pin);
                        // Keep local settings in sync so next PIN unlock uses the correct salt/verifier
                        (get() as any).updateSettings({
                            security: {
                                ...(get() as any).settings?.security,
                                pin: updatedPinData
                            }
                        });
                        // Sync to Cloud User Profile
                        const user = AuthService.getInstance().getCurrentUser();
                        if (user) {
                            await SpaceService.getInstance().savePinVaultToProfile(user.uid, updatedPinData);
                        }
                        console.log('[PIN] PIN vault synced to cloud profile and local settings');
                    } else {
                        console.log('[PIN] Skipping cloud sync (no PIN in session)');
                    }
                } catch (e) {
                    console.warn('[PIN] Failed to sync PIN vault to cloud:', e);
                }
            }

            // Trigger data refresh to decrypt content
            await get().refreshData();
        } catch (error) {
            console.error('Failed to initialize encryption:', error);
            // DO NOT blindly unlock — stay locked so user can retry
            const securityEnabled = get().settings?.security?.enabled;
            const activeSpaceId = get().settings?.activeSpace;
            const activeSpaceConfig = get().settings?.spaces?.find(
                (s: { id: string }) => s.id === activeSpaceId
            );
            const isCloudSpace = (activeSpaceConfig as any)?.storageMode === 'cloud';
            if (!securityEnabled && !isCloudSpace) {
                set({ isLocked: false });
            }
            // Re-throw so the UI can show the error
            throw error;
        }
    },

    restoreEncryptionSession: async () => {
        try {
            const encryption = EncryptionService.getInstance();
            const settings = get().settings;
            
            // Priority 1: Check if keys are already in memory (e.g. state preserved)
            if (encryption.isEncryptionEnabled()) {
                const activeSpaceId = settings?.activeSpace;
                if (!activeSpaceId || encryption.isSpaceUnlocked(activeSpaceId)) {
                    set({ isLocked: false });
                    return true;
                }
            }

            // Priority 2: Try to restore from sessionStorage (active browser tab)
            if (await encryption.restoreKeys()) {
                const activeSpaceId = settings?.activeSpace;
                if (!activeSpaceId || encryption.isSpaceUnlocked(activeSpaceId)) {
                    set({ isLocked: false });
                    return true;
                }
            }

            // Priority 3: Check if we have a PIN local cache (needs manual unlock)
            if (encryption.hasPINKeys() && settings.security?.pin) {
                set({ isLocked: true });
                return true; // We have a session we CAN restore with PIN
            }

            // Priority 4: Check if we have a Cloud PIN Vault (needs manual unlock)
            if (settings.security?.pin?.encryptedKeys) {
                set({ isLocked: true });
                return true; 
            }

            return false;
        } catch (error) {
            console.error('Failed to restore encryption session:', error);
            return false;
        }
    },

    // Simple unlock used by PIN verification (keys are already restored)
    unlockUI: async () => {
        set({ isLocked: false });
        await get().refreshData();
    },

    lock: () => {
        console.trace("[uiSlice] lock() called");
        EncryptionService.getInstance().lock();
        set({ isLocked: true });
    },
});
