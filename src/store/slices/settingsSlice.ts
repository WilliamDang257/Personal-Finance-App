import type { StateCreator } from 'zustand';
import type { AppSettings, SpaceReference } from '../../types';
import type { StorageAdapter } from '../../services/storage/StorageAdapter';
import { StorageFactory } from '../../services/storage';
import { showToast } from '../../hooks/useToast';

let _saveToastTimer: ReturnType<typeof setTimeout> | null = null;
function debouncedSaveToast() {
    if (_saveToastTimer) clearTimeout(_saveToastTimer);
    _saveToastTimer = setTimeout(() => {
        showToast('success', 'Settings saved');
        _saveToastTimer = null;
    }, 800);
}

export interface SettingsSlice {
    settings: AppSettings;

    // Settings Actions
    activeSpace: () => SpaceReference;
    updateSettings: (settings: Partial<AppSettings>) => void;
    getSpaceSetting: <K extends keyof SpaceReference>(key: K) => SpaceReference[K];
    updateSpaceSetting: <K extends keyof SpaceReference>(key: K, value: SpaceReference[K]) => void;
    getSpaceStorageMode: (spaceId: string) => NonNullable<AppSettings['storageMode']>;
}

export const createSettingsSlice: StateCreator<
    SettingsSlice,
    [['zustand/persist', unknown]],
    [],
    SettingsSlice
> = (_set, get) => ({
    settings: {
        appName: 'Personal Wealth',
        currency: 'VND',
        language: 'en',
        theme: 'spring',
        storageMode: 'local',
        activeSpace: 'personal',
        spaces: [
            { id: 'personal', name: 'Personal', storageMode: 'local' }
        ],
        budgetRules: { enforceUniqueCategory: true },
        categories: {
            expense: [],
            income: [],
            investment: []
        },
        chat: {
            enabled: false,
            provider: 'gemini',
            enableProactive: false
        },
        security: {
            enabled: true
        },
        geminiApiKeys: []
    },

    activeSpace: () => {
        const s = get().settings;
        return s.spaces.find(sp => sp.id === s.activeSpace) || s.spaces[0];
    },

    getSpaceSetting: <K extends keyof SpaceReference>(key: K): SpaceReference[K] => {
        const space = get().activeSpace();
        return space[key];
    },

    updateSpaceSetting: <K extends keyof SpaceReference>(key: K, value: SpaceReference[K]) => {
        debouncedSaveToast();
        _set((state) => {
            const updatedSpaces = state.settings.spaces.map(sp =>
                sp.id === state.settings.activeSpace
                    ? { ...sp, [key]: value }
                    : sp
            );
            const newSettings = {
                ...state.settings,
                spaces: updatedSpaces
            };

            StorageFactory.getAdapter(get().getSpaceStorageMode(state.settings.activeSpace) || 'local').then((adapter: StorageAdapter) => {
                const activeSpaceId = state.settings.activeSpace;
                if (adapter.switchSpace && activeSpaceId && activeSpaceId !== 'all') {
                    try {
                        adapter.switchSpace(activeSpaceId);
                    } catch (e) {
                        console.warn("Failed to switch space for settings save:", e);
                    }
                }

                // Privacy Fix: Never save 'spaces' list to Cloud adapter
                const settingsToSave = { ...newSettings };
                const mode = get().getSpaceStorageMode(activeSpaceId);
                if (mode === 'cloud') {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    delete (settingsToSave as any).spaces;
                }

                adapter.saveSettings(settingsToSave);
            });

            return {
                settings: newSettings
            };
        });
    },

    getSpaceStorageMode: (spaceId) => {
        const state = get();
        const space = state.settings.spaces.find(s => s.id === spaceId);
        return space?.storageMode || state.settings.storageMode || 'local';
    },

    updateSettings: (s) => {
        debouncedSaveToast();
        _set((state) => ({ settings: { ...state.settings, ...s } }));
        const newSettings = { ...get().settings, ...s };
        StorageFactory.getAdapter(newSettings.storageMode || 'local').then((adapter: StorageAdapter) => {
            const activeSpaceId = newSettings.activeSpace;
            if (adapter.switchSpace && activeSpaceId && activeSpaceId !== 'all') {
                try {
                    adapter.switchSpace(activeSpaceId);
                } catch (e) {
                    console.warn("Failed to switch space for settings update:", e);
                }
            }

            // Privacy Fix: Never save 'spaces' list to Cloud adapter
            const settingsToSave = { ...newSettings };
            if (newSettings.storageMode === 'cloud') {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                delete (settingsToSave as any).spaces;
            }

            adapter.saveSettings(settingsToSave);
        });
    },
});
