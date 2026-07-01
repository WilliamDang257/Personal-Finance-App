import { useState } from 'react';
import { Plus, Trash2, Split, AlertCircle } from 'lucide-react';
import type { TransactionSplit } from '../../types';
import { useCurrency } from '../../hooks/useCurrency';

interface SplitTransactionManagerProps {
    totalAmount: number;
    splits: TransactionSplit[];
    onChange: (splits: TransactionSplit[]) => void;
    categories: string[];
}

export function SplitTransactionManager({
    totalAmount,
    splits,
    onChange,
    categories
}: SplitTransactionManagerProps) {
    const [mode, setMode] = useState<'value' | 'percentage'>('value');
    const { format: formatCurrency } = useCurrency();

    // Calculate remaining amount
    const totalSplitAmount = splits.reduce((sum, split) => sum + split.amount, 0);
    const remainingAmount = totalAmount - totalSplitAmount;

    const addSplit = () => {
        if (remainingAmount <= 0) return;

        const newSplit: TransactionSplit = {
            id: crypto.randomUUID(),
            amount: remainingAmount, // Default to remaining amount
            category: categories[0] || '',
            note: ''
        };
        onChange([...splits, newSplit]);
    };

    const updateSplit = (id: string, updates: Partial<TransactionSplit>) => {
        onChange(splits.map(s => s.id === id ? { ...s, ...updates } : s));
    };

    const removeSplit = (id: string) => {
        onChange(splits.filter(s => s.id !== id));
    };

    return (
        <div className="space-y-4 rounded-lg border p-4 bg-muted/30">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Split className="h-4 w-4 text-primary" />
                    <h4 className="text-sm font-medium">Split Transaction</h4>
                </div>
                <div className="flex items-center text-xs bg-muted rounded-md p-0.5 border">
                    <button
                        type="button"
                        onClick={() => setMode('value')}
                        className={`px-2 py-1 rounded-sm transition-all ${mode === 'value' ? 'bg-background shadow-sm text-foreground font-medium' : 'text-muted-foreground hover:text-foreground'}`}
                    >
                        Value
                    </button>
                    <button
                        type="button"
                        onClick={() => setMode('percentage')}
                        className={`px-2 py-1 rounded-sm transition-all ${mode === 'percentage' ? 'bg-background shadow-sm text-foreground font-medium' : 'text-muted-foreground hover:text-foreground'}`}
                    >
                        %
                    </button>
                </div>
            </div>

            <div className="space-y-3">
                {splits.map((split) => (
                    <div key={split.id} className="flex flex-col gap-2 p-3 bg-background rounded-md border shadow-sm animate-in fade-in slide-in-from-top-2 duration-200">
                        <div className="flex items-start gap-2">
                            <div className="flex-1 space-y-2">
                                <div className="flex gap-2">
                                    <select
                                        value={split.category}
                                        onChange={(e) => updateSplit(split.id, { category: e.target.value })}
                                        className="flex-[2] rounded-md border border-input bg-transparent px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                                    >
                                        <option value="" disabled>Select Category</option>
                                        {categories.map(cat => (
                                            <option key={cat} value={cat}>{cat}</option>
                                        ))}
                                    </select>

                                    <div className="flex-1 relative">
                                        <input
                                            type="number"
                                            value={mode === 'percentage'
                                                ? ((split.amount / totalAmount) * 100).toFixed(1)
                                                : split.amount
                                            }
                                            onChange={(e) => {
                                                const val = parseFloat(e.target.value) || 0;
                                                if (mode === 'percentage') {
                                                    updateSplit(split.id, { amount: (val / 100) * totalAmount });
                                                } else {
                                                    updateSplit(split.id, { amount: val });
                                                }
                                            }}
                                            className="w-full rounded-md border border-input bg-transparent px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                                            placeholder="Amount"
                                        />
                                        <span className="absolute right-2 top-1.5 text-xs text-muted-foreground pointer-events-none">
                                            {mode === 'percentage' ? '%' : ''}
                                        </span>
                                    </div>
                                </div>

                                <input
                                    type="text"
                                    value={split.note || ''}
                                    onChange={(e) => updateSplit(split.id, { note: e.target.value })}
                                    className="w-full rounded-md border border-input bg-transparent px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                                    placeholder="Optional note for this split"
                                />
                            </div>

                            <button
                                type="button"
                                onClick={() => removeSplit(split.id)}
                                className="text-muted-foreground hover:text-destructive p-1 rounded-md hover:bg-muted transition-colors mt-0.5"
                            >
                                <Trash2 className="h-4 w-4" />
                            </button>
                        </div>

                        {mode === 'percentage' && (
                            <div className="text-xs text-right text-muted-foreground">
                                = {formatCurrency(split.amount)}
                            </div>
                        )}
                    </div>
                ))}
            </div>

            <div className="flex items-center justify-between pt-2 border-t">
                <div className="text-sm">
                    <span className="text-muted-foreground">Remaining: </span>
                    <span className={`font-medium ${remainingAmount < 0 ? 'text-destructive' : remainingAmount > 0 ? 'text-orange-500' : 'text-green-500'}`}>
                        {formatCurrency(remainingAmount)}
                    </span>
                </div>

                <button
                    type="button"
                    onClick={addSplit}
                    disabled={remainingAmount <= 0}
                    className="flex items-center gap-1 text-sm font-medium text-primary hover:text-primary/80 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                    <Plus className="h-4 w-4" />
                    Add Split
                </button>
            </div>

            {remainingAmount !== 0 && (
                <div className="flex items-start gap-2 text-xs text-yellow-600 bg-yellow-50 dark:bg-yellow-900/10 dark:text-yellow-400 p-2 rounded-md">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <p>
                        The total split amount must equal the transaction amount.
                        Please {remainingAmount > 0 ? 'allocate the remaining' : 'reduce the split amounts by'} {formatCurrency(Math.abs(remainingAmount))}.
                    </p>
                </div>
            )}
        </div>
    );
}
