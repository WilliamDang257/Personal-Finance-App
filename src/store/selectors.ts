import type { AppState } from '../hooks/useStore';

// Typed selector helper
type Selector<T> = (state: AppState) => T;

// --- Root Selectors ---
export const selectTransactions: Selector<AppState['transactions']> = (state) => state.transactions;
export const selectAssets: Selector<AppState['assets']> = (state) => state.assets;
export const selectBudgets: Selector<AppState['budgets']> = (state) => state.budgets;
export const selectSettings: Selector<AppState['settings']> = (state) => state.settings;
export const selectMonthlySummaries: Selector<AppState['monthlySummaries']> = (state) => state.monthlySummaries;

// --- Settings Selectors ---
export const selectActiveSpace: Selector<string> = (state) => state.settings.activeSpace;
export const selectCurrency: Selector<string> = (state) => {
    const activeSpace = state.settings.spaces.find(s => s.id === state.settings.activeSpace);
    return activeSpace?.currency || state.settings.currency || 'USD';
};

// --- Action Selectors ---
export const selectAddMonthlySummary = (state: AppState) => state.addMonthlySummary;
export const selectUpdateMonthlySummary = (state: AppState) => state.updateMonthlySummary;

// --- Computed Selectors (for use with useShallow) ---
// Note: These return new objects/arrays, so they must be used with shallow comparison in the component
export const selectDashboardData = (state: AppState) => ({
    transactions: state.transactions,
    assets: state.assets,
    budgets: state.budgets,
    settings: state.settings,
    spaceCurrency: selectCurrency(state),
});

export const selectTransactionData = (state: AppState) => ({
    transactions: state.transactions,
    settings: state.settings,
    spaceCurrency: selectCurrency(state),
});

export const selectAssetData = (state: AppState) => ({
    assets: state.assets,
    settings: state.settings,
    spaceCurrency: selectCurrency(state),
});

