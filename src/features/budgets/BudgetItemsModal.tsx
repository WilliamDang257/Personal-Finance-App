import { useState } from 'react';
import { useStore } from '../../hooks/useStore';
import type { Budget, BudgetItem } from '../../types';
import { X, Plus, Pencil, Trash2 } from 'lucide-react';
import { BudgetSubItemForm } from './BudgetSubItemForm';
import { useCurrency } from '../../hooks/useCurrency';
import { cn } from '../../lib/utils';

interface BudgetItemsModalProps {
    budget: Budget;
    onClose: () => void;
}

export function BudgetItemsModal({ budget, onClose }: BudgetItemsModalProps) {
    const { updateBudget } = useStore();
    const [editingItem, setEditingItem] = useState<BudgetItem | undefined>(undefined);
    const [isAddingItem, setIsAddingItem] = useState(false);

    const { format: formatCurrency } = useCurrency();

    const handleRemoveItem = (itemId: string) => {
        if (!budget.subItems) return;
        const updatedSubItems = budget.subItems.filter(item => item.id !== itemId);
        updateBudget({ ...budget, subItems: updatedSubItems });
    };

    const allocatedAmount = budget.subItems?.reduce((s, i) => s + i.amount, 0) || 0;
    const isOverAllocated = allocatedAmount > budget.amount;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="w-full max-w-lg rounded-xl border bg-card shadow-lg flex flex-col max-h-[80vh]">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b">
                    <div>
                        <h3 className="text-xl font-semibold">{budget.category} Breakdown</h3>
                        <p className={cn("text-sm mt-1", isOverAllocated ? "text-destructive" : "text-muted-foreground")}>
                            Allocated: {formatCurrency(allocatedAmount)} / {formatCurrency(budget.amount)}
                        </p>
                    </div>
                    <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                    {(!budget.subItems || budget.subItems.length === 0) && (
                        <div className="text-center text-muted-foreground py-8">
                            No items added yet.
                        </div>
                    )}

                    <div className="space-y-2">
                        {budget.subItems?.map(item => (
                            <div key={item.id} className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors">
                                <span className="font-medium">{item.name}</span>
                                <div className="flex items-center gap-4">
                                    <span className="font-semibold">{formatCurrency(item.amount)}</span>
                                    <div className="flex items-center gap-1">
                                        <button
                                            onClick={() => setEditingItem(item)}
                                            className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-md transition-colors"
                                            title="Edit Item"
                                        >
                                            <Pencil className="h-4 w-4" />
                                        </button>
                                        <button
                                            onClick={() => handleRemoveItem(item.id)}
                                            className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-md transition-colors"
                                            title="Delete Item"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Footer */}
                <div className="p-6 border-t bg-muted/20">
                    <button
                        onClick={() => setIsAddingItem(true)}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-primary py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                    >
                        <Plus className="h-4 w-4" />
                        Add New Item
                    </button>
                </div>
            </div>

            {/* Sub Item Form Modal (Stacked) */}
            {(isAddingItem || editingItem) && (
                <BudgetSubItemForm
                    budget={budget}
                    
                    onClose={() => {
                        setIsAddingItem(false);
                        setEditingItem(undefined);
                    }}
                />
            )}
        </div>
    );
}
