import { Wallet, Info } from 'lucide-react';
import { useStore } from '../../hooks/useStore';
import { selectDashboardData } from '../../store/selectors';
import { useShallow } from 'zustand/react/shallow';
import { useCurrency } from '../../hooks/useCurrency';

export const ProjectionCard = () => {
    const { assets, transactions, budgets, settings } = useStore(useShallow(selectDashboardData));
    const activeSpace = settings.activeSpace;

    // 1. Calculate Current Net Worth
    const { netWorth } = assets
        .filter(a => a.spaceId === activeSpace)
        .reduce((acc, curr) => {
            if (['payable', 'loan', 'credit'].includes(curr.type) || curr.bucket === 'payable') {
                acc.netWorth -= curr.value;
            } else {
                acc.netWorth += curr.value;
            }
            return acc;
        }, { netWorth: 0 });

    // 2. Calculate Prediction
    const now = new Date();
    const currentYear = now.getFullYear();
    const monthsPassed = now.getMonth() + 1; // Jan is 0, so passed is 1
    const remainingMonths = 12 - monthsPassed;

    // Income Projection
    const ytdIncome = transactions
        .filter(t =>
            t.type === 'income' &&
            t.spaceId === activeSpace &&
            new Date(t.date).getFullYear() === currentYear
        )
        .reduce((sum, t) => sum + t.amount, 0);

    const avgMonthlyIncome = monthsPassed > 0 ? ytdIncome / monthsPassed : 0;
    const expectedRemainingIncome = avgMonthlyIncome * remainingMonths;

    // Expense Projection (Based on Remaining Budget)
    const totalYearlyBudget = budgets
        .filter(b => b.spaceId === activeSpace && b.year === currentYear)
        .reduce((sum, b) => sum + (b.period === 'month' ? b.amount * 12 : b.amount), 0);

    const ytdExpense = transactions
        .filter(t =>
            t.type === 'expense' &&
            t.spaceId === activeSpace &&
            new Date(t.date).getFullYear() === currentYear
        )
        .reduce((sum, t) => sum + t.amount, 0);

    // If over budget, assume 0 remaining planned expense (user already spent it all)
    const expectedRemainingExpense = Math.max(0, totalYearlyBudget - ytdExpense);

    const projectedNetWorth = netWorth + expectedRemainingIncome - expectedRemainingExpense;

    const { format: formatCurrency } = useCurrency();

    const projectionGrowth = Math.round(((projectedNetWorth - netWorth) / Math.abs(netWorth || 1)) * 100);

    return (
        <div className="relative overflow-visible rounded-xl border bg-card p-6 text-card-foreground shadow-sm transition-all hover:shadow-md h-full">
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <div className="rounded-full bg-indigo-100 dark:bg-indigo-900/30 p-2 text-indigo-600 dark:text-indigo-400">
                        <Wallet className="h-5 w-5" />
                    </div>
                    <h3 className="font-semibold text-lg">End-of-Year Projection</h3>
                </div>

                <div className="group relative">
                    <Info className="h-4 w-4 text-muted-foreground cursor-help opacity-70 hover:opacity-100 transition-opacity" />
                    <div className="absolute bottom-full right-0 mb-2 w-72 p-3 rounded-lg bg-gray-900/95 text-white text-xs shadow-xl backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-all duration-200 pointer-events-none z-[9999] border border-white/10">
                        <p className="font-semibold mb-1">Projection Formula:</p>
                        <p className="opacity-90 leading-relaxed">
                            Current Net Worth <br />
                            + (Avg Monthly Income × Remaining Months) <br />
                            - Remaining Annual Budget
                        </p>
                        <div className="absolute -bottom-1 right-4 border-4 border-transparent border-t-gray-900/95"></div>
                    </div>
                </div>
            </div>

            <div className="space-y-4">
                <div className="rounded-lg bg-muted/30 p-4 border border-dashed">
                    <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium text-muted-foreground">Projected Net Worth</span>
                        <span className="text-2xl font-bold text-primary">{formatCurrency(projectedNetWorth)}</span>
                    </div>
                    <p className={`text-xs text-right mb-4 font-medium ${projectionGrowth >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                        {projectionGrowth >= 0 ? '+' : ''}{projectionGrowth}% vs Current
                    </p>

                    <div className="space-y-3 pt-2 border-t border-dashed">
                        <div className="flex justify-between items-center text-sm">
                            <span className="flex items-center gap-2 text-muted-foreground">
                                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                                Expected Income ({remainingMonths} mos)
                            </span>
                            <span className="font-medium text-emerald-600">+{formatCurrency(expectedRemainingIncome)}</span>
                        </div>
                        <div className="flex justify-between items-center text-sm">
                            <span className="flex items-center gap-2 text-muted-foreground">
                                <span className="w-2 h-2 rounded-full bg-red-500"></span>
                                Remaining Budget
                            </span>
                            <span className="font-medium text-red-500">-{formatCurrency(expectedRemainingExpense)}</span>
                        </div>
                    </div>
                </div>

                <div className="text-xs text-muted-foreground bg-secondary/50 p-3 rounded-md">
                    <p>Based on your average monthly income of <strong>{formatCurrency(avgMonthlyIncome)}</strong> and remaining yearly budget allowance.</p>
                </div>
            </div>
        </div>
    );
}
