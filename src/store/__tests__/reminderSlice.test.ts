import { describe, it, expect, vi, beforeEach } from 'vitest';
import { create } from 'zustand';
import type { Reminder, AppSettings } from '../../types';
import { createReminderSlice, type ReminderSlice } from '../slices/reminderSlice';
import type { StorageMode } from '../../services/storage/StorageAdapter';

// Mock StorageFactory
const { mockAdapter } = vi.hoisted(() => {
    return {
        mockAdapter: {
            saveReminder: vi.fn().mockResolvedValue(undefined),
            deleteReminder: vi.fn().mockResolvedValue(undefined),
            getSettings: vi.fn().mockResolvedValue(null),
            switchSpace: vi.fn(),
        }
    };
});

vi.mock('../../services/storage', () => ({
    StorageFactory: {
        getAdapter: vi.fn().mockResolvedValue(mockAdapter),
    },
}));

interface TestStore extends ReminderSlice {
    settings: AppSettings;
    getSpaceStorageMode: (spaceId: string) => StorageMode;
}

const createTestStore = (initialReminders: Reminder[] = []) => {
    return create<TestStore>()((set, get, api) => ({
        settings: {} as AppSettings,
        getSpaceStorageMode: vi.fn().mockReturnValue('local'),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ...(createReminderSlice as any)(set, get, api),
        reminders: initialReminders,
    }));
};

const mockReminder: Reminder = {
    id: 'reminder-1',
    title: 'Pay Rent',
    description: 'Monthly rent',
    amount: 1000,
    date: '2025-02-01',
    time: '10:00',
    isRecurring: true,
    frequency: 'monthly',
    type: 'payment',
    spaceId: 'personal',
    isCompleted: false,
};

describe('reminderSlice', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('addReminder adds a reminder to state and calls storage', async () => {
        const store = createTestStore();

        store.getState().addReminder(mockReminder);

        expect(store.getState().reminders).toHaveLength(1);
        expect(store.getState().reminders[0]).toEqual(mockReminder);

        await new Promise(resolve => setTimeout(resolve, 0));
        expect(mockAdapter.saveReminder).toHaveBeenCalledWith(mockReminder);
    });

    it('deleteReminder removes a reminder from state and calls storage', async () => {
        const store = createTestStore([mockReminder]);
        expect(store.getState().reminders).toHaveLength(1);

        store.getState().deleteReminder(mockReminder.id);

        expect(store.getState().reminders).toHaveLength(0);

        await new Promise(resolve => setTimeout(resolve, 0));
        expect(mockAdapter.deleteReminder).toHaveBeenCalledWith(mockReminder.id);
    });

    it('updateReminder updates a reminder in state and calls storage', async () => {
        const store = createTestStore([mockReminder]);
        const updatedReminder = { ...mockReminder, isCompleted: true };

        store.getState().updateReminder(updatedReminder);

        expect(store.getState().reminders[0].isCompleted).toBe(true);

        await new Promise(resolve => setTimeout(resolve, 0));
        expect(mockAdapter.saveReminder).toHaveBeenCalledWith(updatedReminder);
    });

    it('completeReminder marks non-recurring reminder as completed', async () => {
        const store = createTestStore([mockReminder]);
        // Mock non-recurring
        const nonRecurring = { ...mockReminder, isRecurring: false };
        store.setState({ reminders: [nonRecurring] });

        store.getState().completeReminder(mockReminder.id);

        // Should call updateReminder internally
        expect(store.getState().reminders[0].isCompleted).toBe(true);

        await new Promise(resolve => setTimeout(resolve, 0));
        expect(mockAdapter.saveReminder).toHaveBeenCalled();
    });
});
