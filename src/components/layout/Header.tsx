import { useStore } from '../../hooks/useStore';
import { useAuth } from '../../hooks/useAuth';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { useNavigate } from 'react-router-dom';
import { Moon, Sun, Users, User, LogOut, LogIn, WifiOff, Menu, Languages, Laptop, Loader2, AlertCircle } from 'lucide-react';
import { cn } from '../../lib/utils';
import { HUH_CAT_GIF } from '../../assets/images';

interface HeaderProps {
    onMenuClick?: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
    const { settings, updateSettings, switchSpace, syncStatus, lastSyncError } = useStore();
    const { user, isAuthenticated, displayName, photoURL, signOut } = useAuth();
    const { isOnline } = useNetworkStatus();
    const navigate = useNavigate();



    const switchToSpace = (spaceId: string) => {
        switchSpace(spaceId);
    };

    const handleSignOut = async () => {
        await signOut();
        navigate('/login');
    };

    return (
        <header
            className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60"
            style={{ paddingTop: 'env(safe-area-inset-top)' }}
        >
            <div className="flex h-16 items-center justify-between px-6">
                <div className="flex items-center gap-4">
                    <button
                        onClick={onMenuClick}
                        className="md:hidden h-9 w-9 inline-flex items-center justify-center rounded-md hover:bg-accent hover:text-foreground text-muted-foreground transition-colors mr-2"
                        aria-label="Open menu"
                    >
                        <Menu className="h-5 w-5" />
                    </button>
                    <div className="flex items-center gap-2">
                        <img src={HUH_CAT_GIF} alt="Logo" className="h-7 w-7 object-contain rounded-md" />
                        <h1 className="text-xl font-bold">Personal Wealth</h1>
                    </div>
                    {!isOnline && (
                        <div className="flex items-center gap-1 text-xs font-medium text-amber-600 bg-amber-100 dark:bg-amber-900/30 dark:text-amber-400 px-2 py-1 rounded-full animate-pulse">
                            <WifiOff className="h-3 w-3" />
                            <span className="hidden sm:inline">Offline</span>
                        </div>
                    )}
                    <div id="workspace-switcher" className="hidden md:flex items-center gap-2 rounded-lg border bg-muted p-1">
                        {settings.spaces?.map((space) => (
                            <button
                                key={space.id}
                                onClick={() => switchToSpace(space.id)}
                                className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${settings.activeSpace === space.id
                                    ? 'bg-background shadow-sm'
                                    : 'text-muted-foreground hover:text-foreground'
                                    }`}
                            >
                                {space.name === 'Family' ? (
                                    <Users className={cn("h-4 w-4", settings.activeSpace === space.id ? "text-indigo-500" : "text-muted-foreground")} />
                                ) : (
                                    <User className={cn("h-4 w-4", settings.activeSpace === space.id ? "text-blue-500" : "text-muted-foreground")} />
                                )}
                                {space.name}
                            </button>
                        ))}
                    </div>
                    {syncStatus === 'syncing' && (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground animate-pulse ml-2">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            <span className="hidden sm:inline">Syncing...</span>
                        </div>
                    )}
                    {syncStatus === 'error' && (
                        <div className="flex items-center gap-2 text-xs text-destructive ml-2" title={lastSyncError || 'Sync failed'}>
                            <AlertCircle className="h-3 w-3" />
                            <span className="hidden sm:inline">Error</span>
                        </div>
                    )}
                </div>

                <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                        {/* Language Switcher */}
                        <button
                            onClick={() => {
                                const langs = ['en', 'vi', 'ko'] as const;
                                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                const idx = langs.indexOf(settings.language as any);
                                const next = langs[(idx + 1) % langs.length];
                                updateSettings({ language: next });
                            }}
                            className="flex h-9 items-center gap-2 rounded-md px-3 hover:bg-accent text-sm font-medium transition-colors border border-transparent hover:border-border"
                            title="Switch Language"
                        >
                            <Languages className="h-4 w-4 text-muted-foreground" />
                            <span className="uppercase text-muted-foreground">{settings.language || 'EN'}</span>
                        </button>

                        {/* Theme Switcher */}
                        <button
                            onClick={() => {
                                const themes = ['light', 'dark', 'system'] as const;
                                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                const idx = themes.indexOf(settings.theme as any);
                                const next = themes[(idx === -1 ? 0 : idx + 1) % themes.length];
                                updateSettings({ theme: next });
                            }}
                            className="h-9 w-9 inline-flex items-center justify-center rounded-md hover:bg-accent text-foreground transition-colors group"
                            title={`Theme: ${settings.theme}`}
                        >
                            {settings.theme === 'dark' ? (
                                <Moon className="h-5 w-5 text-blue-500 transition-transform group-hover:rotate-12" />
                            ) : settings.theme === 'light' ? (
                                <Sun className="h-5 w-5 text-amber-500 transition-transform group-hover:rotate-90" />
                            ) : (
                                <Laptop className="h-5 w-5 text-muted-foreground transition-transform group-hover:scale-110" />
                            )}
                        </button>
                    </div>

                    {/* User Profile / Login */}
                    {isAuthenticated && user ? (
                        <div className="flex items-center gap-3 border-l pl-3">
                            <div className="flex items-center gap-2">
                                {photoURL ? (
                                    <img
                                        src={photoURL}
                                        alt={displayName || 'User'}
                                        className="h-8 w-8 rounded-full ring-2 ring-primary/20"
                                    />
                                ) : (
                                    <div className="h-8 w-8 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
                                        <User className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                                    </div>
                                )}
                                <span className="text-sm font-medium hidden sm:inline">
                                    {displayName || 'User'}
                                </span>
                            </div>
                            <button
                                onClick={handleSignOut}
                                className="h-9 w-9 inline-flex items-center justify-center rounded-md hover:bg-accent text-muted-foreground hover:text-destructive transition-colors group"
                                aria-label="Sign out"
                                title="Sign out"
                            >
                                <LogOut className="h-4 w-4 group-hover:-translate-x-1 transition-transform" />
                            </button>
                        </div>
                    ) : (
                        <button
                            onClick={() => navigate('/login')}
                            className="flex items-center gap-2 rounded-md px-3 py-2 bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-medium transition-colors shadow-sm"
                        >
                            <LogIn className="h-4 w-4" />
                            <span>Sign In</span>
                        </button>
                    )}
                </div>
            </div>
        </header >
    );
}
