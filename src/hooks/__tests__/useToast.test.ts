import { describe, it, expect } from 'vitest';
import { showToast } from '../useToast';

describe('useToast', () => {
    describe('showToast (global)', () => {
        it('does not throw when no provider is mounted', () => {
            // showToast logs a warning when no provider is mounted
            expect(() => showToast('info', 'Test message')).not.toThrow();
        });

        it('accepts all toast types', () => {
            const types = ['success', 'error', 'warning', 'info'] as const;
            for (const type of types) {
                expect(() => showToast(type, `${type} message`)).not.toThrow();
            }
        });

        it('accepts custom duration', () => {
            expect(() => showToast('success', 'Quick', 1000)).not.toThrow();
        });
    });
});
