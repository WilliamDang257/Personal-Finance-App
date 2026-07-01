import { memo } from 'react';
import { PlusCircle, TrendingUp, TrendingDown, Wallet } from 'lucide-react';

interface EmptyStateProps {
    type: 'transactions' | 'budgets' | 'assets' | 'reminders' | 'investments';
    onAction?: () => void;
}

const config = {
    transactions: {
        icon: TrendingUp,
        title: 'No transactions yet',
        description: 'Start tracking your income and expenses to see your financial picture here.',
        actionLabel: 'Add Transaction',
    },
    budgets: {
        icon: Wallet,
        title: 'No budgets set',
        description: 'Create budgets to track your spending limits and stay on top of your finances.',
        actionLabel: 'Create Budget',
    },
    assets: {
        icon: TrendingDown,
        title: 'No assets tracked',
        description: 'Add your cash, investments, and other assets to see your net worth.',
        actionLabel: 'Add Asset',
    },
    reminders: {
        icon: PlusCircle,
        title: 'No reminders set',
        description: 'Set up payment reminders so you never miss a due date.',
        actionLabel: 'Add Reminder',
    },
    investments: {
        icon: TrendingUp,
        title: 'No investments yet',
        description: 'Start tracking your investment portfolio to monitor performance and allocation.',
        actionLabel: 'Add Investment',
    },
} as const;

export const EmptyState = memo(function EmptyState({ type, onAction }: EmptyStateProps) {
    const { icon: Icon, title, description, actionLabel } = config[type];

    return (
        <div className="flex flex-col items-center justify-center py-16 px-6 text-center animate-in fade-in duration-500">
            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
                <Icon className="w-8 h-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-2">{title}</h3>
            <p className="text-muted-foreground text-sm max-w-xs mb-6">{description}</p>
            {onAction && (
                <button
                    onClick={onAction}
                    className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors font-medium"
                >
                    <PlusCircle className="w-4 h-4" />
                    {actionLabel}
                </button>
            )}
        </div>
    );
});
