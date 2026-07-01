import { useState } from 'react';
import { Shield, ShieldCheck, ShieldOff, Loader2, KeyRound } from 'lucide-react';
import type { AppSettings } from '../../../types';
import { EncryptionService } from '../../../services/security/EncryptionService';
import { AuthService } from '../../../services/auth/authService';
import { GoogleDriveKeyService } from '../../../services/security/GoogleDriveKeyService';
import { PINSetupDialog } from '../../../components/auth/PINSetupDialog';

interface SettingsProps {
    settings: AppSettings;
    updateSettings: (settings: Partial<AppSettings>) => void;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    t: any;
}

export function SecuritySettings({ settings, updateSettings, t }: SettingsProps) {
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [showPINDialog, setShowPINDialog] = useState(false);

    const isCloudMode = settings.storageMode === 'cloud';
    // Cloud mode enforces encryption
    const isEnabled = isCloudMode || (settings.security?.enabled ?? false);
    const isUnlocked = EncryptionService.getInstance().isUnlocked();
    const isAuthenticated = AuthService.getInstance().isAuthenticated();
    const hasPIN = !!settings.security?.pin;

    const handleToggleEncryption = async () => {
        if (isCloudMode) return; // Cannot toggle in cloud mode

        setError('');
        setIsLoading(true);

        try {
            if (!isEnabled) {
                // --- ENABLE ENCRYPTION ---
                if (!isAuthenticated) {
                    setError('You must be signed in with Google to enable encryption.');
                    setIsLoading(false);
                    return;
                }

                const accessToken = AuthService.getInstance().getAccessToken();
                if (!accessToken) {
                    setError('Google access token not available. Please sign out and sign in again.');
                    setIsLoading(false);
                    return;
                }

                // Generate and upload key to Google Drive
                const keyService = GoogleDriveKeyService.getInstance();
                const key = await keyService.getOrCreateKey(accessToken);

                // Set the session key for encryption
                const encryption = EncryptionService.getInstance();
                encryption.setSessionKey(key);
                encryption.setEncryptionEnabled(true);

                // Update settings to reflect enabled state
                updateSettings({
                    security: { enabled: true }
                });
            } else {
                // --- DISABLE ENCRYPTION ---
                if (!confirm('Warning: You are about to disable encryption.\n\nYour data will be decrypted and stored as plain text. This may expose your financial data if your device is compromised.\n\nAre you sure you want to continue?')) {
                    setIsLoading(false);
                    return;
                }

                // Disable encryption in the service first
                const encryption = EncryptionService.getInstance();
                encryption.setEncryptionEnabled(false);
                encryption.clearPINKeys();

                // Update settings (this triggers a save which will store data as plaintext)
                updateSettings({
                    security: { enabled: false, pin: undefined }
                });

                // Optionally delete the key from Google Drive
                const accessToken = AuthService.getInstance().getAccessToken();
                if (accessToken) {
                    try {
                        await GoogleDriveKeyService.getInstance().deleteKeyFromDrive(accessToken);
                    } catch (e) {
                        console.warn('Could not delete key from Drive:', e);
                    }
                }

                // Clear the session key
                encryption.lock();
            }
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } catch (e: any) {
            console.error('Toggle encryption failed:', e);
            if (e.message && e.message.includes('403')) {
                setError('Permission denied. Please Sign Out and Sign In again to grant Google Drive access.');
            } else {
                setError('Failed to update encryption settings. Please try again.');
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handlePINSetup = async (pin: string) => {
        const encryption = EncryptionService.getInstance();
        const pinData = await encryption.saveKeysWithPIN(pin);
        updateSettings({
            security: {
                ...settings.security,
                pin: pinData
            }
        });
        setShowPINDialog(false);
    };

    const handleRemovePIN = () => {
        if (!confirm('Remove PIN? You will need to re-authenticate with Google to unlock after closing the app.')) return;
        EncryptionService.getInstance().clearPINKeys();
        updateSettings({
            security: {
                ...settings.security,
                pin: undefined
            }
        });
    };

    return (
        <div id="security-settings" className="rounded-xl border bg-card p-6 shadow-sm h-fit">
            <PINSetupDialog
                isOpen={showPINDialog}
                onComplete={handlePINSetup}
                onCancel={() => setShowPINDialog(false)}
                mode={hasPIN ? 'change' : 'setup'}
            />

            <h3 className="font-semibold mb-4 flex items-center gap-2">
                <Shield className="h-4 w-4" />
                {t.settings.security?.title || 'Security'}
            </h3>
            <div className="space-y-4">
                {/* Encryption Toggle */}
                <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                        <label className="text-sm font-medium">
                            {t.settings.security?.enableEncryption || 'End-to-End Encryption'}
                            {isCloudMode && <span className="ml-2 text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">Enforced</span>}
                        </label>
                        <p className="text-xs text-muted-foreground">
                            {isCloudMode
                                ? "Encryption is mandatory for cloud spaces to ensure your privacy."
                                : "Encrypt your financial data using a key stored in your Google Drive."}
                        </p>
                    </div>
                    <button
                        onClick={handleToggleEncryption}
                        disabled={isLoading || isCloudMode}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${isEnabled
                            ? 'bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20'
                            : 'bg-primary text-primary-foreground hover:bg-primary/90'
                            } disabled:opacity-50 disabled:cursor-not-allowed`}
                    >
                        {isLoading ? (
                            <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Processing...
                            </>
                        ) : isCloudMode ? (
                            <>
                                <ShieldCheck className="h-4 w-4" />
                                Active
                            </>
                        ) : isEnabled ? (
                            <>
                                <ShieldOff className="h-4 w-4" />
                                Disable
                            </>
                        ) : (
                            <>
                                <ShieldCheck className="h-4 w-4" />
                                Enable
                            </>
                        )}
                    </button>
                </div>

                {/* Status Card */}
                {isEnabled && (
                    <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-lg">
                        <div className="flex items-center gap-2 mb-2">
                            <ShieldCheck className="h-5 w-5 text-emerald-500" />
                            <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                                Encryption Active {isCloudMode && '(Managed)'}
                            </span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Your data is encrypted with AES-256-GCM. The encryption key is securely stored in your
                            Google Drive's hidden app folder. Only this app can access it.
                        </p>
                        {isUnlocked && (
                            <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">
                                🔓 Session unlocked — data is readable
                            </p>
                        )}
                    </div>
                )}

                {/* PIN Management */}
                {isEnabled && isUnlocked && (
                    <div className="p-4 bg-card border border-border rounded-lg">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <KeyRound className="h-4 w-4 text-primary" />
                                <div>
                                    <p className="text-sm font-medium">PIN Lock</p>
                                    <p className="text-xs text-muted-foreground">
                                        {hasPIN ? 'PIN is set — unlock quickly without Google' : 'Set a PIN to unlock without Google Sign-In'}
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                {hasPIN && (
                                    <button
                                        onClick={handleRemovePIN}
                                        className="px-3 py-1.5 text-xs text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                                    >
                                        Remove
                                    </button>
                                )}
                                <button
                                    onClick={() => setShowPINDialog(true)}
                                    className="px-3 py-1.5 text-xs bg-primary/10 text-primary hover:bg-primary/20 rounded-lg transition-colors font-medium"
                                >
                                    {hasPIN ? 'Change PIN' : 'Set PIN'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {!isEnabled && (
                    <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-lg">
                        <div className="flex items-center gap-2 mb-2">
                            <ShieldOff className="h-5 w-5 text-amber-500" />
                            <span className="text-sm font-semibold text-amber-600 dark:text-amber-400">
                                Not Encrypted
                            </span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Your data is stored as plain text. Enable encryption to protect your financial data.
                            {!isAuthenticated && (
                                <span className="block mt-1 text-amber-600 dark:text-amber-400">
                                    ⚠️ Sign in with Google first to enable encryption.
                                </span>
                            )}
                        </p>
                    </div>
                )}

                {/* Error Display */}
                {error && (
                    <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
                        <p className="text-xs text-destructive">{error}</p>
                    </div>
                )}
            </div>
        </div>
    );
}
