import { describe, it, expect } from 'vitest';
import { migrateState } from '../migrations';

/**
 * Tests for store migrations
 * Each test covers one version migration step.
 */

describe('migrateState', () => {
    // Helper to create a minimal state with settings
    const baseState = (overrides = {}) => ({
        transactions: [],
        assets: [],
        budgets: [],
        settings: {
            theme: 'light',
            language: 'en',
            ...overrides,
        },
    });

    describe('v0/v1 → v2: Space migration', () => {
        it('creates default spaces when none exist', () => {
            const state = baseState();
            const result = migrateState(state, 0);

            expect(result.settings.spaces).toMatchObject([
                expect.objectContaining({ id: 'personal', name: 'Personal' }),
            ]);
        });

        it('maps activeProfile to activeSpace', () => {
            const state = baseState({ activeProfile: 'family' });
            const result = migrateState(state, 0);

            expect(result.settings.activeSpace).toBe('family');
            expect(result.settings.activeProfile).toBeUndefined();
        });

        it('maps personal activeProfile correctly', () => {
            const state = baseState({ activeProfile: 'personal' });
            const result = migrateState(state, 1);

            expect(result.settings.activeSpace).toBe('personal');
        });

        it('migrates transaction profile to spaceId', () => {
            const state = {
                ...baseState(),
                transactions: [
                    { id: '1', amount: 100, profile: 'family' },
                    { id: '2', amount: 200, profile: 'personal' },
                    { id: '3', amount: 300 }, // no profile
                ],
            };
            const result = migrateState(state, 0);

            expect(result.transactions[0].spaceId).toBe('family');
            expect(result.transactions[1].spaceId).toBe('personal');
            expect(result.transactions[2].spaceId).toBe('personal');
        });

        it('migrates asset profile to spaceId', () => {
            const state = {
                ...baseState(),
                assets: [{ id: 'a1', name: 'Cash', profile: 'family' }],
            };
            const result = migrateState(state, 0);

            expect(result.assets[0].spaceId).toBe('family');
        });

        it('migrates budget profile to spaceId', () => {
            const state = {
                ...baseState(),
                budgets: [{ id: 'b1', category: 'Food', profile: 'family' }],
            };
            const result = migrateState(state, 0);

            expect(result.budgets[0].spaceId).toBe('family');
        });
    });

    describe('v2 → v3: Investment categories', () => {
        it('adds investment categories when missing', () => {
            const state = baseState({
                categories: { income: ['Salary'], expense: ['Food'] },
            });
            const result = migrateState(state, 2);

            expect(result.settings.categories.investment).toEqual([
                'Stock', 'Bond', 'Fund certificate', 'Gold', 'Crypto',
            ]);
        });

        it('does not overwrite existing investment categories', () => {
            const state = baseState({
                categories: {
                    income: ['Salary'],
                    expense: ['Food'],
                    investment: ['Custom'],
                },
            });
            const result = migrateState(state, 2);

            expect(result.settings.categories.investment).toEqual(['Custom']);
        });
    });

    describe('v3 → v4: App name', () => {
        it('sets default app name', () => {
            const state = baseState();
            const result = migrateState(state, 3);

            expect(result.settings.appName).toBe('Personal Wealth');
        });

        it('does not overwrite existing app name', () => {
            const state = baseState({ appName: 'My App' });
            const result = migrateState(state, 3);

            expect(result.settings.appName).toBe('My App');
        });
    });

    describe('v4 → v5: Gemini API keys', () => {
        it('initializes empty geminiApiKeys array', () => {
            const state = baseState();
            const result = migrateState(state, 4);

            expect(result.settings.geminiApiKeys).toEqual([]);
        });

        it('does not overwrite existing API keys', () => {
            const state = baseState({ geminiApiKeys: ['key1'] });
            const result = migrateState(state, 4);

            expect(result.settings.geminiApiKeys).toEqual(['key1']);
        });
    });

    describe('v5 → v6: Asset automation & Correction category', () => {
        it('adds asset automation settings', () => {
            const state = baseState();
            const result = migrateState(state, 5);

            expect(result.settings.assetAutomation).toEqual({ enabled: false });
        });

        it('adds Correction to expense and income categories', () => {
            const state = baseState({
                categories: { income: ['Salary'], expense: ['Food'] },
            });
            const result = migrateState(state, 5);

            expect(result.settings.categories.expense).toContain('Correction');
            expect(result.settings.categories.income).toContain('Correction');
        });

        it('does not duplicate Correction if already present', () => {
            const state = baseState({
                categories: {
                    income: ['Salary', 'Correction'],
                    expense: ['Food', 'Correction'],
                },
            });
            const result = migrateState(state, 5);

            const incomeCorrections = result.settings.categories.income.filter(
                (c: string) => c === 'Correction'
            );
            expect(incomeCorrections).toHaveLength(1);
        });
    });

    describe('v6 → v7: Move global settings to personal space', () => {
        it('moves categories, currency, budgetRules, assetAutomation to personal space', () => {
            const state = baseState({
                categories: { income: ['Salary'], expense: ['Food'] },
                currency: 'VND',
                budgetRules: { needs: 50, wants: 30, savings: 20 },
                assetAutomation: { enabled: true, targetWalletId: 'w1' },
                spaces: [{ id: 'personal', name: 'Personal' }],
            });
            const result = migrateState(state, 6);

            const personalSpace = result.settings.spaces.find(
                (s: { id: string }) => s.id === 'personal'
            );
            expect(personalSpace.categories).toEqual({
                income: ['Salary'],
                expense: ['Food'],
            });
            expect(personalSpace.currency).toBe('VND');
            expect(personalSpace.budgetRules).toEqual({
                needs: 50, wants: 30, savings: 20,
            });
            expect(personalSpace.assetAutomation).toEqual({
                enabled: true, targetWalletId: 'w1',
            });
        });

        it('does not overwrite existing space settings', () => {
            const state = baseState({
                categories: { income: ['Salary'] },
                spaces: [{
                    id: 'personal',
                    name: 'Personal',
                    categories: { income: ['Custom'] },
                }],
            });
            const result = migrateState(state, 6);

            const personalSpace = result.settings.spaces.find(
                (s: { id: string }) => s.id === 'personal'
            );
            expect(personalSpace.categories).toEqual({ income: ['Custom'] });
        });
    });

    describe('Full migration path (v0 to latest)', () => {
        it('applies all migrations from v0', () => {
            const state = {
                transactions: [
                    { id: '1', amount: 100, profile: 'personal' },
                ],
                assets: [],
                budgets: [],
                settings: {
                    theme: 'dark',
                    language: 'en',
                    activeProfile: 'personal',
                    categories: { income: ['Salary'], expense: ['Food'] },
                    currency: 'USD',
                },
            };

            const result = migrateState(state, 0);

            // v2: spaces created, profile → spaceId
            expect(result.settings.spaces).toBeDefined();
            expect(result.transactions[0].spaceId).toBe('personal');

            // v3: investment categories
            expect(result.settings.categories.investment).toBeDefined();

            // v4: app name
            expect(result.settings.appName).toBe('Personal Wealth');

            // v5: gemini keys
            expect(result.settings.geminiApiKeys).toEqual([]);

            // v6: asset automation + Correction
            expect(result.settings.assetAutomation).toEqual({ enabled: false });
            expect(result.settings.categories.expense).toContain('Correction');

            // v7: settings moved to personal space
            const personal = result.settings.spaces.find(
                (s: { id: string }) => s.id === 'personal'
            );
            expect(personal.currency).toBe('USD');
        });
    });
});
