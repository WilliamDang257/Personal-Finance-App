import type { GuideStep } from './GuideTour';

export const GUIDE_STEPS: GuideStep[] = [
    {
        target: 'center',
        title: 'Your All-in-One Financial Guide',
        content: "This comprehensive tour covers every feature of your application. Let's explore your wealth command center.",
        position: 'center'
    },
    {
        target: '#dashboard-overview',
        title: 'Master Dashboard',
        content: 'Get a 360-degree view of your net worth, spending trends, and budget health in real-time.',
        position: 'bottom'
    },
    {
        target: '#expenses-tab',
        title: 'Expense Tracking',
        content: 'Categorize and track every expense. Use the tabs to switch between spending and earning views.',
        position: 'bottom'
    },
    {
        target: '#income-tab',
        title: 'Income Streams',
        content: 'Monitor your salary, bonuses, and side hustles. Tracking income is as important as tracking expenses.',
        position: 'bottom'
    },
    {
        target: '#assets-equity-page',
        title: 'Cash & Receivables',
        content: 'Keep track of your bank balances, cash-on-hand, and money owed to you.',
        position: 'bottom'
    },
    {
        target: '#investments-portfolio',
        title: 'Investment Portfolio',
        content: 'View your stocks, crypto, and gold. High-fidelity charts help you monitor growth and allocation.',
        position: 'bottom'
    },
    {
        target: '#assets-liability-page',
        title: 'Liabilities',
        content: 'Track debts, loans, and payables. Reducing liabilities is key to increasing your net worth.',
        position: 'bottom'
    },
    {
        target: '#budgets-page',
        title: 'Smart Budgets',
        content: 'Set monthly or yearly limits for any category. The app alerts you when you approach your limit.',
        position: 'bottom'
    },
    {
        target: '#reminders-page',
        title: 'Bill Reminders',
        content: 'Never miss a payment again. Get notified about upcoming and overdue bills.',
        position: 'bottom'
    },
    {
        target: '#workspace-switcher',
        title: 'Multiple Spaces',
        content: 'Separate your Professional, Personal, and Family finances with just one click using Spaces.',
        position: 'top'
    },
    {
        target: '#cloud-sync-section',
        title: 'Cloud & Sheets Sync',
        content: 'Sync your data securely with Cloud storage or export/sync directly with Google Sheets for custom analysis.',
        position: 'bottom'
    },
    {
        target: '#chatbot-trigger',
        title: 'AI Finance Assistant',
        content: 'Have questions? Ask your AI Assistant! It analyzes your data to provide personalized financial insights.',
        position: 'left'
    },
    {
        target: 'center',
        title: "You're All Set!",
        content: "You've seen it all. Now it's time to take control of your financial future. Happy tracking!",
        position: 'center'
    }
];
