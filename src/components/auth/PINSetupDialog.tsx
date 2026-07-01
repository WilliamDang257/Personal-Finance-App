import { useState, useRef, useEffect } from 'react';
import { Lock, X, ShieldCheck } from 'lucide-react';

interface PINSetupDialogProps {
    isOpen: boolean;
    onComplete: (pin: string) => Promise<void>;
    onCancel: () => void;
    mode?: 'setup' | 'change';
}

export function PINSetupDialog({ isOpen, onComplete, onCancel, mode = 'setup' }: PINSetupDialogProps) {
    const [step, setStep] = useState<'enter' | 'confirm'>('enter');
    const [pin, setPin] = useState('');
    const [confirmPin, setConfirmPin] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
    const MAX_PIN = 6;
    const MIN_PIN = 4;

    useEffect(() => {
        if (isOpen) {
            setStep('enter');
            setPin('');
            setConfirmPin('');
            setError('');
            // Focus first input after render
            setTimeout(() => inputRefs.current[0]?.focus(), 100);
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const currentValue = step === 'enter' ? pin : confirmPin;
    const setCurrentValue = step === 'enter' ? setPin : setConfirmPin;

    const handleDigit = (digit: string) => {
        if (currentValue.length >= MAX_PIN) return;
        const newValue = currentValue + digit;
        setCurrentValue(newValue);
        setError('');
    };

    const handleBackspace = () => {
        setCurrentValue(currentValue.slice(0, -1));
        setError('');
    };

    const handleSubmitStep = async () => {
        if (step === 'enter') {
            if (currentValue.length < MIN_PIN) {
                setError(`PIN must be at least ${MIN_PIN} digits`);
                return;
            }
            setStep('confirm');
            setConfirmPin('');
        } else {
            // Confirm step
            if (confirmPin !== pin) {
                setError('PINs do not match. Try again.');
                setConfirmPin('');
                return;
            }
            setLoading(true);
            try {
                await onComplete(pin);
            } catch (e) {
                console.error('PIN setup failed:', e);
                setError('Failed to set PIN. Please try again.');
            } finally {
                setLoading(false);
            }
        }
    };

    const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];

    return (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <div className="w-full max-w-sm mx-4 bg-card border border-border rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                {/* Header */}
                <div className="p-6 pb-2 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                            <Lock className="w-5 h-5 text-primary" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-foreground">
                                {mode === 'change' ? 'Change PIN' : 'Set Up PIN'}
                            </h2>
                            <p className="text-xs text-muted-foreground">
                                {step === 'enter' ? 'Enter a 4-6 digit PIN' : 'Confirm your PIN'}
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={onCancel}
                        className="p-2 hover:bg-muted rounded-full transition-colors"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* PIN Display */}
                <div className="px-6 py-4">
                    <div className="flex items-center justify-center gap-3 mb-2">
                        {Array.from({ length: MAX_PIN }).map((_, i) => (
                            <div
                                key={i}
                                className={`w-3.5 h-3.5 rounded-full transition-all duration-150 ${i < currentValue.length
                                        ? 'bg-primary scale-110'
                                        : i < MIN_PIN
                                            ? 'bg-muted-foreground/20 ring-1 ring-muted-foreground/30'
                                            : 'bg-muted-foreground/10'
                                    }`}
                            />
                        ))}
                    </div>
                    <p className="text-center text-xs text-muted-foreground mt-1">
                        {currentValue.length < MIN_PIN
                            ? `${MIN_PIN - currentValue.length} more digit${MIN_PIN - currentValue.length > 1 ? 's' : ''} needed`
                            : 'Tap ✓ to continue'}
                    </p>
                    {error && (
                        <p className="text-center text-xs text-destructive mt-2 font-medium animate-in shake-x">{error}</p>
                    )}
                </div>

                {/* Numpad */}
                <div className="px-6 pb-6">
                    <div className="grid grid-cols-3 gap-2">
                        {digits.map((d, i) => {
                            if (d === '') return <div key={i} />;
                            if (d === '⌫') {
                                return (
                                    <button
                                        key={i}
                                        onClick={handleBackspace}
                                        disabled={currentValue.length === 0}
                                        className="h-14 rounded-xl text-lg font-medium bg-muted/50 hover:bg-muted text-foreground transition-colors disabled:opacity-30"
                                    >
                                        ⌫
                                    </button>
                                );
                            }
                            return (
                                <button
                                    key={i}
                                    onClick={() => handleDigit(d)}
                                    disabled={currentValue.length >= MAX_PIN}
                                    className="h-14 rounded-xl text-xl font-semibold bg-muted/50 hover:bg-primary/10 text-foreground transition-all active:scale-95 disabled:opacity-30"
                                >
                                    {d}
                                </button>
                            );
                        })}
                    </div>

                    {/* Submit Button */}
                    <button
                        onClick={handleSubmitStep}
                        disabled={currentValue.length < MIN_PIN || loading}
                        className="w-full mt-4 py-3.5 bg-primary text-primary-foreground rounded-xl font-bold flex items-center justify-center gap-2 transition-all hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                        {loading ? (
                            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
                        ) : step === 'enter' ? (
                            'Next →'
                        ) : (
                            <>
                                <ShieldCheck className="w-4 h-4" />
                                Confirm PIN
                            </>
                        )}
                    </button>

                    {step === 'confirm' && (
                        <button
                            onClick={() => { setStep('enter'); setPin(''); setConfirmPin(''); setError(''); }}
                            className="w-full mt-2 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
                        >
                            ← Back
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
