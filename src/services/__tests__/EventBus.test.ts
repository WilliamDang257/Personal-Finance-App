import { describe, it, expect, beforeEach } from 'vitest';
import { eventBus, type AppEvent } from '../EventBus';

describe('EventBus', () => {
    beforeEach(() => {
        eventBus.clear();
    });

    it('delivers events to registered handlers', () => {
        let received: string | null = null;
        eventBus.on('SPACE_SWITCHED', (payload) => {
            received = payload.spaceId;
        });

        eventBus.emit({ type: 'SPACE_SWITCHED', payload: { spaceId: 'space-1' } });
        expect(received).toBe('space-1');
    });

    it('supports multiple handlers for same event', () => {
        const calls: string[] = [];
        eventBus.on('DATA_REFRESHED', (p) => calls.push(`a:${p.source}`));
        eventBus.on('DATA_REFRESHED', (p) => calls.push(`b:${p.source}`));

        eventBus.emit({ type: 'DATA_REFRESHED', payload: { source: 'sync' } });
        expect(calls).toEqual(['a:sync', 'b:sync']);
    });

    it('does not deliver events to wrong handler', () => {
        let called = false;
        eventBus.on('ENCRYPTION_LOCKED', () => { called = true; });

        eventBus.emit({ type: 'DATA_REFRESHED', payload: { source: 'manual' } });
        expect(called).toBe(false);
    });

    it('unsubscribe stops delivery', () => {
        let count = 0;
        const unsub = eventBus.on('ENCRYPTION_LOCKED', () => { count++; });

        eventBus.emit({ type: 'ENCRYPTION_LOCKED' });
        expect(count).toBe(1);

        unsub();
        eventBus.emit({ type: 'ENCRYPTION_LOCKED' });
        expect(count).toBe(1); // Not incremented
    });

    it('handles events without payload', () => {
        let called = false;
        eventBus.on('ENCRYPTION_LOCKED', () => { called = true; });

        eventBus.emit({ type: 'ENCRYPTION_LOCKED' });
        expect(called).toBe(true);
    });

    it('handles events with complex payloads', () => {
        let errOp = '';
        eventBus.on('STORAGE_ERROR', (payload) => {
            errOp = payload.operation;
        });

        eventBus.emit({
            type: 'STORAGE_ERROR',
            payload: { operation: 'saveTransaction', error: new Error('Network timeout') },
        });
        expect(errOp).toBe('saveTransaction');
    });

    it('clear() removes all handlers', () => {
        let called = false;
        eventBus.on('ENCRYPTION_LOCKED', () => { called = true; });

        eventBus.clear();
        eventBus.emit({ type: 'ENCRYPTION_LOCKED' });
        expect(called).toBe(false);
    });

    it('handler errors do not break other handlers', () => {
        const results: string[] = [];
        eventBus.on('DATA_REFRESHED', () => { throw new Error('handler crash'); });
        eventBus.on('DATA_REFRESHED', (p) => results.push(p.source));

        // Should not throw
        eventBus.emit({ type: 'DATA_REFRESHED', payload: { source: 'import' } });
        expect(results).toEqual(['import']);
    });

    it('supports all event types', () => {
        const events: AppEvent[] = [
            { type: 'SPACE_SWITCHED', payload: { spaceId: 's1' } },
            { type: 'DATA_REFRESHED', payload: { source: 'sync' } },
            { type: 'ENCRYPTION_UNLOCKED', payload: { spaceIds: ['s1'] } },
            { type: 'ENCRYPTION_LOCKED' },
            { type: 'MEMBER_ADDED', payload: { spaceId: 's1', userId: 'u1', role: 'editor' } },
            { type: 'MEMBER_REMOVED', payload: { spaceId: 's1', userId: 'u1' } },
            { type: 'TRANSACTION_ADDED', payload: { id: 't1', spaceId: 's1' } },
            { type: 'TRANSACTION_DELETED', payload: { id: 't1', spaceId: 's1' } },
            { type: 'STORAGE_ERROR', payload: { operation: 'save', error: new Error('fail') } },
        ];

        let emitted = 0;
        for (const event of events) {
            eventBus.on(event.type, () => emitted++);
            eventBus.emit(event);
        }
        expect(emitted).toBe(events.length);
    });
});
