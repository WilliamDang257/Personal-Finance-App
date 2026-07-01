import { useState } from 'react';
import type { Gathering, GatheringTransaction } from '../../../types';
import { useStore } from '../../../hooks/useStore';
import { Receipt, Plus, Edit2, Trash2, Calendar } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { format } from 'date-fns';

import { AddTransactionModal } from './AddTransactionModal';
import { Badge } from '../../../components/ui/Badge';

interface GatheringTransactionsProps {
    gathering: Gathering;
}

export function GatheringTransactions({ gathering }: GatheringTransactionsProps) {
    const { removeGatheringTransaction } = useStore();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingTx, setEditingTx] = useState<GatheringTransaction | undefined>(undefined);

    const isSettled = gathering.status === 'settled';

    const handleEdit = (tx: GatheringTransaction) => {
        setEditingTx(tx);
        setIsModalOpen(true);
    };

    const handleAdd = () => {
        setEditingTx(undefined);
        setIsModalOpen(true);
    };

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold flex items-center gap-2">
                    <Receipt className="h-5 w-5 text-pink-500" />
                    Transactions ({gathering.transactions.length})
                </h3>
                {!isSettled && (
                    <Button size="sm" onClick={handleAdd} disabled={gathering.members.length < 1} className="bg-pink-600 hover:bg-pink-700">
                        <Plus className="mr-2 h-4 w-4" />
                        Add Expense
                    </Button>
                )}
            </div>

            {gathering.transactions.length === 0 ? (
                <div className="text-center p-8 bg-muted/20 rounded-xl border border-dashed text-muted-foreground italic">
                    No transactions yet. Add one to start tracking.
                </div>
            ) : (
                <div className="space-y-2">
                    {gathering.transactions.map((tx) => (
                        <div key={tx.id} className="flex items-center justify-between p-3 rounded-lg bg-card border group transition-all hover:shadow-sm">
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                    <span className="font-semibold truncate">{tx.title}</span>
                                    <Badge variant="outline" className="text-[10px] py-0">
                                        {tx.splitMode.replace('_', ' ')}
                                    </Badge>
                                </div>
                                <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                                    <span>Paid by <span className="font-medium text-foreground">{tx.paidBy}</span></span>
                                    <div className="h-1 w-1 rounded-full bg-muted-foreground/30" />
                                    <span>Shared with {tx.sharedBy.length} people</span>
                                </div>
                                {tx.note && (
                                    <div className="text-[10px] text-muted-foreground mt-1 italic line-clamp-1 border-l-2 border-pink-100 pl-2">
                                        {tx.note}
                                    </div>
                                )}
                            </div>

                            <div className="flex items-center gap-4 ml-4">
                                <div className="text-right">
                                    <div className="font-bold text-pink-600">
                                        {tx.amount.toLocaleString()} {tx.currency || gathering.currency}
                                    </div>
                                    <div className="text-[10px] text-muted-foreground flex items-center justify-end gap-1">
                                        <Calendar className="h-2 w-2" />
                                        {format(new Date(tx.date), 'MMM d')}
                                    </div>
                                </div>

                                {!isSettled && (
                                    <div className="flex items-center gap-1">
                                        <Button 
                                            variant="ghost" 
                                            size="icon" 
                                            className="h-8 w-8 text-muted-foreground/60 hover:text-pink-600 hover:bg-pink-50 dark:hover:bg-pink-900/20"
                                            onClick={() => handleEdit(tx)}
                                            title="Edit Transaction"
                                        >
                                            <Edit2 className="h-4 w-4" />
                                        </Button>
                                        <Button 
                                            variant="ghost" 
                                            size="icon" 
                                            className="h-8 w-8 text-muted-foreground/60 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                                            onClick={() => {
                                                if (confirm('Delete this transaction?')) {
                                                    removeGatheringTransaction(gathering.id, tx.id);
                                                }
                                            }}
                                            title="Delete Transaction"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            <AddTransactionModal 
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                gathering={gathering}
                editingTransaction={editingTx}
            />
        </div>
    );
}
