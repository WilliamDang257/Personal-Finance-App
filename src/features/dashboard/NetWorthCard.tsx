import { TrendingUp, Info } from 'lucide-react';
import { useStore } from '../../hooks/useStore';
import { useMemo } from 'react';
import { useCurrency } from '../../hooks/useCurrency';
import { useCountUp } from '../../hooks/useCountUp';

interface Props {
    selectedDate?: Date;
}

export function NetWorthCard({ selectedDate }: Props) {
    const { assets, transactions, settings } = useStore();
    const { format } = useCurrency();
    const activeSpace = settings.activeSpace;

    const selectedYear = selectedDate?.getFullYear() ?? new Date().getFullYear();

    const { totalAssets, liabilities, netWorth } = useMemo(() =>
        assets
            .filter(a => a.spaceId === activeSpace && !a.excludeFromTotal)
            .reduce((acc, curr) => {
                if (['payable', 'loan', 'credit'].includes(curr.type) || curr.bucket === 'payable') {
                    acc.liabilities += curr.value;
                    acc.netWorth -= curr.value;
                } else {
                    acc.totalAssets += curr.value;
                    acc.netWorth += curr.value;
                }
                return acc;
            }, { totalAssets: 0, liabilities: 0, netWorth: 0 }),
        [assets, activeSpace]
    );

    const debtRatio = totalAssets > 0 ? (liabilities / totalAssets) * 100 : 0;

    const { ytdIncome, ytdExpense } = useMemo(() => {
        const ytdIncome = transactions
            .filter(t => t.type === 'income' && t.spaceId === activeSpace && new Date(t.date).getFullYear() === selectedYear)
            .reduce((s, t) => s + t.amount, 0);

        const ytdExpense = transactions
            .filter(t => t.type === 'expense' && t.spaceId === activeSpace && new Date(t.date).getFullYear() === selectedYear)
            .reduce((s, t) => s + t.amount, 0);

        return {
            ytdIncome,
            ytdExpense,
        };
    }, [transactions, activeSpace, selectedYear]);

    // Animated values
    const animNetWorth = useCountUp(netWorth);
    const animAssets = useCountUp(totalAssets);
    const animLiabilities = useCountUp(liabilities);

    return (
        <div className="relative overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm transition-all hover:shadow-md">
            {/* Emerald accent strip */}
            <div className="h-1 w-full bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400" />

            <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                    <div className="rounded-full bg-emerald-100 dark:bg-emerald-900/30 p-3 text-emerald-600 dark:text-emerald-400">
                        <TrendingUp className="h-5 w-5" />
                    </div>
                    <div className="text-right">
                        <div className="flex items-center justify-end gap-1">
                            <p className="text-xs text-muted-foreground">Current Net Worth</p>
                            <div className="group relative">
                                <Info className="h-3 w-3 text-muted-foreground cursor-help opacity-70 hover:opacity-100 transition-opacity" />
                                <div className="absolute bottom-full right-0 mb-2 w-56 p-3 rounded-lg bg-gray-900/95 text-white text-xs shadow-xl backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-all duration-200 pointer-events-none z-[9999] border border-white/10">
                                    <p className="font-semibold mb-1">Net Worth Formula:</p>
                                    <p className="opacity-90 leading-relaxed">Total Assets − Total Liabilities</p>
                                    <div className="absolute -bottom-1 right-4 border-4 border-transparent border-t-gray-900/95" />
                                </div>
                            </div>
                        </div>
                        <h3 className="text-2xl font-bold tracking-tight text-primary">
                            {format(animNetWorth)}
                        </h3>
                    </div>
                </div>

                <div className="space-y-5">
                    {/* Assets / Liabilities */}
                    <div className="grid grid-cols-2 gap-4 border-b pb-4">
                        <div>
                            <div className="flex items-center gap-1">
                                <p className="text-xs font-medium text-muted-foreground">Assets</p>
                                <div className="group relative">
                                    <Info className="h-3 w-3 text-muted-foreground cursor-help opacity-70 hover:opacity-100 transition-opacity" />
                                    <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 w-56 p-3 rounded-lg bg-gray-900/95 text-white text-xs shadow-xl backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-all duration-200 pointer-events-none z-[9999] border border-white/10">
                                        <p className="font-semibold mb-1">Assets Calculation:</p>
                                        <p className="opacity-90 leading-relaxed">Sum of all non-liability assets (cash, investments, receivables, etc.)</p>
                                        <div className="absolute -left-1 top-1/2 -translate-y-1/2 border-4 border-transparent border-r-gray-900/95" />
                                    </div>
                                </div>
                            </div>
                            <p className="text-lg font-semibold text-emerald-600">{format(animAssets)}</p>
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <p className="text-xs font-medium text-muted-foreground">Liabilities</p>
                                {debtRatio > 0 && (
                                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${debtRatio > 50 ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'}`}>
                                        {debtRatio.toFixed(1)}% Ratio
                                    </span>
                                )}
                            </div>
                            <p className="text-lg font-semibold text-red-500">{format(animLiabilities)}</p>
                        </div>
                    </div>

                    {/* YTD Income / Expense summary */}
                    <div className="grid grid-cols-2 gap-4 border-b pb-4">
                        <div>
                            <p className="text-xs font-medium text-muted-foreground mb-0.5">
                                Income
                            </p>
                            <p className="text-sm font-semibold text-emerald-600">{format(ytdIncome)}</p>
                        </div>
                        <div>
                            <p className="text-xs font-medium text-muted-foreground mb-0.5">
                                Expense
                            </p>
                            <p className="text-sm font-semibold text-red-500">{format(ytdExpense)}</p>
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
}
