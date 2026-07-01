import { ArrowDownLeft, ArrowUpRight, PiggyBank, Info } from 'lucide-react';
import { useStore } from '../../hooks/useStore';
import { selectTransactionData } from '../../store/selectors';
import { useShallow } from 'zustand/react/shallow';
import { useMemo } from 'react';
import { useCurrency } from '../../hooks/useCurrency';
import { useCountUp } from '../../hooks/useCountUp';

interface PeriodCashFlowCardProps {
    selectedDate: Date;
    viewMode?: 'month' | 'year';
}

export const PeriodCashFlowCard = ({ selectedDate, viewMode = 'month' }: PeriodCashFlowCardProps) => {
    const { transactions, settings } = useStore(useShallow(selectTransactionData));

    const { income, expense, balance, savingsRate } = useMemo(() => {
        const targetYear = selectedDate.getFullYear();
        const targetMonth = selectedDate.getMonth();
        const activeSpace = settings.activeSpace;

        let inc = 0;
        let exp = 0;

        transactions.forEach(t => {
            if (t.spaceId !== activeSpace) return;
            const d = new Date(t.date);
            const matchesYear = d.getFullYear() === targetYear;
            const matchesMonth = viewMode === 'month' ? d.getMonth() === targetMonth : true;

            if (matchesYear && matchesMonth) {
                if (t.type === 'income') inc += t.amount;
                else if (t.type === 'expense') exp += t.amount;
            }
        });

        const bal = inc - exp;
        const rate = inc > 0 ? (bal / inc) * 100 : 0;

        return { income: inc, expense: exp, balance: bal, savingsRate: rate };
    }, [transactions, settings.activeSpace, selectedDate, viewMode]);

    const { format: formatCurrency } = useCurrency();

    const animBalance = useCountUp(balance);
    const animIncome = useCountUp(income);
    const animExpense = useCountUp(expense);

    const savingsColor =
        savingsRate >= 20 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
        : savingsRate > 0 ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
        : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400';

    return (
        <div className="relative overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm transition-all hover:shadow-md h-full flex flex-col">
            {/* Blue accent strip */}
            <div className="h-1 w-full bg-gradient-to-r from-blue-400 via-indigo-500 to-blue-400" />

            <div className="p-6 flex flex-col justify-between flex-1">
                <div className="flex items-center justify-between mb-4">
                    <div className="rounded-full bg-blue-100 dark:bg-blue-900/30 p-3 text-blue-600 dark:text-blue-400">
                        <PiggyBank className="h-5 w-5" />
                    </div>
                    <div className="text-right">
                        <div className="flex items-center justify-end gap-1">
                            <p className="text-xs text-muted-foreground">
                                {viewMode === 'year' ? 'Yearly' : 'Monthly'} Cash Flow
                            </p>
                            <div className="group relative">
                                <Info className="h-3 w-3 text-muted-foreground cursor-help opacity-70 hover:opacity-100 transition-opacity" />
                                <div className="absolute bottom-full right-0 mb-2 w-56 p-3 rounded-lg bg-gray-900/95 text-white text-xs shadow-xl backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-all duration-200 pointer-events-none z-[9999] border border-white/10">
                                    <p className="font-semibold mb-1">Savings Rate:</p>
                                    <p className="opacity-90 leading-relaxed">(Income − Expenses) / Income</p>
                                    <div className="absolute -bottom-1 right-4 border-4 border-transparent border-t-gray-900/95" />
                                </div>
                            </div>
                        </div>
                        <h3 className={`text-2xl font-bold tracking-tight ${balance >= 0 ? 'text-primary' : 'text-red-500'}`}>
                            {formatCurrency(animBalance)}
                        </h3>
                        <span className={`text-xs font-medium px-1.5 py-0.5 rounded-full ${savingsColor}`}>
                            {savingsRate.toFixed(1)}% Savings Rate
                        </span>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-4 border-t mt-auto">
                    <div>
                        <p className="text-xs font-medium text-muted-foreground flex items-center gap-1 mb-0.5">
                            <ArrowDownLeft className="h-3 w-3 text-emerald-500" /> Income
                        </p>
                        <p className="text-lg font-semibold text-emerald-600">
                            {formatCurrency(animIncome)}
                        </p>
                    </div>
                    <div>
                        <p className="text-xs font-medium text-muted-foreground flex items-center gap-1 mb-0.5">
                            <ArrowUpRight className="h-3 w-3 text-red-500" /> Expense
                        </p>
                        <p className="text-lg font-semibold text-red-500">
                            {formatCurrency(animExpense)}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};
