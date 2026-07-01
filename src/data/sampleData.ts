import { v4 as uuidv4 } from 'uuid';
import type { Transaction, Asset, Budget, Reminder, InvestmentLog } from '../types';

const DEMO_SPACE_ID = 'demo-space';

export const generateSampleTransactions = (): Transaction[] => {
    const today = new Date();
    const transactions: Transaction[] = [];

    // Salary (Income)
    transactions.push({
        id: uuidv4(),
        date: new Date(today.getFullYear(), today.getMonth(), 1).toISOString(),
        amount: 50000000,
        type: 'income',
        category: 'Salary',
        description: 'Monthly Salary from Tech Corp',
        spaceId: DEMO_SPACE_ID
    });

    // Rent (Expense)
    transactions.push({
        id: uuidv4(),
        date: new Date(today.getFullYear(), today.getMonth(), 5).toISOString(),
        amount: 12000000,
        type: 'expense',
        category: 'Housing',
        description: 'Monthly Rent',
        spaceId: DEMO_SPACE_ID
    });

    // Coffee (Expense x3)
    for (let i = 1; i <= 3; i++) {
        transactions.push({
            id: uuidv4(),
            date: new Date(today.getFullYear(), today.getMonth(), today.getDate() - i).toISOString(),
            amount: 55000,
            type: 'expense',
            category: 'Food & Beverage',
            description: 'Morning Coffee at Starbucks',
            spaceId: DEMO_SPACE_ID
        });
    }

    // Grocery (Expense)
    transactions.push({
        id: uuidv4(),
        date: new Date(today.getFullYear(), today.getMonth(), today.getDate() - 2).toISOString(),
        amount: 1500000,
        type: 'expense',
        category: 'Groceries',
        description: 'Weekly Grocery Haul',
        spaceId: DEMO_SPACE_ID
    });

    // Investment Deposit (Expense)
    transactions.push({
        id: uuidv4(),
        date: new Date(today.getFullYear(), today.getMonth(), 2).toISOString(),
        amount: 10000000,
        type: 'expense',
        category: 'Investment',
        description: 'Transfer to Stock Broker',
        spaceId: DEMO_SPACE_ID
    });

    return transactions;
};

export const generateSampleAssets = (): Asset[] => {
    return [
        {
            id: uuidv4(),
            name: 'Main Bank Account',
            type: 'Bank',
            value: 150000000,
            bucket: 'cash',
            lastUpdated: new Date().toISOString(),
            spaceId: DEMO_SPACE_ID
        },
        {
            id: uuidv4(),
            name: 'Stock Portfolio',
            type: 'Stock',
            value: 250000000,
            bucket: 'investment',
            lastUpdated: new Date().toISOString(),
            spaceId: DEMO_SPACE_ID
        },
        {
            id: uuidv4(),
            name: 'Emergency Fund',
            type: 'Cash',
            value: 50000000,
            bucket: 'cash',
            lastUpdated: new Date().toISOString(),
            spaceId: DEMO_SPACE_ID
        },
        {
            id: uuidv4(),
            name: 'Bitcoin Wallet',
            type: 'Crypto',
            value: 85000000,
            bucket: 'investment',
            lastUpdated: new Date().toISOString(),
            spaceId: DEMO_SPACE_ID
        }
    ];
};

export const generateSampleBudgets = (): Budget[] => {
    const currentYear = new Date().getFullYear();
    return [
        {
            id: uuidv4(),
            category: 'Food & Beverage',
            amount: 4000000,
            period: 'month',
            year: currentYear,
            spaceId: DEMO_SPACE_ID
        },
        {
            id: uuidv4(),
            category: 'Shopping',
            amount: 3000000,
            period: 'month',
            year: currentYear,
            spaceId: DEMO_SPACE_ID
        }
    ];
};

export const generateSampleReminders = (): Reminder[] => {
    const today = new Date();
    return [
        {
            id: uuidv4(),
            title: 'Pay Internet Bill',
            description: 'Fiber internet fee',
            amount: 350000,
            date: new Date(today.getFullYear(), today.getMonth() + 1, 15).toISOString(),
            time: '09:00',
            type: 'payment',
            isRecurring: true,
            frequency: 'monthly',
            spaceId: DEMO_SPACE_ID,
            isCompleted: false
        },
        {
            id: uuidv4(),
            title: 'Netflix Subscription',
            description: 'Monthly subscription',
            amount: 260000,
            date: new Date(today.getFullYear(), today.getMonth(), 28).toISOString(),
            time: '10:00',
            type: 'payment',
            isRecurring: true,
            frequency: 'monthly',
            spaceId: DEMO_SPACE_ID,
            isCompleted: false
        }
    ];
};

export const generateSampleInvestmentLogs = (): InvestmentLog[] => {
    // Generate some history for the chart
    const logs: InvestmentLog[] = [];
    const today = new Date();

    // Create 6 months of history
    for (let i = 5; i >= 0; i--) {
        const date = new Date(today.getFullYear(), today.getMonth() - i, 1);
        logs.push({
            id: uuidv4(),
            date: date.toISOString(),
            amount: 200000000 + (Math.random() * 50000000), // Random growth
            note: 'Monthly value update',
            spaceId: DEMO_SPACE_ID
        });
    }
    return logs;
};
