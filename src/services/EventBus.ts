/**
 * Typed Event Bus for cross-slice and cross-service communication.
 * 
 * Replaces direct cross-slice calls with decoupled event dispatching.
 * This enables proper separation of concerns between store slices.
 */

export type AppEvent =
    | { type: 'SPACE_SWITCHED'; payload: { spaceId: string; previousSpaceId?: string } }
    | { type: 'DATA_REFRESHED'; payload: { source: 'sync' | 'import' | 'manual' } }
    | { type: 'ENCRYPTION_UNLOCKED'; payload: { spaceIds: string[] } }
    | { type: 'ENCRYPTION_LOCKED' }
    | { type: 'MEMBER_ADDED'; payload: { spaceId: string; userId: string; role: string } }
    | { type: 'MEMBER_REMOVED'; payload: { spaceId: string; userId: string } }
    | { type: 'TRANSACTION_ADDED'; payload: { id: string; spaceId: string } }
    | { type: 'TRANSACTION_DELETED'; payload: { id: string; spaceId: string } }
    | { type: 'STORAGE_ERROR'; payload: { operation: string; error: Error } };

type EventType = AppEvent['type'];
type EventPayloadMap = {
    [E in AppEvent as E['type']]: E extends { payload: infer P } ? P : void;
};

type EventHandler<T extends EventType> = EventPayloadMap[T] extends void
    ? () => void
    : (payload: EventPayloadMap[T]) => void;

class EventBusImpl {
    private handlers = new Map<string, Set<Function>>();

    /**
     * Subscribe to an event type. Returns an unsubscribe function.
     */
    on<T extends EventType>(type: T, handler: EventHandler<T>): () => void {
        if (!this.handlers.has(type)) {
            this.handlers.set(type, new Set());
        }
        this.handlers.get(type)!.add(handler);

        return () => {
            this.handlers.get(type)?.delete(handler);
        };
    }

    /**
     * Emit an event to all registered handlers.
     */
    emit(event: AppEvent): void {
        const handlers = this.handlers.get(event.type);
        if (!handlers) return;

        for (const handler of handlers) {
            try {
                if ('payload' in event) {
                    handler(event.payload);
                } else {
                    handler();
                }
            } catch (err) {
                console.error(`[EventBus] Error in handler for ${event.type}:`, err);
            }
        }
    }

    /**
     * Remove all handlers (useful for testing).
     */
    clear(): void {
        this.handlers.clear();
    }
}

export const eventBus = new EventBusImpl();
