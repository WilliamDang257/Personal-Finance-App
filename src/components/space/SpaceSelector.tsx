/**
 * Space Selector Component
 * 
 * Dropdown to switch between spaces in the sidebar.
 * Uses local Zustand store for spaces (not Firestore).
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, Users, Plus, Settings, Check, AlertTriangle, Loader2, AlertCircle } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useStore } from '../../hooks/useStore';
import { showToast } from '../../hooks/useToast';

interface SpaceSelectorProps {
    className?: string;
}

export function SpaceSelector({ className }: SpaceSelectorProps) {
    const { settings, switchSpace, activeSpace, addSpace, syncStatus } = useStore();
    const navigate = useNavigate();
    const [isOpen, setIsOpen] = useState(false);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [newSpaceName, setNewSpaceName] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    const spaces = settings.spaces;
    const currentSpace = activeSpace();

    const handleSpaceChange = async (spaceId: string) => {
        try {
            await switchSpace(spaceId);
            setIsOpen(false);
        } catch (error) {
            console.error("Failed to switch space:", error);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const msg = (error as any).message || "Failed to enter space";
            showToast('error', msg);
        }
    };

    const handleCreateSpaceClick = () => {
        setIsOpen(false);
        setShowCreateModal(true);
    };

    const handleCreateSpace = async () => {
        if (!newSpaceName.trim()) return;

        try {
            await addSpace(newSpaceName.trim());
            setShowCreateModal(false);
            setNewSpaceName('');
            setSuccess('Space created successfully!');
            // Auto-switch to the new space is handled by addSpace in store usually, 
            // but if not, we can do it here if addSpace returns the id.
            // For now, let's assume the user can switch manually or the store handles it.
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } catch (err: any) {
            setError(err.message);
        }
    };

    const handleManageSpaces = () => {
        setIsOpen(false);
        navigate('/settings/space');
    };

    // Clear messages
    useEffect(() => {
        if (error || success) {
            const timer = setTimeout(() => {
                setError(null);
                setSuccess(null);
            }, 3000);
            return () => clearTimeout(timer);
        }
    }, [error, success]);

    return (
        <div className={cn("relative", className)}>
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
            >
                <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <Users className="w-4 h-4 text-primary" />
                    </div>
                    <div className="text-left min-w-0">
                        <p className="text-sm font-medium truncate">
                            {currentSpace?.name || 'Select Space'}
                        </p>
                        <p className="text-xs text-muted-foreground">
                            {spaces.length} space{spaces.length !== 1 ? 's' : ''}
                        </p>
                    </div>
                </div>
                {syncStatus === 'syncing' && <Loader2 className="w-4 h-4 text-muted-foreground animate-spin" />}
                {syncStatus === 'error' && <AlertCircle className="w-4 h-4 text-destructive" />}
                <ChevronDown className={cn(
                    "w-4 h-4 text-muted-foreground transition-transform",
                    isOpen && "rotate-180"
                )} />
            </button>

            {isOpen && (
                <>
                    {/* Backdrop */}
                    <div
                        className="fixed inset-0 z-10"
                        onClick={() => setIsOpen(false)}
                    />

                    {/* Dropdown */}
                    <div className="absolute left-0 right-0 top-full mt-1 z-20 bg-popover border rounded-lg shadow-lg overflow-hidden">
                        <div className="max-h-64 overflow-y-auto">
                            {spaces.map(space => (
                                <button
                                    key={space.id}
                                    onClick={() => handleSpaceChange(space.id)}
                                    className={cn(
                                        "w-full flex items-center gap-3 px-3 py-2 hover:bg-accent transition-colors",
                                        space.id === settings.activeSpace && "bg-accent"
                                    )}
                                >
                                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                                        <Users className="w-4 h-4 text-primary" />
                                    </div>
                                    <div className="text-left min-w-0 flex-1">
                                        <p className="text-sm font-medium truncate">{space.name}</p>
                                    </div>
                                    {space.id === settings.activeSpace && (
                                        <div className="w-2 h-2 rounded-full bg-primary" />
                                    )}
                                </button>
                            ))}
                        </div>

                        <div className="border-t">
                            <button
                                onClick={handleCreateSpaceClick}
                                className="w-full flex items-center gap-3 px-3 py-2 hover:bg-accent transition-colors text-sm"
                            >
                                <Plus className="w-4 h-4" />
                                Create New Space
                            </button>
                            <button
                                onClick={handleManageSpaces}
                                className="w-full flex items-center gap-3 px-3 py-2 hover:bg-accent transition-colors text-sm"
                            >
                                <Settings className="w-4 h-4" />
                                Space Settings
                            </button>
                        </div>
                    </div>
                </>
            )}

            {showCreateModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
                    <div className="w-full max-w-md bg-card border rounded-xl shadow-lg overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="p-6 space-y-6">
                            <div className="space-y-2">
                                <h3 className="text-lg font-semibold">Create New Space</h3>
                                <p className="text-sm text-muted-foreground">
                                    Create a separate space for different financial contexts (e.g., Personal, Business).
                                </p>
                            </div>

                            {error && (
                                <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm flex items-center gap-2">
                                    <AlertTriangle className="w-4 h-4" />
                                    {error}
                                </div>
                            )}

                            {success && (
                                <div className="p-3 rounded-md bg-green-50 text-green-700 text-sm flex items-center gap-2">
                                    <Check className="w-4 h-4" />
                                    {success}
                                </div>
                            )}

                            <div className="space-y-2">
                                <label className="text-sm font-medium">Space Name</label>
                                <input
                                    type="text"
                                    value={newSpaceName}
                                    onChange={(e) => setNewSpaceName(e.target.value)}
                                    className="w-full px-3 py-2 rounded-md border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
                                    placeholder="Enter space name..."
                                    autoFocus
                                    onKeyDown={(e) => e.key === 'Enter' && handleCreateSpace()}
                                />
                            </div>

                            <div className="flex justify-end gap-2">
                                <button
                                    onClick={() => setShowCreateModal(false)}
                                    className="px-4 py-2 text-sm font-medium hover:bg-muted rounded-md transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleCreateSpace}
                                    disabled={!newSpaceName.trim()}
                                    className="px-4 py-2 text-sm font-medium bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors disabled:opacity-50"
                                >
                                    Create Space
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
