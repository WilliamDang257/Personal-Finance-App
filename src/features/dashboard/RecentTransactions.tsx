import { useStore } from '../../hooks/useStore';
import { cn } from '../../lib/utils';
import { ArrowUpRight, ArrowDownLeft, Clock } from 'lucide-react';
import { useCurrency } from '../../hooks/useCurrency';
import { useNavigate } from 'react-router-dom';

interface Props {
    selectedDate?: Date;
    viewMode?: 'month' | 'year';
}

export function RecentTransactions({ selectedDate, viewMode = 'month' }: Props) {
    const { transactions, settings } = useStore();
    const { format, formatDate } = useCurrency();
    const navigate = useNavigate();

    const activeSpace = settings.activeSpace;
    const recentTransactions = [...transactions]
        .filter(t => {
            if (t.spaceId !== activeSpace) return false;
            if (selectedDate) {
                const d = new Date(t.date);
                const matchesYear = d.getFullYear() === selectedDate.getFullYear();
                const matchesMonth = viewMode === 'month' ? d.getMonth() === selectedDate.getMonth() : true;
                return matchesYear && matchesMonth;
            }
            return true;
        })
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 5);

    return (
        <div className="overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm h-full flex flex-col">
            {/* Purple accent strip */}
            <div className="h-1 w-full bg-gradient-to-r from-violet-400 via-purple-500 to-violet-400" />

            <div className="flex items-center justify-between px-5 pt-5 pb-3">
                <div className="flex items-center gap-2">
                    <div className="rounded-full bg-violet-100 dark:bg-violet-900/30 p-2 text-violet-600 dark:text-violet-400">
                        <Clock className="h-4 w-4" />
                    </div>
                    <h3 className="font-semibold leading-none tracking-tight text-sm">Recent Transactions</h3>
                </div>
                <button
                    onClick={() => navigate('/transactions')}
                    className="text-xs text-muted-foreground hover:text-primary transition-colors font-medium"
                >
                    View all →
                </button>
            </div>

            <div className="px-5 pb-5 flex-1 flex flex-col justify-center">
                {recentTransactions.length === 0 ? (
                    <p className="text-center text-sm text-muted-foreground py-6">No transactions yet.</p>
                ) : (
                    <div className="space-y-3">
                        {recentTransactions.map((item) => (
                            <div key={item.id} className="flex items-center justify-between gap-3 group">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className={cn(
                                        'rounded-full p-1.5 shrink-0 transition-transform group-hover:scale-110',
                                        item.type === 'income'
                                            ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600'
                                            : 'bg-red-100 dark:bg-red-900/30 text-red-500'
                                    )}>
                                        {item.type === 'income'
                                            ? <ArrowDownLeft className="h-3.5 w-3.5" />
                                            : <ArrowUpRight className="h-3.5 w-3.5" />
                                        }
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-sm font-medium leading-tight truncate">
                                            {item.description || item.category}
                                        </p>
                                        <p className="text-[11px] text-muted-foreground truncate">
                                            {item.category} · {formatDate(item.date)}
                                        </p>
                                    </div>
                                </div>
                                <span className={cn(
                                    'text-sm font-semibold shrink-0',
                                    item.type === 'income' ? 'text-emerald-600' : 'text-red-500'
                                )}>
                                    {item.type === 'income' ? '+' : '−'}{format(item.amount)}
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
