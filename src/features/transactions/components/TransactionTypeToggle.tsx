import type { TransactionType } from '../../../types';

interface TransactionTypeToggleProps {
    type: TransactionType;
    onChange: (type: TransactionType) => void;
}

export function TransactionTypeToggle({ type, onChange }: TransactionTypeToggleProps) {
    return (
        <div className="flex gap-4">
            <button
                type="button"
                onClick={() => onChange('expense')}
                className={`flex-1 rounded-md py-2 text-sm font-medium transition-colors border ${type === 'expense'
                    ? 'bg-red-500/10 border-red-500 text-red-500'
                    : 'bg-background border-input hover:bg-accent'
                    }`}
            >
                Expense
            </button>
            <button
                type="button"
                onClick={() => onChange('income')}
                className={`flex-1 rounded-md py-2 text-sm font-medium transition-colors border ${type === 'income'
                    ? 'bg-green-500/10 border-green-500 text-green-500'
                    : 'bg-background border-input hover:bg-accent'
                    }`}
            >
                Income
            </button>
        </div>
    );
}
