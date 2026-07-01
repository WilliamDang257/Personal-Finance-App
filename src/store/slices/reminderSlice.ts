import type { StateCreator } from 'zustand';
import type { Reminder } from '../../types';
import { StorageFactory } from '../../services/storage';
import type { StorageMode, StorageAdapter } from '../../services/storage/StorageAdapter';

export interface ReminderSlice {
    reminders: Reminder[];
    addReminder: (reminder: Reminder) => void;
    updateReminder: (reminder: Reminder) => void;
    deleteReminder: (id: string) => void;
    completeReminder: (id: string) => void;
}

// Dependencies expected from the main store
interface StoreDependencies {
    reminders: Reminder[];
    getSpaceStorageMode: (spaceId: string) => StorageMode;
}

export const createReminderSlice: StateCreator<
    StoreDependencies & ReminderSlice,
    [['zustand/persist', unknown]],
    [],
    ReminderSlice
> = (set, get) => ({
    reminders: [],

    addReminder: (r) => {
        set((state) => ({ reminders: [...state.reminders, r] }));
        StorageFactory.getAdapter(get().getSpaceStorageMode(r.spaceId)).then((adapter: StorageAdapter) => {
            adapter.switchSpace?.(r.spaceId);
            adapter.saveReminder(r).catch(e => console.error('Failed to save reminder', e));
        }).catch(e => console.error('Failed to get adapter', e));
    },

    updateReminder: (r) => {
        set((state) => ({
            reminders: state.reminders.map((reminder) => (reminder.id === r.id ? r : reminder)),
        }));
        StorageFactory.getAdapter(get().getSpaceStorageMode(r.spaceId)).then((adapter: StorageAdapter) => {
            adapter.switchSpace?.(r.spaceId);
            adapter.saveReminder(r).catch(e => console.error('Failed to update reminder', e));
        }).catch(e => console.error('Failed to get adapter', e));
    },

    deleteReminder: (id) => {
        const reminder = get().reminders.find((r) => r.id === id);
        set((state) => ({ reminders: state.reminders.filter((r) => r.id !== id) }));
        if (reminder) {
            StorageFactory.getAdapter(get().getSpaceStorageMode(reminder.spaceId)).then((adapter: StorageAdapter) => {
                adapter.switchSpace?.(reminder.spaceId);
                adapter.deleteReminder(id).catch(e => console.error('Failed to delete reminder', e));
            }).catch(e => console.error('Failed to get adapter', e));
        }
    },

    completeReminder: (id) => {
        const state = get();
        const reminder = state.reminders.find((r) => r.id === id);
        if (!reminder) return;

        if (reminder.isRecurring && reminder.frequency) {
            // Calculate next date
            const date = new Date(reminder.date);
            switch (reminder.frequency) {
                case 'daily':
                    date.setDate(date.getDate() + 1);
                    break;
                case 'weekly':
                    date.setDate(date.getDate() + 7);
                    break;
                case 'monthly':
                    date.setMonth(date.getMonth() + 1);
                    break;
                case 'yearly':
                    date.setFullYear(date.getFullYear() + 1);
                    break;
            }
            const updatedReminder = { ...reminder, date: date.toISOString() };
            get().updateReminder(updatedReminder);
        } else {
            // Mark as completed
            get().updateReminder({ ...reminder, isCompleted: true });
        }
    }
});
