import type { Transaction, Asset, Budget, SpaceReference } from '../types';

// Define a type that covers potential shapes of the state during migration
// We use 'any' here intentionally because we are dealing with historical state shapes
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const migrateState = (persistedState: any, version: number): any => {
    const newState = { ...persistedState };

    console.log(`Migrating from version ${version}`);

    // Migration from v0 or v1 to v2
    if (version < 2) {
        // Create default spaces
        const personalSpaceId = 'personal';
        const familySpaceId = 'family';

        // Initialize spaces in settings if not present
        if (!newState.settings.spaces) {
            newState.settings.spaces = [
                { id: personalSpaceId, name: 'Personal' }
            ];
        }

        // Migrate activeProfile string to activeSpace ID
        if (newState.settings.activeProfile) {
            newState.settings.activeSpace = newState.settings.activeProfile === 'family' ? familySpaceId : personalSpaceId;
            delete newState.settings.activeProfile;
        }

        // Migrate Transactions
        if (Array.isArray(newState.transactions)) {
             
            newState.transactions = newState.transactions.map((t: Transaction & { profile?: string }) => ({
                ...t,
                spaceId: t.profile === 'family' ? familySpaceId : personalSpaceId,
                profile: undefined // Cleanup old field
            }));
        }

        // Migrate Assets
        if (Array.isArray(newState.assets)) {
             
            newState.assets = newState.assets.map((a: Asset & { profile?: string }) => ({
                ...a,
                spaceId: a.profile === 'family' ? familySpaceId : personalSpaceId,
                profile: undefined
            }));
        }

        // Migrate Budgets
        if (Array.isArray(newState.budgets)) {
             
            newState.budgets = newState.budgets.map((b: Budget & { profile?: string }) => ({
                ...b,
                spaceId: b.profile === 'family' ? familySpaceId : personalSpaceId,
                profile: undefined
            }));
        }
    }

    // Migration to v3: Ensure investment categories exist
    if (version < 3) {
        if (newState.settings && newState.settings.categories && !newState.settings.categories.investment) {
            newState.settings.categories = {
                ...newState.settings.categories,
                investment: ['Stock', 'Bond', 'Fund certificate', 'Gold', 'Crypto']
            };
        }
    }

    // Migration to v4: Add App Name
    if (version < 4) {
        if (!newState.settings.appName) {
            newState.settings.appName = 'Personal Wealth';
        }
    }

    // Migration to v5: Seed initial Gemini API Keys
    if (version < 5) {
        // SECURITY FIX: Do not seed hardcoded keys. Initialize empty array.
        if (!newState.settings.geminiApiKeys) {
            newState.settings.geminiApiKeys = [];
        }
    }

    // Migration to v6: Add Asset Automation settings and Correction category
    if (version < 6) {
        if (!newState.settings.assetAutomation) {
            newState.settings.assetAutomation = {
                enabled: false
            };
        }
        // Add Correction category if missing
        if (newState.settings.categories) {
            if (newState.settings.categories.expense && !newState.settings.categories.expense.includes('Correction')) {
                newState.settings.categories.expense.push('Correction');
            }
            if (newState.settings.categories.income && !newState.settings.categories.income.includes('Correction')) {
                newState.settings.categories.income.push('Correction');
            }
        }
    }

    // Migration to v7: Move global settings into the personal space
    if (version < 7) {
         
        const personalSpace = newState.settings.spaces?.find((sp: SpaceReference) => sp.id === 'personal');
        if (personalSpace) {
            // Move categories
            if (newState.settings.categories && !personalSpace.categories) {
                personalSpace.categories = newState.settings.categories;
            }
            // Move currency
            if (newState.settings.currency && !personalSpace.currency) {
                personalSpace.currency = newState.settings.currency;
            }
            // Move budgetRules
            if (newState.settings.budgetRules && !personalSpace.budgetRules) {
                personalSpace.budgetRules = newState.settings.budgetRules;
            }
            // Move assetAutomation
            if (newState.settings.assetAutomation && !personalSpace.assetAutomation) {
                personalSpace.assetAutomation = newState.settings.assetAutomation;
            }
            // Move googleSheets -> Note: Original code had copy-paste error here (checking assetAutomation but assigning assetAutomation).
            // Assuming this was meant to be googleSheets or similar, but preserving original logic for now 
            // to avoid changing behavior during refactor, OR fixing it if obvious.
            // Looking at source:
            // if (newState.settings.assetAutomation && !personalSpace.assetAutomation) {
            //      personalSpace.assetAutomation = newState.settings.assetAutomation;
            // }
            // The block appeared twice in original. I will remove the duplicate.
        }
    }

    return newState;
};
