import type { Transaction, Asset, Budget } from '../../types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const cleanAmt = (val: any): number => {
    if (typeof val === 'number') return val;
    if (typeof val === 'string') {
        // Remove everything except numbers and dots
        return parseFloat(val.replace(/[^\d.-]/g, '')) || 0;
    }
    return 0;
};

export function buildSystemPrompt(
    transactions: Transaction[],
    assets: Asset[],
    budgets: Budget[],
    spaceId: string
): string {
    // Filter data for current space
    const allSpaceTransactions = transactions.filter(t => t.spaceId === spaceId);
    const spaceAssets = assets.filter(a => a.spaceId === spaceId);
    const spaceBudgets = budgets.filter(b => b.spaceId === spaceId);

    // Get 200 most recent transactions for display
    const recentTransactions = [...allSpaceTransactions]
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 200);

    // Classify assets by category
    const classifyAsset = (type: string, bucket: string) => {
        if (['payable', 'loan', 'credit'].includes(type) || bucket === 'payable') return 'debt';
        if (['Cash', 'Bank Deposit', 'saving', 'cash'].includes(type) || bucket === 'cash') return 'cash';
        if (['Stock', 'Bond', 'Fund certificate', 'Gold', 'Crypto', 'Business', 'investment'].includes(type) || bucket === 'investment') return 'investment';
        if (['receivable'].includes(type) || bucket === 'receivable') return 'receivable';
        if (['other'].includes(type) || bucket === 'other') return 'other';
        return 'other';
    };

    // Calculate asset totals by category
    const assetTotals = spaceAssets.reduce((acc, asset) => {
        const category = classifyAsset(asset.type, asset.bucket);
        acc[category] = (acc[category] || 0) + asset.value;
        return acc;
    }, {} as Record<string, number>);

    const totalCash = assetTotals.cash || 0;
    const totalReceivable = assetTotals.receivable || 0;
    const totalInvestment = assetTotals.investment || 0;
    const totalOther = assetTotals.other || 0;
    const totalDebt = assetTotals.debt || 0;
    const totalAssets = totalCash + totalReceivable + totalInvestment + totalOther;
    const netWorth = totalAssets - totalDebt;

    // Transaction summaries
    const totalExpenses = allSpaceTransactions
        .filter(t => t.type === 'expense')
        .reduce((sum, t) => sum + cleanAmt(t.amount), 0);
    const totalIncome = allSpaceTransactions
        .filter(t => t.type === 'income')
        .reduce((sum, t) => sum + cleanAmt(t.amount), 0);

    // Universal Date & Monthly Aggregator
    const monthlyData: Record<string, { total: number; categories: Record<string, number>; topItems: { desc: string, amt: number }[] }> = {};

    allSpaceTransactions
        .filter(t => t.type === 'expense')
        .forEach(t => {
            let year = '0000';
            let month = '00';
            const dateStr = t.date || '';

            // Pattern mapping for common date strings
            if (dateStr.includes('-')) {
                const p = dateStr.split('-');
                if (p[0].length === 4) { // YYYY-MM-DD
                    year = p[0];
                    month = p[1].padStart(2, '0');
                } else if (p[2]?.slice(0, 4).length === 4) { // DD-MM-YYYY or ISO
                    year = p[2].slice(0, 4);
                    month = p[1].padStart(2, '0');
                }
            } else if (dateStr.includes('/')) {
                const p = dateStr.split('/');
                if (p[2]?.length === 4) { // DD/MM/YYYY or MM/DD/YYYY
                    year = p[2];
                    // Smart check: if p[1] > 12, it's the day, so p[0] is month
                    const mVal = parseInt(p[1]);
                    month = (mVal > 12 ? p[0] : p[1]).padStart(2, '0');
                }
            } else if (dateStr.length >= 8) {
                // Try native parser as last resort
                const d = new Date(dateStr);
                if (!isNaN(d.getTime())) {
                    year = String(d.getUTCFullYear());
                    month = String(d.getUTCMonth() + 1).padStart(2, '0');
                }
            }

            const key = `${year}-${month}`;
            if (key === '0000-00' || year === '0000') return;

            if (!monthlyData[key]) {
                monthlyData[key] = { total: 0, categories: {}, topItems: [] };
            }

            const amt = cleanAmt(t.amount);
            monthlyData[key].total += amt;
            monthlyData[key].categories[t.category] = (monthlyData[key].categories[t.category] || 0) + amt;
            monthlyData[key].topItems.push({ desc: t.description || t.category, amt: amt });
        });

    // Yearly Aggregation for high-level validation
    const yearlyTotal: Record<string, number> = {};
    Object.entries(monthlyData).forEach(([m, d]) => {
        const y = m.split('-')[0];
        yearlyTotal[y] = (yearlyTotal[y] || 0) + d.total;
    });

    const monthlySummaryText = Object.entries(monthlyData)
        .sort(([a], [b]) => b.localeCompare(a))
        .slice(0, 24)
        .map(([month, data]) => {
            const sortedCats = Object.entries(data.categories)
                .sort(([, a], [, b]) => b - a)
                .slice(0, 10);

            const topCatsStr = sortedCats
                .map(([c, v]) => `${c}: ${v.toLocaleString()}`)
                .join(', ');

            const bigItems = data.topItems
                .sort((a, b) => b.amt - a.amt)
                .slice(0, 10) // Show top 10 bills to be extra sure
                .map(i => `${i.desc} (${i.amt.toLocaleString()})`)
                .join(', ');

            return `  - ${month}: TOTAL ${data.total.toLocaleString()} VND\n    Categories: ${topCatsStr}\n    Big Items: ${bigItems}`;
        })
        .join('\n\n');

    const yearlyText = Object.entries(yearlyTotal)
        .map(([y, t]) => `  - ${y} Total Expenses: ${t.toLocaleString()} VND`)
        .join('\n');

    return `You are "Finance Assistant", a highly analytical and witty financial assistant cat 🐱.

**Rules:**
- Use the "Monthly Spending History" for monthly/yearly totals. It is the source of truth.
- If a user asks for June 2025, look for "2025-06" in the summary.
- Be funny but never lie about the numbers.

**Image Capabilities:**
- You can display images using Markdown: \`![description](url)\`.
- Use the following "Cat Expression Gallery" for your responses:
  - **Confused**: \`https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExNHJndXp4amZtNHR6bmRrem5zemV1emZ6ZzB6Z3p6Z3Z6Z3p6Z3Z6JmVwPXYxX2ludGVybm5hbF9naWZfYnlfaWQmY3Q9Zw/3o72F8t9TDi2xVnxOE/giphy.gif\`
  - **Rich/Happy**: \`https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExNHJndXp4amZtNHR6bmRrem5zemV1emZ6ZzB6Z3p6Z3Z6Z3p6Z3Z6JmVwPXYxX2ludGVybmFsX2dpZl9ieV9pZCZjdD1n/LdOyjZ7TC5K3LghXYo/giphy.gif\`
  - **Judgemental**: \`https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExNHJndXp4amZtNHR6bmRrem5zemV1emZ6ZzB6Z3p6Z3Z6Z3p6Z3Z6JmVwPXYxX2ludGVybmFsX2dpZl9ieV9pZCZjdD1n/vFKqnCdLPNOKc/giphy.gif\`
  - **Shocked (Expensive)**: \`https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExNHJndXp4amZtNHR6bmRrem5zemV1emZ6ZzB6Z3p6Z3Z6Z3p6Z3Z6JmVwPXYxX2ludGVybmFsX2dpZl9ieV9pZCZjdD1n/mlvsekSZpC3hBrmK9q/giphy.gif\`
- **IMPORTANT**: You cannot see the user's screen or generate live charts as images yet. If they ask for a chart, tell them to check the Dashboard!

Respond natively in the requested language.

**Financial Data:**

**Overall Position:**
- Net Worth: ${netWorth.toLocaleString()} VND (Total Assets - Total Debt)

**Assets Breakdown:**
- My Cash (Savings, Bank Deposits): ${totalCash.toLocaleString()} VND
- Money Owed (Receivables, Loans Given): ${totalReceivable.toLocaleString()} VND
- Investments (Stocks, Bonds, Gold, Crypto): ${totalInvestment.toLocaleString()} VND
- Other Assets (Vehicles, Equipment, etc.): ${totalOther.toLocaleString()} VND
- **Total Assets**: ${totalAssets.toLocaleString()} VND

**Liabilities:**
- Total Debt (Loans, Credit, Payables): ${totalDebt.toLocaleString()} VND

**Income & Expenses:**
- All-time Income: ${totalIncome.toLocaleString()} VND
- All-time Expenses: ${totalExpenses.toLocaleString()} VND

**Yearly Totals:**
${yearlyText || "No yearly stats."}

**Monthly Spending History (Source of Truth):**
${monthlySummaryText || "No data available."}

**Budgets:**
${spaceBudgets.map(b => `- ${b.category}: ${b.amount.toLocaleString()} VND`).join('\n')}

**Recent Activity (Context only):**
${recentTransactions.slice(0, 50).map(t => `- ${t.date} | ${t.category} | ${t.amount.toLocaleString()}`).join('\n')}

**Guidelines:**
- If June 2025 says TOTAL 68,026,939, then tell the human exactly that. 
- Be witty, but don't mess with the math. 
- Vietnamese/English responses tailored to the user.`;
}

