import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { useStore } from '../../hooks/useStore';
import { ChatbotWidget } from '../../features/chatbot/ChatbotWidget';
import { useReminderNotifications } from '../../hooks/useReminderNotifications';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
// import { useTheme } from '../../hooks/useTheme';

import { LockScreen } from '../auth/LockScreen';

export function Layout() {
    const { settings, isMobileMenuOpen, setMobileMenuOpen, activeGuide, currentStep, isLocked, activeSpace } = useStore();
    // const { isDark } = useTheme();
    useReminderNotifications(); // Initialize notifications
    useKeyboardShortcuts(); // Register keyboard shortcuts

    // Cloud spaces always require encryption, regardless of the security.enabled flag
    const currentSpace = activeSpace();
    const isCloudSpace = currentSpace?.storageMode === 'cloud';
    const shouldLock = isLocked && (settings.security?.enabled || isCloudSpace);

    // Auto-open mobile menu for tour
    useEffect(() => {
        if (activeGuide === 'main-tour' && currentStep <= 8) {
            const isMobile = window.innerWidth < 768;
            if (isMobile && !isMobileMenuOpen) {
                setMobileMenuOpen(true);
            }
        }
    }, [activeGuide, currentStep, isMobileMenuOpen, setMobileMenuOpen]);

    useEffect(() => {
        const root = window.document.documentElement;
        root.classList.remove('light', 'dark', 'pink', 'red', 'spring', 'summer', 'sea', 'space', 'fall');
        if (settings.theme === 'system') {
            const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
            root.classList.add(systemTheme);
        } else {
            root.classList.add(settings.theme);
        }
    }, [settings.theme]);

    return (
        <>
            {shouldLock && <LockScreen />}
            <div className={`flex h-screen overflow-hidden bg-background text-foreground ${shouldLock ? 'blur-sm pointer-events-none select-none' : ''}`}>
                {/* Desktop Sidebar */}
                <Sidebar idPrefix="desktop-" />

                {/* Mobile Sidebar (Drawer) */}
                {isMobileMenuOpen && (
                    <div className="fixed inset-0 z-50 flex md:hidden">
                        <div
                            className="fixed inset-0 bg-background/80 backdrop-blur-sm transition-all"
                            onClick={() => setMobileMenuOpen(false)}
                        />
                        <Sidebar
                            idPrefix="mobile-"
                            className="relative z-50 flex h-full w-64 flex-col border-r bg-card shadow-xl animate-in slide-in-from-left duration-300"
                            onClose={() => setMobileMenuOpen(false)}
                        />
                    </div>
                )}

                <div className="flex flex-1 flex-col overflow-hidden">
                    <Header onMenuClick={() => setMobileMenuOpen(true)} />
                    <main className="flex-1 overflow-y-auto bg-muted/20">
                        <Outlet />
                    </main>
                </div>
                <ChatbotWidget />
            </div>
        </>
    );
}
