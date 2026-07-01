import { describe, it, expect, vi } from 'vitest';
import { useKeyboardShortcuts } from '../useKeyboardShortcuts';

// Mock react-router-dom
vi.mock('react-router-dom', () => ({
    useNavigate: () => vi.fn(),
}));

describe('useKeyboardShortcuts', () => {
    it('exports a function', () => {
        expect(typeof useKeyboardShortcuts).toBe('function');
    });
});
