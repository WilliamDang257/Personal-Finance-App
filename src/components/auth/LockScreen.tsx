import { useState, useEffect } from 'react';
import { useStore } from '../../hooks/useStore';
import { 
    Lock, 
    AlertCircle, 
    KeyRound, 
    ArrowRight as ArrowRightIcon, 
    Delete as DeleteIcon,
    Mail, 
    Loader2, 
    ChevronLeft 
} from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';
import { AuthService } from '../../services/auth/authService';
import { EncryptionService } from '../../services/security/EncryptionService';
import { Button } from '../ui/Button';

export function LockScreen() {
    const { settings, initializeEncryption, activeSpace } = useStore();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [pin, setPin] = useState('');
    const [failCount, setFailCount] = useState(0);
    const [showGoogleFallback, setShowGoogleFallback] = useState(false);
    const { t } = useTranslation();

    const currentSpace = activeSpace();
    const isCloudSpace = currentSpace?.storageMode === 'cloud';
    const shouldShow = settings.security?.enabled || isCloudSpace;
    const hasPIN = !!settings.security?.pin;
    const hasLocalKeys = EncryptionService.getInstance().hasPINKeys();
    const hasCloudKeys = !!settings.security?.pin?.encryptedKeys;
    const canUnlockWithPIN = hasPIN && (hasLocalKeys || hasCloudKeys);

    // Auto-unlock: if we have an access token and no PIN is set, try direct key restore
    useEffect(() => {
        if (!shouldShow || canUnlockWithPIN) return;
        const authService = AuthService.getInstance();
        if (authService.getAccessToken()) {
            setLoading(true);
            initializeEncryption()
                .catch((e) => {
                    console.error('Auto-unlock failed:', e);
                    setError('Failed to restore encryption. Click Unlock to retry.');
                })
                .finally(() => setLoading(false));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [shouldShow, hasPIN]);

    if (!shouldShow) return null;

    const handlePINDigit = (digit: string) => {
        if (pin.length >= 6) return;
        const newPin = pin + digit;
        setPin(newPin);
        setError('');

        if (newPin.length === 6 && settings.security?.pin) {
            tryPINUnlock(newPin);
        }
    };

    const handlePINBackspace = () => {
        setPin(pin.slice(0, -1));
        setError('');
    };

    const handleManualSubmit = () => {
        if (pin.length >= 4) {
            tryPINUnlock(pin);
        }
    };

    const tryPINUnlock = async (pinValue: string) => {
        if (!settings.security?.pin) return;
        setLoading(true);
        try {
            const encryption = EncryptionService.getInstance();
            const ok = await encryption.restoreKeysWithPIN(
                pinValue,
                settings.security.pin.salt,
                settings.security.pin.verifier,
                settings.security.pin.encryptedKeys
            );
            if (ok) {
                (window as any).__TEMP_PIN__ = pinValue;
                const activeSpaceId = settings.activeSpace;
                if (activeSpaceId && !encryption.isSpaceUnlocked(activeSpaceId)) {
                    setError('PIN correct, but the key for this space is missing. Use Google to restore it.');
                    setShowGoogleFallback(true);
                    return;
                }
                await useStore.getState().unlockUI();
            } else {
                const newCount = failCount + 1;
                setFailCount(newCount);
                setPin('');
                if (newCount >= 3) {
                    setError('Too many attempts. Use Google to unlock.');
                    setShowGoogleFallback(true);
                } else {
                    setError(`Wrong PIN. ${3 - newCount} attempt${3 - newCount > 1 ? 's' : ''} remaining.`);
                }
            }
        } catch (e: any) {
            console.error('PIN unlock error:', e);
            setError(e.message || 'Unlock failed. Please try again.');
            setPin('');
        } finally {
            setLoading(false);
        }
    };

    const handleGoogleUnlock = async () => {
        setLoading(true);
        setError('');
        try {
            if (pin && pin.length >= 4) {
                (window as any).__TEMP_PIN__ = pin;
            }
            const authService = AuthService.getInstance();
            await authService.signInWithGoogle();
            await initializeEncryption(true);
        } catch (e: any) {
            console.error('Google unlock failed:', e);
            setError(e.message?.includes('403') 
                ? 'Google Drive permission denied. Please try again.' 
                : 'Authentication failed. Use a different method or try again later.');
        } finally {
            setLoading(false);
        }
    };



    const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '➜', '0', '⌫'];
    const showPINMode = canUnlockWithPIN && !showGoogleFallback;

    return (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-background/80 backdrop-blur-md">
            <div className="w-full max-w-sm px-8 space-y-6 animate-in fade-in zoom-in duration-300">
                <div className="text-center space-y-3">
                    <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center ring-4 ring-background shadow-xl">
                        {showPINMode ? (
                            <KeyRound className="w-8 h-8 text-primary" />
                        ) : (
                            <Lock className="w-8 h-8 text-primary" />
                        )}
                    </div>
                    <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
                        {settings.appName || t.app.title}
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        {showPINMode ? 'Enter your PIN to unlock' : 'Authentication required'}
                    </p>
                </div>

                {error && (
                    <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg flex items-center gap-3">
                        <AlertCircle className="h-4 w-4 text-destructive flex-shrink-0" />
                        <p className="text-sm text-destructive font-medium">{error}</p>
                    </div>
                )}

                {showPINMode ? (
                    <div className="bg-card/50 border border-border/50 p-5 rounded-2xl shadow-sm space-y-4 backdrop-blur-sm">
                        <div className="flex items-center justify-center gap-3 py-2">
                            {Array.from({ length: 6 }).map((_, i) => (
                                <div
                                    key={i}
                                    className={`w-3.5 h-3.5 rounded-full transition-all duration-150 ${i < pin.length
                                        ? 'bg-primary scale-110'
                                        : i < 4
                                            ? 'bg-muted-foreground/20 ring-1 ring-muted-foreground/30'
                                            : 'bg-muted-foreground/10'
                                        }`}
                                />
                            ))}
                        </div>

                        <div className="grid grid-cols-3 gap-3">
                            {digits.map((d, i) => {
                                if (d === '➜') {
                                    return (
                                        <button
                                            key={i}
                                            onClick={handleManualSubmit}
                                            disabled={pin.length < 4 || loading}
                                            className="h-14 rounded-2xl text-lg font-bold bg-primary text-primary-foreground transition-all hover:scale-105 active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center shadow-sm"
                                        >
                                            <ArrowRightIcon className="w-6 h-6" />
                                        </button>
                                    );
                                }
                                if (d === '⌫') {
                                    return (
                                        <button
                                            key={i}
                                            onClick={handlePINBackspace}
                                            disabled={pin.length === 0 || loading}
                                            className="h-14 rounded-2xl text-lg bg-muted/40 hover:bg-muted text-foreground transition-all active:scale-95 disabled:opacity-30 flex items-center justify-center"
                                        >
                                            <DeleteIcon className="w-5 h-5" />
                                        </button>
                                    );
                                }
                                return (
                                    <button
                                        key={i}
                                        onClick={() => handlePINDigit(d)}
                                        disabled={pin.length >= 6 || loading}
                                        className="h-14 rounded-2xl text-xl font-semibold bg-muted/40 hover:bg-primary/10 text-foreground transition-all active:scale-95 disabled:opacity-30"
                                    >
                                        {d}
                                    </button>
                                );
                            })}
                        </div>

                        {loading && (
                            <div className="flex justify-center py-2">
                                <Loader2 className="w-5 h-5 animate-spin text-primary" />
                            </div>
                        )}

                        <div className="pt-2">
                            <button
                                onClick={() => {
                                    setError('');
                                    setShowGoogleFallback(true);
                                }}
                                className="w-full text-xs text-muted-foreground hover:text-primary hover:underline py-1 transition-colors"
                            >
                                Forgot PIN? Unlock with Google
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="bg-card border border-border p-8 rounded-3xl shadow-xl space-y-6 animate-in fade-in zoom-in duration-300">
                        <div className="text-center space-y-2">
                            <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-2">
                                <Mail className="w-6 h-6 text-primary" />
                            </div>
                            <h2 className="text-xl font-bold">Account Recovery</h2>
                            <p className="text-sm text-muted-foreground">
                                Use your Google account to restore access to your encrypted data.
                            </p>
                        </div>

                        <Button
                            onClick={handleGoogleUnlock}
                            disabled={loading}
                            size="lg"
                            className="w-full flex items-center justify-center gap-3 py-6 text-lg rounded-2xl font-bold transition-all shadow-lg"
                        >
                            {loading ? (
                                <Loader2 className="animate-spin h-5 w-5" />
                            ) : (
                                <>
                                    <Mail className="w-5 h-5" />
                                    <span>Restore via Google</span>
                                </>
                            )}
                        </Button>

                        <p className="text-xs text-center text-muted-foreground leading-relaxed px-4">
                            {hasPIN && !hasLocalKeys && !hasCloudKeys
                                ? "No local keys found. We'll attempt to pull your backup from Google Drive."
                                : "This will securely fetch your space keys and re-synchronize your security vault."}
                        </p>

                        <div className="pt-2 border-t border-border/50">
                            <button
                                onClick={() => { setShowGoogleFallback(false); setPin(''); setError(''); setFailCount(0); }}
                                className="w-full text-sm text-muted-foreground hover:text-foreground py-2 transition-colors flex items-center justify-center gap-2"
                            >
                                <ChevronLeft className="w-4 h-4" />
                                Back to PIN
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