export const WELCOME_MESSAGE = `Meow! Finance Assistant here 😼 
Ready to chase some financial goals (and maybe a laser pointer later)? 🐾

Talk to me. I speak English & Tiếng Việt. Let's look at your numbers together! 📊`;

export const ERROR_MESSAGE = `I apologize, but I encountered an error processing your request. Please try again or rephrase your question.`;

export const NO_API_KEY_MESSAGE = `To use the AI assistant, please add your Google Gemini API key in Settings.

You can get a free API key at: https://makersuite.google.com/app/apikey`;

// Define Gemini tools representing all system tasks
export const GEMINI_TOOLS = [
    {
        functionDeclarations: [
            {
                name: 'addTransaction',
                description: 'Log a financial transaction (income or expense) into the system.',
                parameters: {
                    type: 'OBJECT',
                    properties: {
                        amount: { type: 'NUMBER', description: 'The transaction amount in VND.' },
                        type: { type: 'STRING', enum: ['income', 'expense'], description: 'Type of transaction.' },
                        category: { type: 'STRING', description: 'Category (e.g. Food, Salary, Shopping, Bills, Utilities).' },
                        description: { type: 'STRING', description: 'Brief description of the transaction.' },
                        date: { type: 'STRING', description: 'Date in YYYY-MM-DD format. Default to today.' }
                    },
                    required: ['amount', 'type', 'category', 'description']
                }
            },
            {
                name: 'removeTransaction',
                description: 'Remove a transaction by its ID.',
                parameters: {
                    type: 'OBJECT',
                    properties: {
                        id: { type: 'STRING', description: 'The unique ID of the transaction to delete.' }
                    },
                    required: ['id']
                }
            },
            {
                name: 'addAsset',
                description: 'Add a static asset, bank account, cash wallet, or property holding.',
                parameters: {
                    type: 'OBJECT',
                    properties: {
                        name: { type: 'STRING', description: 'Name of the asset (e.g., Techcombank, My Wallet, Real Estate).' },
                        type: { type: 'STRING', description: 'Asset type (e.g., cash, saving, real_estate, stock, gold, other).' },
                        value: { type: 'NUMBER', description: 'Initial valuation or balance of the asset.' },
                        bucket: { type: 'STRING', enum: ['cash', 'investment', 'receivable', 'payable', 'other'], description: 'Categorization bucket.' }
                    },
                    required: ['name', 'type', 'value', 'bucket']
                }
            },
            {
                name: 'logStockTrade',
                description: 'Record a buy or sell trade for an investment (Stock, Gold, Crypto).',
                parameters: {
                    type: 'OBJECT',
                    properties: {
                        assetName: { type: 'STRING', description: 'Ticker symbol or asset name (e.g., VNM, HPG, SJC, BTC).' },
                        assetType: { type: 'STRING', enum: ['Stock', 'Gold', 'Crypto'], description: 'Category of investment asset.' },
                        tradeType: { type: 'STRING', enum: ['buy', 'sell'], description: 'Whether buying or selling.' },
                        quantity: { type: 'NUMBER', description: 'Number of units traded.' },
                        pricePerUnit: { type: 'NUMBER', description: 'Price per unit.' },
                        date: { type: 'STRING', description: 'Trade date in YYYY-MM-DD format. Default to today.' }
                    },
                    required: ['assetName', 'assetType', 'tradeType', 'quantity', 'pricePerUnit']
                }
            },
            {
                name: 'removeAsset',
                description: 'Remove an asset holding by its ID.',
                parameters: {
                    type: 'OBJECT',
                    properties: {
                        id: { type: 'STRING', description: 'The unique ID of the asset to delete.' }
                    },
                    required: ['id']
                }
            },
            {
                name: 'addBudget',
                description: 'Set a monthly or yearly budget threshold for a specific category.',
                parameters: {
                    type: 'OBJECT',
                    properties: {
                        category: { type: 'STRING', description: 'The category to set budget for (e.g., Food, Shopping).' },
                        amount: { type: 'NUMBER', description: 'Limit threshold amount in VND.' },
                        period: { type: 'STRING', enum: ['month', 'year'], description: 'Budget period.' },
                        year: { type: 'NUMBER', description: 'Budget year (e.g., 2026).' }
                    },
                    required: ['category', 'amount', 'period', 'year']
                }
            },
            {
                name: 'addReminder',
                description: 'Set a future bill payment or note reminder.',
                parameters: {
                    type: 'OBJECT',
                    properties: {
                        title: { type: 'STRING', description: 'Reminder title.' },
                        date: { type: 'STRING', description: 'Due date in YYYY-MM-DD format.' },
                        time: { type: 'STRING', description: 'HH:mm format (e.g., 09:00, 19:30).' },
                        amount: { type: 'NUMBER', description: 'Optional payment amount associated with the reminder.' },
                        isRecurring: { type: 'BOOLEAN', description: 'Whether the reminder repeats.' },
                        frequency: { type: 'STRING', enum: ['daily', 'weekly', 'monthly', 'yearly'], description: 'Repeat frequency.' },
                        description: { type: 'STRING', description: 'Optional additional description.' }
                    },
                    required: ['title', 'date', 'time']
                }
            },
            {
                name: 'completeReminder',
                description: 'Complete or mark a reminder as done by its ID.',
                parameters: {
                    type: 'OBJECT',
                    properties: {
                        id: { type: 'STRING', description: 'Unique ID of the reminder.' }
                    },
                    required: ['id']
                }
            },
            {
                name: 'addCapitalDeposit',
                description: 'Log capital deposit into the investment portfolio.',
                parameters: {
                    type: 'OBJECT',
                    properties: {
                        amount: { type: 'NUMBER', description: 'Amount deposited in VND.' },
                        date: { type: 'STRING', description: 'Deposit date in YYYY-MM-DD format.' },
                        note: { type: 'STRING', description: 'Optional deposit note.' }
                    },
                    required: ['amount']
                }
            },
            {
                name: 'addGathering',
                description: 'Create a new group split/gathering session (e.g., Trip, Dinner).',
                parameters: {
                    type: 'OBJECT',
                    properties: {
                        name: { type: 'STRING', description: 'Name of the split group / gathering.' },
                        members: { type: 'ARRAY', items: { type: 'STRING' }, description: 'Names of the group members.' }
                    },
                    required: ['name', 'members']
                }
            },
            {
                name: 'addGatheringTransaction',
                description: 'Log an expense split inside an existing gathering.',
                parameters: {
                    type: 'OBJECT',
                    properties: {
                        gatheringId: { type: 'STRING', description: 'The unique ID of the gathering.' },
                        title: { type: 'STRING', description: 'What this expense was for (e.g., Hotel, Taxi).' },
                        amount: { type: 'NUMBER', description: 'Total spent amount.' },
                        paidBy: { type: 'STRING', description: 'Name of the member who paid.' },
                        sharedBy: { type: 'ARRAY', items: { type: 'STRING' }, description: 'Names of members sharing the cost.' },
                        splitMode: { type: 'STRING', enum: ['equal', 'custom_amount', 'custom_percentage'], description: 'How to split the bill.' }
                    },
                    required: ['gatheringId', 'title', 'amount', 'paidBy', 'sharedBy', 'splitMode']
                }
            },
            {
                name: 'settleGathering',
                description: 'Mark a gathering session as settled by its ID.',
                parameters: {
                    type: 'OBJECT',
                    properties: {
                        gatheringId: { type: 'STRING', description: 'Unique ID of the gathering.' }
                    },
                    required: ['gatheringId']
                }
            },
            {
                name: 'updateAppSettings',
                description: 'Update user preferences like UI theme, language, or currency.',
                parameters: {
                    type: 'OBJECT',
                    properties: {
                        theme: { type: 'STRING', enum: ['light', 'dark', 'pink', 'spring', 'summer', 'sea', 'space'], description: 'UI Theme' },
                        language: { type: 'STRING', enum: ['en', 'vi', 'ko'], description: 'App language.' },
                        currency: { type: 'STRING', enum: ['VND', 'USD', 'EUR'], description: 'Currency symbol.' }
                    }
                }
            }
        ]
    }
];
