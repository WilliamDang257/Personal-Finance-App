import { useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

interface ShortcutConfig {
    key: string;
    ctrl?: boolean;
    alt?: boolean;
    shift?: boolean;
    description: string;
    action: () => void;
}

/**
 * Hook that registers keyboard shortcuts.
 * Shortcuts are disabled when user is typing in an input/textarea.
 */
export function useKeyboardShortcuts() {
    const navigate = useNavigate();

    const shortcuts: ShortcutConfig[] = [
        {
            key: 'n',
            description: 'New transaction',
            action: () => navigate('/transactions'),
        },
        {
            key: '/',
            description: 'Focus search',
            action: () => {
                const searchInput = document.querySelector<HTMLInputElement>(
                    'input[type="search"], input[placeholder*="Search"], input[placeholder*="search"]'
                );
                searchInput?.focus();
            },
        },
        {
            key: 'd',
            description: 'Go to Dashboard',
            action: () => navigate('/dashboard'),
        },
        {
            key: 'b',
            description: 'Go to Budgets',
            action: () => navigate('/budgets'),
        },
        {
            key: 's',
            description: 'Go to Settings',
            action: () => navigate('/settings'),
        },
        {
            key: '?',
            shift: true,
            description: 'Show keyboard shortcuts',
            action: () => {
                // Toggle shortcuts overlay
                const existing = document.getElementById('keyboard-shortcuts-overlay');
                if (existing) {
                    existing.remove();
                    return;
                }
                showShortcutsOverlay(shortcuts);
            },
        },
        {
            key: 'Escape',
            description: 'Close modal/overlay',
            action: () => {
                // Close shortcuts overlay if open
                document.getElementById('keyboard-shortcuts-overlay')?.remove();
                // Close any open modal
                const closeBtn = document.querySelector<HTMLButtonElement>(
                    '[data-dismiss="modal"], [aria-label="Close"]'
                );
                closeBtn?.click();
            },
        },
    ];

    const handleKeyDown = useCallback((e: KeyboardEvent) => {
        // Don't trigger shortcuts when typing in inputs
        const target = e.target as HTMLElement;
        if (
            target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable
        ) {
            // Only allow Escape in inputs
            if (e.key !== 'Escape') return;
        }

        for (const shortcut of shortcuts) {
            const keyMatch = e.key.toLowerCase() === shortcut.key.toLowerCase() ||
                (shortcut.shift && e.key === shortcut.key);
            const ctrlMatch = !shortcut.ctrl || (e.ctrlKey || e.metaKey);
            const altMatch = !shortcut.alt || e.altKey;
            const shiftMatch = !shortcut.shift || e.shiftKey;

            if (keyMatch && ctrlMatch && altMatch && shiftMatch) {
                e.preventDefault();
                shortcut.action();
                return;
            }
        }
    }, [shortcuts]);

    useEffect(() => {
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [handleKeyDown]);

    return shortcuts;
}

function showShortcutsOverlay(shortcuts: ShortcutConfig[]) {
    const overlay = document.createElement('div');
    overlay.id = 'keyboard-shortcuts-overlay';
    overlay.style.cssText = `
        position: fixed; inset: 0; z-index: 9999;
        display: flex; align-items: center; justify-content: center;
        background: rgba(0,0,0,0.5); backdrop-filter: blur(4px);
    `;
    overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };

    const card = document.createElement('div');
    card.style.cssText = `
        background: var(--card, #fff); color: var(--card-foreground, #000);
        border-radius: 12px; padding: 24px; min-width: 320px;
        box-shadow: 0 20px 60px rgba(0,0,0,0.3);
    `;

    card.innerHTML = `
        <h3 style="font-size:18px;font-weight:700;margin:0 0 16px">Keyboard Shortcuts</h3>
        <div style="display:flex;flex-direction:column;gap:8px">
            ${shortcuts.filter(s => s.key !== 'Escape').map(s => `
                <div style="display:flex;justify-content:space-between;align-items:center;padding:4px 0">
                    <span style="font-size:14px">${s.description}</span>
                    <kbd style="background:var(--muted,#f0f0f0);padding:2px 8px;border-radius:4px;font-size:12px;font-family:monospace">
                        ${s.shift ? 'Shift+' : ''}${s.ctrl ? 'Ctrl+' : ''}${s.key.toUpperCase()}
                    </kbd>
                </div>
            `).join('')}
        </div>
        <p style="margin:16px 0 0;font-size:12px;color:var(--muted-foreground,#666)">Press Esc to close</p>
    `;

    overlay.appendChild(card);
    document.body.appendChild(overlay);
}
