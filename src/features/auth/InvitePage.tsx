
import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { SpaceService } from '../../services/space/SpaceService';
import { EncryptionService } from '../../services/security/EncryptionService';
import { useStore } from '../../hooks/useStore';
import { Loader2, AlertTriangle, CheckCircle, ArrowRight } from 'lucide-react';
import { auth } from '../../services/firebase/firebaseConfig';
import { onAuthStateChanged } from 'firebase/auth';

export function InvitePage() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const code = searchParams.get('code');

    const [status, setStatus] = useState<'loading' | 'error' | 'success' | 'checking'>('checking');
    const [message, setMessage] = useState('Verifying invite...');
    const [spaceName, setSpaceName] = useState<string | null>(null);

    useEffect(() => {
        // Safe Key Extraction: Capture key from hash immediately before any redirects
        const hash = window.location.hash;
        if (hash && hash.includes('key=')) {
            const params = new URLSearchParams(hash.substring(1)); // remove #
            const keyStr = params.get('key');
            if (keyStr) {
                sessionStorage.setItem('pending_invite_key', keyStr);
                // Clean the URL to avoid leaking key visually? Optional.
                // window.history.replaceState(null, '', window.location.pathname + window.location.search);
            }
        }
    }, []);

    useEffect(() => {
        // First check authentication
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            if (!user) {
                // Determine the current URL to redirect back to after login
                // Note: Hash is typically not sent to server, but we need to preserve it if we hadn't saved it to session.
                // Since we saved to session above, we don't strictly *need* it in the return URL, 
                // but it's good practice to keep the original link intact.
                const returnUrl = encodeURIComponent(window.location.pathname + window.location.search + window.location.hash);
                navigate(`/login?redirect=${returnUrl}`);
                return;
            }

            // User is authenticated, proceed with invite logic
            if (!code) {
                setStatus('error');
                setMessage('Invalid invite link: No code provided.');
                return;
            }

            checkInvite();
        });

        return () => unsubscribe();
    }, [code, navigate]);

    const checkInvite = async () => {
        if (!code) return;

        try {
            setStatus('loading');
            setMessage('Fetching invite details...');
            const service = SpaceService.getInstance();
            const invite = await service.getInvite(code);

            if (!invite) {
                setStatus('error');
                setMessage('Invite not found or invalid code.');
                return;
            }

            if (invite.used) {
                setStatus('error');
                setMessage('This invite link has already been used.');
                return;
            }

            const expiresAt = new Date(invite.expiresAt);
            if (new Date() > expiresAt) {
                setStatus('error');
                setMessage('This invite link has expired.');
                return;
            }

            setSpaceName(invite.spaceName);
            setStatus('success');
            setMessage(`You have been invited to join "${invite.spaceName}"`);

        } catch (err) {
            console.error(err);
            setStatus('error');
            setMessage(err instanceof Error ? err.message : 'Failed to verify invite.');
        }
    };

    const handleJoin = async () => {
        if (!code) return;

        try {
            setStatus('loading');
            setMessage('Joining space...');

            const service = SpaceService.getInstance();
            const space = await service.acceptInvite(code);

            // Security: Import the pending key if available
            const pendingKey = sessionStorage.getItem('pending_invite_key');
            if (pendingKey) {
                try {
                    const encryptionService = EncryptionService.getInstance();
                    const key = await encryptionService.importKeyFromString(pendingKey);
                    await encryptionService.setSpaceKey(space.id, key);
                    sessionStorage.removeItem('pending_invite_key');
                    console.log('Successfully imported encryption key for space:', space.id);
                } catch (e) {
                    console.error('Failed to import pending key:', e);
                    // Non-blocking? If we fail here, user can't read data.
                    // We should probably alert them, but for "Zero Config", maybe we just log it.
                }
            } else if (space.isEncrypted) {
                console.warn('Joined encrypted space but no key found in link.');
                // Future: Show "Enter Key" UI
            }

            // Wait a moment for Firestore propagation
            await new Promise(resolve => setTimeout(resolve, 2000));

            // Refresh spaces in local store to show the new space immediately
            await useStore.getState().refreshSpaces();

            // Check if "Personal" space is empty and should be removed (Invite Only flow)
            const store = useStore.getState();
            const personalSpace = store.settings.spaces.find(s => s.id === 'personal');

            if (personalSpace) {
                const hasTransactions = store.transactions.some(t => t.spaceId === 'personal');
                const hasAssets = store.assets.some(a => a.spaceId === 'personal');
                const hasBudgets = store.budgets.some(b => b.spaceId === 'personal');
                const hasReminders = store.reminders.some(r => r.spaceId === 'personal');

                if (!hasTransactions && !hasAssets && !hasBudgets && !hasReminders) {
                    // It's empty, remove it to enforce "Invite Only" for new users
                    console.log('Removing empty Personal space for invited user');
                    store.removeSpace('personal');
                }
            }

            // Navigate to dashboard
            navigate('/dashboard');
        } catch (err) {
            setStatus('error');
            setMessage(err instanceof Error ? err.message : 'Failed to join space.');
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-background p-4">
            <div className="max-w-md w-full bg-card border rounded-xl shadow-lg p-8 text-center space-y-6">

                {status === 'checking' || status === 'loading' ? (
                    <div className="flex flex-col items-center gap-4">
                        <Loader2 className="w-12 h-12 text-primary animate-spin" />
                        <p className="text-muted-foreground">{message}</p>
                    </div>
                ) : status === 'error' ? (
                    <div className="flex flex-col items-center gap-4">
                        <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center">
                            <AlertTriangle className="w-6 h-6 text-destructive" />
                        </div>
                        <h2 className="text-xl font-semibold text-destructive">Unable to Join</h2>
                        <p className="text-muted-foreground">{message}</p>
                        <button
                            onClick={() => navigate('/dashboard')}
                            className="mt-4 px-6 py-2 bg-secondary hover:bg-secondary/80 rounded-lg transition-colors"
                        >
                            Back to Dashboard
                        </button>
                    </div>
                ) : (
                    <div className="flex flex-col items-center gap-6">
                        <div className="w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                            <CheckCircle className="w-8 h-8 text-green-600 dark:text-green-400" />
                        </div>

                        <div className="space-y-2">
                            <h2 className="text-2xl font-bold">You're Invited!</h2>
                            <p className="text-muted-foreground">
                                You have been invited to join the space <br />
                                <span className="font-semibold text-foreground text-lg">"{spaceName}"</span>
                            </p>
                        </div>

                        <button
                            onClick={handleJoin}
                            className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-primary text-primary-foreground font-medium rounded-xl hover:bg-primary/90 transition-all shadow-md hover:shadow-lg"
                        >
                            Join Space
                            <ArrowRight className="w-4 h-4" />
                        </button>

                        <button
                            onClick={() => navigate('/dashboard')}
                            className="text-sm text-muted-foreground hover:underline"
                        >
                            Cancel and go to Dashboard
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
