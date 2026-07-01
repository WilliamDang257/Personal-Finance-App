import type { Asset, Budget, Transaction, AppSettings, Reminder, MonthlySummary, InvestmentLog, ChatMessage, Gathering } from '../types';

export const generateDemoData = (spaceId: string = 'personal'): {
    assets: Asset[],
    budgets: Budget[],
    transactions: Transaction[],
    settings: AppSettings,
    monthlySummaries: MonthlySummary[],
    chatMessages: ChatMessage[],
    reminders: Reminder[],
    investmentLogs: InvestmentLog[],
    gatherings: Gathering[]
} => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth(); // 0-indexed
    const currentDay = now.getDate();

    // Helper to format date as YYYY-MM-DD in local time
    const formatDate = (date: Date) => {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    };

    // Helper to get date string relative to now
    const getDate = (daysAgo: number) => {
        const d = new Date(now);
        d.setDate(d.getDate() - daysAgo);
        return formatDate(d);
    };

    // Helper for specific date
    const getDateString = (year: number, month: number, day: number) => {
        // month is 1-indexed for input clarity, converted to 0-indexed for Date
        const d = new Date(year, month - 1, day);
        // Ensure we don't return future dates
        if (d > now) return formatDate(now);
        return formatDate(d);
    };

    const getRandomInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

    // --- 1. Diverse Assets (Realistic VND) ---
    const assets: Asset[] = [
        // Cash & Bank
        {
            id: `demo-cash-1-${spaceId}`,
            name: 'Wallet Cash',
            type: 'cash',
            value: 2500000, // 2.5M VND
            spaceId,
            bucket: 'cash',
            lastUpdated: getDate(0)
        },
        {
            id: `demo-cash-2-${spaceId}`,
            name: 'Techcombank (Checking)',
            type: 'Bank Deposit',
            value: 15600000, // 15.6M VND
            spaceId,
            bucket: 'cash',
            lastUpdated: getDate(1)
        },
        {
            id: `demo-cash-3-${spaceId}`,
            name: 'TPBank (Savings)',
            type: 'saving',
            value: 120000000, // 120M VND
            spaceId,
            bucket: 'cash',
            lastUpdated: getDate(5)
        },

        // Investments
        {
            id: `demo-inv-1-${spaceId}`,
            name: 'FPT Corp (FPT)',
            type: 'Stock',
            value: 45000000, // ~45M VND
            quantity: 300,
            pricePerUnit: 150000,
            spaceId,
            bucket: 'investment',
            cafefUrl: 'https://cafef.vn/du-lieu/hose/FPT-cong-ty-co-phan-fpt.chn',
            lastUpdated: getDate(1)
        },
        {
            id: `demo-inv-2-${spaceId}`,
            name: 'SJC Gold Ring',
            type: 'Gold',
            value: 85000000, // 85M VND
            quantity: 1, // 1 tael (luong) roughly
            pricePerUnit: 85000000,
            spaceId,
            bucket: 'investment',
            goldType: 'DOHNL',
            lastUpdated: getDate(2)
        },
        {
            id: `demo-inv-3-${spaceId}`,
            name: 'Bitcoin (BTC)',
            type: 'Crypto',
            value: 50000000, // 50M VND
            quantity: 0.02,
            pricePerUnit: 2500000000,
            spaceId,
            bucket: 'investment',
            lastUpdated: getDate(0)
        },

        // Receivables (Money Owed)
        {
            id: `demo-recv-1-${spaceId}`,
            name: 'Lent to Minh (Co-worker)',
            type: 'receivable',
            value: 5000000, // 5M VND remaining
            spaceId,
            bucket: 'receivable',
            sourceWalletId: `demo-cash-2-${spaceId}`, // Originally lent from Techcombank
            lastUpdated: getDate(20)
        },

        // Liabilities
        {
            id: `demo-liab-1-${spaceId}`,
            name: 'VIB Credit Card',
            type: 'credit',
            value: 8500000, // 8.5M VND debt
            spaceId,
            bucket: 'payable',
            lastUpdated: getDate(3)
        },
        // Other Assets (Real Estate, Vehicles)
        {
            id: `demo-real-1-${spaceId}`,
            name: 'Private Apartment',
            type: 'Real Estate',
            value: 3000000000, // 3B VND
            spaceId,
            bucket: 'other',
            lastUpdated: getDate(30)
        },
        {
            id: `demo-veh-1-${spaceId}`,
            name: 'Honda SH',
            type: 'Vehicle',
            value: 80000000, // 80M VND
            spaceId,
            bucket: 'other',
            lastUpdated: getDate(10)
        },
        {
            id: `demo-car-1-${spaceId}`,
            name: 'Toyota Camry',
            type: 'Vehicle',
            value: 1200000000, // 1.2B VND
            spaceId,
            bucket: 'other',
            lastUpdated: getDate(15)
        }
    ];

    // --- 2. Categories ---
    const expenseCategories = ['Daily fund', 'Love fund', 'Career development', 'Health', 'Traveling', 'Family Support', 'Shopping', 'Other', 'Lending'];
    const incomeCategories = ['Salary', 'Freelance', 'Other', 'Investments', 'Lending Correction']; // Added Investments for clarity

    // --- 3. Budgets ---
    // Create budgets for 2025 and 2026
    const budgets: Budget[] = [];
    [2025, 2026].forEach(year => {
        if (year > currentYear) return;

        budgets.push(
            {
                id: `demo-budget-daily-${year}`,
                category: 'Daily fund',
                amount: 120000000, // 10M/month -> 120M/year
                period: 'year',
                year,
                spaceId,
                subItems: [
                    { id: `sub-1-${year}`, name: 'Food & Drinks', amount: 84000000 },
                    { id: `sub-2-${year}`, name: 'Grab/Fuel', amount: 24000000 },
                    { id: `sub-3-${year}`, name: 'Mobile/Internet', amount: 12000000 }
                ]
            },
            {
                id: `demo-budget-conf-${year}`,
                category: 'Love fund',
                amount: 24000000, // 2M/month
                period: 'year',
                year,
                spaceId
            },
            {
                id: `demo-budget-travel-${year}`,
                category: 'Traveling',
                amount: 50000000, // 50M/year
                period: 'year',
                year,
                spaceId
            }
        );
    });

    // --- 4. Transactions ---
    const transactions: Transaction[] = [];

    // Helper to generate transactions for a specific month
    const generateMonthTransactions = (year: number, month: number) => {
        const isFuture = year > currentYear || (year === currentYear && month > currentMonth);
        if (isFuture) return;

        const isCurrentMonth = year === currentYear && month === currentMonth;
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const maxDay = isCurrentMonth ? currentDay : daysInMonth;

        // 1. Monthly Income (Salary)
        if (maxDay >= 5) { // Paid on 5th
            transactions.push({
                id: crypto.randomUUID(),
                date: getDateString(year, month + 1, 5),
                amount: 35000000, // 35M VND
                category: 'Salary',
                description: 'Monthly Salary - Tech Corp',
                type: 'income',
                spaceId,
                destinationWalletId: `demo-cash-2-${spaceId}` // Techcombank
            });
        }

        // 2. Monthly Fixed Expenses
        if (maxDay >= 1) { // Rent on 1st
            transactions.push({
                id: crypto.randomUUID(),
                date: getDateString(year, month + 1, 1),
                amount: 8500000, // 8.5M Rent
                category: 'Daily fund', // Or Family Support depending on view
                description: 'Monthly Apartment Rent',
                type: 'expense',
                spaceId,
                sourceWalletId: `demo-cash-2-${spaceId}`
            });
        }

        // 3. Random Daily Expenses
        const numExpenses = isCurrentMonth ? Math.floor(maxDay * 1.5) : getRandomInt(25, 40);

        for (let i = 0; i < numExpenses; i++) {
            const day = getRandomInt(1, maxDay);
            const category = expenseCategories[getRandomInt(0, expenseCategories.length - 1)];
            let amount = 0;
            let description = '';

            switch (category) {
                case 'Daily fund':
                    amount = getRandomInt(40000, 150000); // 40k - 150k
                    description = getRandomInt(0, 1) ? 'Lunch' : 'Dinner with friends';
                    break;
                case 'Shopping':
                    amount = getRandomInt(200000, 1500000); // 200k - 1.5M
                    description = getRandomInt(0, 1) ? 'Shopee Order' : 'Uniqlo Clothes';
                    break;
                case 'Traveling':
                    if (getRandomInt(1, 10) > 8) { // Occasional
                        amount = getRandomInt(500000, 2000000);
                        description = 'Weekend getaway booking';
                    } else {
                        // Skip if not lucky
                        continue;
                    }
                    break;
                case 'Love fund':
                    amount = getRandomInt(200000, 1000000);
                    description = 'Date night';
                    break;
                case 'Career development':
                    amount = getRandomInt(100000, 500000);
                    description = 'Books';
                    break;
                case 'Health':
                    amount = getRandomInt(200000, 1000000);
                    description = 'Supplements';
                    break;
                case 'Family Support':
                    amount = getRandomInt(1000000, 3000000);
                    description = 'Sent home';
                    break;
                case 'Lending': // Skip random lending
                case 'Other':
                    amount = getRandomInt(50000, 500000);
                    description = 'Miscellaneous';
                    break;
                default:
                    // Fallback
                    amount = 50000;
                    description = 'Item';
            }

            if (amount > 0 && category !== 'Lending') { // Exclude lending from random gen
                transactions.push({
                    id: crypto.randomUUID(),
                    date: getDateString(year, month + 1, day),
                    amount,
                    category,
                    description,
                    type: 'expense',
                    spaceId
                });
            }
        }
    };

    // Generate for all months
    // 2025
    for (let m = 0; m < 12; m++) generateMonthTransactions(2025, m);
    // 2026 until now
    for (let m = 0; m <= currentMonth; m++) generateMonthTransactions(2026, m);

    // --- 5. Specific Features Scenarios ---

    // A. Lending Money (Receivable)
    // Lent 10M on Jan 15, 2025
    transactions.push({
        id: crypto.randomUUID(),
        date: getDateString(2025, 1, 15),
        amount: 10000000,
        category: 'Lending',
        description: 'Lend money to Minh',
        type: 'expense',
        spaceId,
        sourceWalletId: `demo-cash-2-${spaceId}`, // From bank
        targetWalletId: `demo-recv-1-${spaceId}`  // To Receivable Asset
    });

    // Repayment 5M on June 20, 2025
    transactions.push({
        id: crypto.randomUUID(),
        date: getDateString(2025, 6, 20),
        amount: 5000000,
        category: 'Lending', // Repayment is incoming but conceptually related to lending
        description: 'Minh repaid part 1',
        type: 'income',
        spaceId,
        targetWalletId: `demo-recv-1-${spaceId}`, // From Receivable Asset (reduces it)
        destinationWalletId: `demo-cash-2-${spaceId}` // To Bank
    });
    // Net receivable value logic: 0 + 10M (exp) - 5M (inc) = 5M remaining. Matches asset value.

    // B. Investment Transactions (Buy Assets)
    // Bought FPT
    transactions.push({
        id: crypto.randomUUID(),
        date: getDateString(2025, 3, 10),
        amount: 32000000, // Bought for 32M
        category: 'Other', // Investment outflow
        description: 'Buy FPT Stocks',
        type: 'expense',
        spaceId,
        targetWalletId: `demo-inv-1-${spaceId}` // Increases Stock Asset
    });

    // C. Bonus (Income)
    transactions.push({
        id: crypto.randomUUID(),
        date: getDateString(2025, 12, 31),
        amount: 50000000, // Tet Bonus
        category: 'Salary',
        description: 'Tet Bonus 2025',
        type: 'income',
        spaceId
    });


    // --- 6. Reminders ---
    const reminders: Reminder[] = [
        {
            id: `demo-rem-1-${spaceId}`,
            title: 'Pay Credit Card',
            description: 'VIB Statement due',
            date: getDate(2),
            time: '10:00',
            isRecurring: true,
            frequency: 'monthly',
            type: 'payment',
            category: 'Daily fund',
            amount: 8500000,
            spaceId,
            isCompleted: false
        },
        {
            id: `demo-rem-2-${spaceId}`,
            title: 'Netflix Subscription',
            description: 'Monthly charge',
            date: getDate(15),
            time: '09:00',
            isRecurring: true,
            frequency: 'monthly',
            type: 'payment',
            category: 'Daily fund',
            amount: 260000,
            spaceId,
            isCompleted: false
        }
    ];

    // --- 7. Investment Logs (History) ---
    const investmentLogs: InvestmentLog[] = [
        {
            id: crypto.randomUUID(),
            date: getDateString(2025, 3, 10),
            amount: 32000000,
            note: 'Initial Buy FPT',
            spaceId
        },
        {
            id: crypto.randomUUID(),
            date: getDateString(2025, 3, 11),
            amount: 50000000,
            note: 'Buy BTC',
            spaceId
        }
    ];

    // --- 8. Gatherings ---
    const gatherings: Gathering[] = [
        {
            id: `demo-gathering-1-${spaceId}`,
            name: 'Singapore Trip 2026',
            description: 'Weekend trip with the group',
            date: getDate(10),
            currency: 'SGD',
            members: [
                { name: 'You' },
                { name: 'Hoang' },
                { name: 'Mai' },
                { name: 'Long' }
            ],
            transactions: [
                {
                    id: crypto.randomUUID(),
                    title: 'Flight Tickets',
                    amount: 1200,
                    currency: 'SGD',
                    paidBy: 'You',
                    sharedBy: ['You', 'Hoang', 'Mai', 'Long'],
                    splitMode: 'equal',
                    date: getDate(12)
                },
                {
                    id: crypto.randomUUID(),
                    title: 'Hotel Booking',
                    amount: 800,
                    currency: 'SGD',
                    paidBy: 'Hoang',
                    sharedBy: ['You', 'Hoang', 'Mai', 'Long'],
                    splitMode: 'equal',
                    date: getDate(11)
                },
                {
                    id: crypto.randomUUID(),
                    title: 'Seafood Dinner',
                    amount: 350,
                    currency: 'SGD',
                    paidBy: 'Mai',
                    sharedBy: ['You', 'Hoang', 'Mai', 'Long'],
                    splitMode: 'equal',
                    date: getDate(10)
                }
            ],
            status: 'open',
            spaceId
        },
        {
            id: `demo-gathering-2-${spaceId}`,
            name: 'Farewell Dinner',
            description: 'Dinner for Tu',
            date: getDate(30),
            currency: 'VND',
            members: [
                { name: 'You' },
                { name: 'Tu' },
                { name: 'An' }
            ],
            transactions: [
                {
                    id: crypto.randomUUID(),
                    title: 'Dinner at Pizza 4Ps',
                    amount: 1500000,
                    currency: 'VND',
                    paidBy: 'You',
                    sharedBy: ['You', 'An'], // Tu doesn't pay
                    splitMode: 'equal',
                    date: getDate(30)
                }
            ],
            status: 'settled',
            spaceId,
            settlementSnapshot: [
                { from: 'An', to: 'You', amount: 750000 }
            ]
        }
    ];

    // --- 9. Settings ---
    const settings: AppSettings = {
        currency: 'VND',
        theme: 'light',
        activeSpace: spaceId,
        spaces: [
            { id: 'personal', name: 'Personal' }
        ],
        budgetRules: { enforceUniqueCategory: true },
        categories: {
            expense: expenseCategories,
            income: incomeCategories,
            investment: ['Stock', 'Bond', 'Gold', 'Crypto', 'Fund']
        },
        language: 'en',
        chat: {
            enabled: false,
            provider: 'gemini',
            enableProactive: false
        },
        security: {
            enabled: false
        }
    };

    return {
        assets,
        budgets,
        transactions: transactions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
        settings,
        monthlySummaries: [],
        chatMessages: [],
        reminders,
        investmentLogs,
        gatherings
    };
};
