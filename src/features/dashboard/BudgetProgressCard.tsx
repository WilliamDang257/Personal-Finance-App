import { useMemo } from 'react';
import { useStore } from '../../hooks/useStore';
import { Target, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { useCurrency } from '../../hooks/useCurrency';

interface Props {
    selectedDate: Date;
    viewMode: 'month' | 'year';
}

export function BudgetProgressCard({ selectedDate, viewMode }: Props) {
    const { transactions, budgets, settings } = useStore();
    const { format } = useCurrency();

    const { budgetItems, timeProgress } = useMemo(() => {
        const targetMonth = selectedDate.getMonth();
        const targetYear = selectedDate.getFullYear();
        const now = new Date();
        let progress = 0;

        if (viewMode === 'year') {
            const startOfYear = new Date(targetYear, 0, 1);
            const dayOfYear = Math.floor((now.getTime() - startOfYear.getTime()) / (1000 * 60 * 60 * 24));
            const isLeap = (targetYear % 4 === 0 && targetYear % 100 !== 0) || targetYear % 400 === 0;
            const totalDays = isLeap ? 366 : 365;
            if (now.getFullYear() > targetYear) progress = 100;
            else if (now.getFullYear() < targetYear) progress = 0;
            else progress = (dayOfYear / totalDays) * 100;
        } else {
            const daysInMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
            if (now.getFullYear() > targetYear || (now.getFullYear() === targetYear && now.getMonth() > targetMonth)) {
                progress = 100;
            } else if (now.getFullYear() < targetYear || (now.getFullYear() === targetYear && now.getMonth() < targetMonth)) {
                progress = 0;
            } else {
                progress = (now.getDate() / daysInMonth) * 100;
            }
        }

        const activeSpace = settings.activeSpace;
        const activeBudgets = budgets.filter(b =>
            b.spaceId === activeSpace &&
            (!b.year || b.year === targetYear)
        );

        const items = activeBudgets.map(budget => {
            let limit = 0;
            if (viewMode === 'year') {
                limit = budget.period === 'month' ? budget.amount * 12 : budget.amount;
            } else {
                limit = budget.period === 'month' ? budget.amount : budget.amount / 12;
            }

            const spent = transactions
                .filter(t => {
                    const d = new Date(t.date);
                    const matchesSpace = t.type === 'expense' && t.spaceId === activeSpace && t.category === budget.category;
                    const matchesYear = d.getFullYear() === targetYear;
                    const matchesMonth = viewMode === 'month' ? d.getMonth() === targetMonth : true;
                    return matchesSpace && matchesYear && matchesMonth;
                })
                .reduce((acc, curr) => acc + curr.amount, 0);

            const spendingProgress = limit > 0 ? (spent / limit) * 100 : 0;
            const isOverbudget = spendingProgress > progress;
            const remaining = limit - spent;

            return { category: budget.category, limit, spent, progress: spendingProgress, isOverbudget, remaining };
        }).sort((a, b) => b.progress - a.progress);

        return { budgetItems: items, timeProgress: progress };
    }, [transactions, budgets, settings.activeSpace, selectedDate, viewMode]);

    const onTrackCount = budgetItems.filter(b => !b.isOverbudget).length;
    const totalCount = budgetItems.length;

    return (
        <div className="overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm">
            {/* Amber accent strip */}
            <div className="h-1 w-full bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500" />

            <div className="p-6">
                <div className="flex items-center justify-between mb-5">
                    <div>
                        <h3 className="font-semibold leading-none tracking-tight flex items-center gap-2">
                            <div className="rounded-md bg-amber-100 dark:bg-amber-900/30 p-1.5 text-amber-600 dark:text-amber-400">
                                <Target className="h-4 w-4" />
                            </div>
                            Budget Pacing
                            <div className="group relative">
                                <Info className="h-3.5 w-3.5 text-muted-foreground cursor-help opacity-70 hover:opacity-100 transition-opacity" />
                                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 p-3 rounded-lg bg-gray-900/95 text-white text-xs shadow-xl backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-all duration-200 pointer-events-none z-[9999] border border-white/10">
                                    <p className="font-semibold mb-1">Budget Pacing Explained:</p>
                                    <p className="opacity-90 leading-relaxed">
                                        Compares your spending progress to time progress. If you've spent more than the time elapsed, you're pacing too fast.
                                    </p>
                                    <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900/95" />
                                </div>
                            </div>
                        </h3>
                        <p className="text-sm text-muted-foreground mt-1">
                            {viewMode === 'year' ? 'Year Progress' : 'Month Progress'}:{' '}
                            <span className="font-medium text-foreground">{timeProgress.toFixed(1)}%</span>
                        </p>
                    </div>

                    {/* Summary badge */}
                    {totalCount > 0 && (
                        <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold ${
                            onTrackCount === totalCount
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                                : onTrackCount === 0
                                ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                                : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                        }`}>
                            {onTrackCount === totalCount
                                ? <CheckCircle2 className="h-3.5 w-3.5" />
                                : <AlertTriangle className="h-3.5 w-3.5" />
                            }
                            {onTrackCount}/{totalCount} on track
                        </div>
                    )}
                </div>

                <div className="space-y-5">
                    {budgetItems.length === 0 && (
                        <div className="text-center text-muted-foreground py-8 text-sm">
                            No budgets set for this period.
                        </div>
                    )}

                    {budgetItems.map(item => (
                        <div
                            key={item.category}
                            className={`space-y-2 rounded-lg p-3 -mx-3 transition-colors ${
                                item.isOverbudget ? 'bg-red-50/60 dark:bg-red-950/20' : ''
                            }`}
                        >
                            <div className="flex justify-between text-sm">
                                <div className="flex items-center gap-2">
                                    {item.isOverbudget && (
                                        <span className="relative flex h-2 w-2">
                                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                                            <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
                                        </span>
                                    )}
                                    <span className="font-medium">{item.category}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className={item.isOverbudget ? 'text-red-500 font-bold' : 'text-emerald-500 font-medium'}>
                                        {format(item.spent)}
                                    </span>
                                    <span className="text-muted-foreground">/ {format(item.limit)}</span>
                                </div>
                            </div>

                            <div className="relative h-2 w-full overflow-hidden rounded-full bg-secondary">
                                {/* Time-progress marker */}
                                <div
                                    className="absolute top-0 bottom-0 w-0.5 bg-foreground z-10 opacity-40"
                                    style={{ left: `${timeProgress}%` }}
                                    title={`${viewMode === 'year' ? 'Year' : 'Month'} Progress: ${timeProgress.toFixed(1)}%`}
                                />
                                {/* Spend bar */}
                                <div
                                    className={`h-full transition-all duration-500 ${item.isOverbudget ? 'bg-red-500' : 'bg-emerald-500'}`}
                                    style={{ width: `${Math.min(item.progress, 100)}%` }}
                                />
                            </div>

                            <div className="flex justify-between text-xs text-muted-foreground">
                                <span>{item.progress.toFixed(1)}% used</span>
                                {item.isOverbudget ? (
                                    <span className="flex items-center gap-1 text-red-500 font-medium">
                                        <AlertTriangle className="h-3 w-3" />
                                        Pacing too fast
                                    </span>
                                ) : (
                                    <span className="flex items-center gap-1 text-emerald-500">
                                        <CheckCircle2 className="h-3 w-3" />
                                        {item.remaining > 0 ? `${format(item.remaining)} left` : 'On track'}
                                    </span>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
