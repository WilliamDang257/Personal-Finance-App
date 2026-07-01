import { useState, useMemo } from 'react';
import { useStore } from '../../hooks/useStore';
import { useCurrency } from '../../hooks/useCurrency';
import { Calculator, TrendingUp, TrendingDown, Minus, Info, Wallet, ArrowRight, CheckCircle2, PlusCircle } from 'lucide-react';
import { cn } from '../../lib/utils';

type Scenario = 'pessimistic' | 'mostLikely' | 'optimistic';

interface ScenarioInput {
    label: string;
    key: Scenario;
    color: string;
    bgColor: string;
    borderColor: string;
    icon: typeof TrendingDown;
}

const SCENARIOS: ScenarioInput[] = [
    {
        label: 'Pessimistic',
        key: 'pessimistic',
        color: 'text-red-600 dark:text-red-400',
        bgColor: 'bg-red-50 dark:bg-red-950/30',
        borderColor: 'border-red-200 dark:border-red-800/50',
        icon: TrendingDown,
    },
    {
        label: 'Most Likely',
        key: 'mostLikely',
        color: 'text-amber-600 dark:text-amber-400',
        bgColor: 'bg-amber-50 dark:bg-amber-950/30',
        borderColor: 'border-amber-200 dark:border-amber-800/50',
        icon: Minus,
    },
    {
        label: 'Optimistic',
        key: 'optimistic',
        color: 'text-emerald-600 dark:text-emerald-400',
        bgColor: 'bg-emerald-50 dark:bg-emerald-950/30',
        borderColor: 'border-emerald-200 dark:border-emerald-800/50',
        icon: TrendingUp,
    },
];

export function SimulatorPage() {
    const { assets, budgets, transactions, settings } = useStore();
    const activeSpace = settings.activeSpace;

    const [incomeInputs, setIncomeInputs] = useState<Record<Scenario, string>>({
        pessimistic: '',
        mostLikely: '',
        optimistic: '',
    });

    const [selectedScenario, setSelectedScenario] = useState<Scenario>('mostLikely');
    const [receivedThisMonth, setReceivedThisMonth] = useState(false);
    const [otherIncomeInput, setOtherIncomeInput] = useState('');

    const { format: formatCurrency } = useCurrency();

    const parseNumericInput = (val: string) => {
        if (!val) return 0;
        const num = parseFloat(val.replace(/,/g, ''));
        return isNaN(num) ? 0 : num;
    };

    const formatInputValue = (val: string) => {
        if (!val) return '';
        const cleanVal = val.replace(/[^0-9]/g, '');
        if (!cleanVal) return '';
        return new Intl.NumberFormat('en-US').format(parseInt(cleanVal, 10));
    };

    const handleIncomeChange = (key: Scenario, value: string) => {
        setIncomeInputs(prev => ({
            ...prev,
            [key]: formatInputValue(value)
        }));
    };

    // Total cash assets NOW
    const totalCashNow = useMemo(() => {
        return assets
            .filter(a => a.spaceId === activeSpace && (a.bucket === 'cash' || a.type === 'cash' || a.type === 'saving'))
            .reduce((sum, a) => sum + a.value, 0);
    }, [assets, activeSpace]);

    // Remaining months in the current year
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth(); // 0-indexed (Jan=0, Dec=11)
    // Remaining months including current month (e.g., April = month 3 → 12 - 3 = 9 months Apr–Dec)
    const baseRemainingMonths = Math.max(0, 12 - currentMonth);
    // If user already received income this month, it's already in totalCashNow,
    // so exclude current month from future income count
    const remainingMonths = receivedThisMonth ? Math.max(0, baseRemainingMonths - 1) : baseRemainingMonths;

    // Other one-time income
    const otherIncome = parseNumericInput(otherIncomeInput);

    // Expected yearly expenses from budget
    const expectedExpensesFromBudget = useMemo(() => {
        const yearBudgets = budgets.filter(b => b.spaceId === activeSpace && b.year === currentYear);
        
        // Sum all budget amounts (yearly budgets are full-year, monthly budgets × 12)
        const totalBudget = yearBudgets.reduce((sum, b) => {
            return sum + (b.period === 'month' ? b.amount * 12 : b.amount);
        }, 0);

        // Subtract what's already been spent this year
        const ytdExpense = transactions
            .filter(t =>
                t.type === 'expense' &&
                t.spaceId === activeSpace &&
                new Date(t.date).getFullYear() === currentYear
            )
            .reduce((sum, t) => sum + t.amount, 0);

        return Math.max(0, totalBudget - ytdExpense);
    }, [budgets, transactions, activeSpace, currentYear]);

    // Calculate results for each scenario
    const results = useMemo(() => {
        const scenarioResults: Record<Scenario, {
            monthlyIncome: number;
            totalIncome: number;
            otherIncome: number;
            totalCash: number;
            expectedExpense: number;
            finalCash: number;
        }> = {
            pessimistic: { monthlyIncome: 0, totalIncome: 0, otherIncome: 0, totalCash: 0, expectedExpense: 0, finalCash: 0 },
            mostLikely: { monthlyIncome: 0, totalIncome: 0, otherIncome: 0, totalCash: 0, expectedExpense: 0, finalCash: 0 },
            optimistic: { monthlyIncome: 0, totalIncome: 0, otherIncome: 0, totalCash: 0, expectedExpense: 0, finalCash: 0 },
        };

        for (const scenario of SCENARIOS) {
            const monthlyIncome = parseNumericInput(incomeInputs[scenario.key]);
            const totalIncome = monthlyIncome * remainingMonths;
            const finalCash = totalCashNow + totalIncome + otherIncome - expectedExpensesFromBudget;

            scenarioResults[scenario.key] = {
                monthlyIncome,
                totalIncome,
                otherIncome,
                totalCash: totalCashNow,
                expectedExpense: expectedExpensesFromBudget,
                finalCash,
            };
        }

        return scenarioResults;
    }, [incomeInputs, totalCashNow, remainingMonths, otherIncome, expectedExpensesFromBudget]);

    const selectedResult = results[selectedScenario];
    const hasInput = parseNumericInput(incomeInputs[selectedScenario]) > 0;

    return (
        <div id="simulator-page" className="p-4 md:p-6 space-y-8 animate-in fade-in duration-500">
            {/* Header */}
            <div>
                <h2 className="text-3xl font-bold tracking-tight flex items-center gap-3">
                    <div className="rounded-full bg-indigo-100 dark:bg-indigo-900/30 p-2">
                        <Calculator className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
                    </div>
                    End-of-Year Savings Simulator
                </h2>
                <p className="text-muted-foreground mt-2">
                    Simulate how much cash you'll have by the end of {currentYear} under different income scenarios.
                </p>
            </div>

            {/* Context info */}
            <div className="flex flex-wrap gap-4">
                <div className="flex items-center gap-2 text-sm bg-card border rounded-lg px-4 py-2.5 shadow-sm">
                    <Wallet className="h-4 w-4 text-emerald-500" />
                    <span className="text-muted-foreground">Current Cash:</span>
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">{formatCurrency(totalCashNow)}</span>
                </div>
                <div className="flex items-center gap-2 text-sm bg-card border rounded-lg px-4 py-2.5 shadow-sm">
                    <Calculator className="h-4 w-4 text-amber-500" />
                    <span className="text-muted-foreground">Remaining Months:</span>
                    <span className="font-semibold">{remainingMonths}</span>
                    {receivedThisMonth && (
                        <span className="text-xs text-muted-foreground">(excl. current month)</span>
                    )}
                </div>
                <div className="flex items-center gap-2 text-sm bg-card border rounded-lg px-4 py-2.5 shadow-sm">
                    <TrendingDown className="h-4 w-4 text-red-500" />
                    <span className="text-muted-foreground">Expected Remaining Expense (Budget):</span>
                    <span className="font-semibold text-red-500">{formatCurrency(expectedExpensesFromBudget)}</span>
                </div>
            </div>

            {/* Adjustments */}
            <div className="rounded-xl border bg-card p-6 shadow-sm space-y-5">
                <h3 className="font-semibold text-lg">Adjustments</h3>

                {/* Received this month checkbox */}
                <label className="flex items-center gap-3 cursor-pointer group">
                    <div className="relative">
                        <input
                            type="checkbox"
                            checked={receivedThisMonth}
                            onChange={e => setReceivedThisMonth(e.target.checked)}
                            className="sr-only peer"
                        />
                        <div className={cn(
                            'w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all',
                            receivedThisMonth
                                ? 'bg-primary border-primary'
                                : 'border-muted-foreground/30 group-hover:border-muted-foreground/50'
                        )}>
                            {receivedThisMonth && <CheckCircle2 className="h-3.5 w-3.5 text-primary-foreground" />}
                        </div>
                    </div>
                    <div>
                        <span className="text-sm font-medium">I already received income this month</span>
                        <p className="text-xs text-muted-foreground">If checked, the current month is excluded from remaining months calculation.</p>
                    </div>
                </label>

                {/* Other income input */}
                <div className="space-y-1.5">
                    <label className="flex items-center gap-2 text-sm font-medium">
                        <PlusCircle className="h-4 w-4 text-violet-500" />
                        Expected Other Income (one-time)
                    </label>
                    <p className="text-xs text-muted-foreground">Bonus, gifts, side income, etc. that you expect to receive before end of year. Leave blank if none.</p>
                    <div className="relative max-w-xs">
                        <input
                            type="text"
                            inputMode="numeric"
                            value={formatInputValue(otherIncomeInput)}
                            onChange={e => setOtherIncomeInput(e.target.value)}
                            placeholder="0"
                            className="w-full rounded-lg border bg-background px-4 py-2.5 text-base font-semibold focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                            {settings.currency || 'VND'}
                        </span>
                    </div>
                </div>
            </div>

            {/* Income Inputs */}
            <div className="rounded-xl border bg-card p-6 shadow-sm">
                <h3 className="font-semibold text-lg mb-1">Monthly Income Scenarios</h3>
                <p className="text-sm text-muted-foreground mb-6">
                    Enter your expected monthly income for each scenario. The simulator will project your end-of-year cash.
                </p>

                <div className="grid gap-4 md:grid-cols-3">
                    {SCENARIOS.map(scenario => {
                        const Icon = scenario.icon;
                        return (
                            <div
                                key={scenario.key}
                                className={cn(
                                    'rounded-xl border-2 p-5 transition-all cursor-pointer',
                                    scenario.bgColor,
                                    selectedScenario === scenario.key
                                        ? scenario.borderColor + ' ring-2 ring-offset-2 ring-offset-background ' + (scenario.key === 'pessimistic' ? 'ring-red-300 dark:ring-red-700' : scenario.key === 'mostLikely' ? 'ring-amber-300 dark:ring-amber-700' : 'ring-emerald-300 dark:ring-emerald-700')
                                        : 'border-transparent hover:border-muted-foreground/20'
                                )}
                                onClick={() => setSelectedScenario(scenario.key)}
                            >
                                <div className="flex items-center gap-2 mb-3">
                                    <Icon className={cn('h-5 w-5', scenario.color)} />
                                    <span className={cn('font-semibold text-sm', scenario.color)}>{scenario.label}</span>
                                    {selectedScenario === scenario.key && (
                                        <span className="ml-auto text-xs bg-primary text-primary-foreground px-2 py-0.5 rounded-full font-medium">
                                            Selected
                                        </span>
                                    )}
                                </div>
                                <label className="text-xs text-muted-foreground block mb-1.5">
                                    Monthly income ({settings.currency || 'VND'})
                                </label>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    value={formatInputValue(incomeInputs[scenario.key])}
                                    onChange={e => handleIncomeChange(scenario.key, e.target.value)}
                                    onClick={e => e.stopPropagation()}
                                    placeholder="0"
                                    className="w-full rounded-lg border bg-background px-4 py-2.5 text-lg font-semibold focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                                />
                                {parseNumericInput(incomeInputs[scenario.key]) > 0 && (
                                    <p className="text-xs text-muted-foreground mt-2">
                                        Total for {remainingMonths} months: <span className="font-semibold">{formatCurrency(parseNumericInput(incomeInputs[scenario.key]) * remainingMonths)}</span>
                                    </p>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Results Table */}
            <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
                <div className="p-6 border-b">
                    <h3 className="font-semibold text-lg flex items-center gap-2">
                        <ArrowRight className="h-5 w-5 text-primary" />
                        Projection Result
                        <span className={cn(
                            'text-sm font-medium px-2.5 py-0.5 rounded-full',
                            selectedScenario === 'pessimistic' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' :
                            selectedScenario === 'mostLikely' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' :
                            'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                        )}>
                            {SCENARIOS.find(s => s.key === selectedScenario)?.label}
                        </span>
                    </h3>
                    {!hasInput && (
                        <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1.5">
                            <Info className="h-4 w-4" />
                            Enter an income for the selected scenario to see the projection.
                        </p>
                    )}
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr className="border-b bg-muted/30">
                                <th className="text-left px-6 py-3 text-sm font-semibold text-muted-foreground">Item</th>
                                <th className="text-left px-6 py-3 text-sm font-semibold text-muted-foreground">Details</th>
                                <th className="text-right px-6 py-3 text-sm font-semibold text-muted-foreground">Amount</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {/* Row 1: Current Cash */}
                            <tr className="hover:bg-muted/20 transition-colors">
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-2">
                                        <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
                                        <span className="font-medium">Total Cash Now</span>
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-sm text-muted-foreground">
                                    Sum of all cash & savings assets
                                </td>
                                <td className="px-6 py-4 text-right font-semibold text-blue-600 dark:text-blue-400">
                                    {formatCurrency(selectedResult.totalCash)}
                                </td>
                            </tr>

                            {/* Row 2: Expected Income */}
                            <tr className="hover:bg-muted/20 transition-colors">
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-2">
                                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                                        <span className="font-medium">Remaining Income</span>
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-sm text-muted-foreground">
                                    {hasInput ? (
                                        <>{formatCurrency(selectedResult.monthlyIncome)}/mo × {remainingMonths} months{receivedThisMonth ? ' (excl. this month)' : ''}</>
                                    ) : (
                                        <span className="italic">Enter monthly income above</span>
                                    )}
                                </td>
                                <td className="px-6 py-4 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                                    +{formatCurrency(selectedResult.totalIncome)}
                                </td>
                            </tr>

                            {/* Row 3: Expected Expenses */}
                            <tr className="hover:bg-muted/20 transition-colors">
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-2">
                                        <span className="w-2.5 h-2.5 rounded-full bg-red-500"></span>
                                        <span className="font-medium">Expected Expense</span>
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-sm text-muted-foreground">
                                    Remaining budget for {currentYear} (total budget − spent YTD)
                                </td>
                                <td className="px-6 py-4 text-right font-semibold text-red-500">
                                    −{formatCurrency(selectedResult.expectedExpense)}
                                </td>
                            </tr>

                            {/* Row 3b: Other Income */}
                            {otherIncome > 0 && (
                                <tr className="hover:bg-muted/20 transition-colors">
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-2">
                                            <span className="w-2.5 h-2.5 rounded-full bg-violet-500"></span>
                                            <span className="font-medium">Other Income</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-sm text-muted-foreground">
                                        One-time expected income (bonus, gifts, etc.)
                                    </td>
                                    <td className="px-6 py-4 text-right font-semibold text-violet-600 dark:text-violet-400">
                                        +{formatCurrency(otherIncome)}
                                    </td>
                                </tr>
                            )}

                            {/* Separator */}
                            <tr className="border-t-2 border-dashed">
                                <td colSpan={3} className="py-0"></td>
                            </tr>

                            {/* Row 4: Final Result */}
                            <tr className={cn(
                                'transition-colors',
                                selectedResult.finalCash >= 0
                                    ? 'bg-emerald-50/50 dark:bg-emerald-950/20'
                                    : 'bg-red-50/50 dark:bg-red-950/20'
                            )}>
                                <td className="px-6 py-5">
                                    <div className="flex items-center gap-2">
                                        <span className={cn(
                                            'w-3 h-3 rounded-full',
                                            selectedResult.finalCash >= 0 ? 'bg-emerald-500' : 'bg-red-500'
                                        )}></span>
                                        <span className="font-bold text-lg">Projected Cash (End of {currentYear})</span>
                                    </div>
                                </td>
                                <td className="px-6 py-5 text-sm text-muted-foreground">
                                    Cash + Income{otherIncome > 0 ? ' + Other Income' : ''} − Expenses
                                </td>
                                <td className={cn(
                                    'px-6 py-5 text-right font-bold text-2xl',
                                    selectedResult.finalCash >= 0
                                        ? 'text-emerald-600 dark:text-emerald-400'
                                        : 'text-red-600 dark:text-red-400'
                                )}>
                                    {formatCurrency(selectedResult.finalCash)}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            {/* All Scenarios Comparison */}
            {(parseNumericInput(incomeInputs.pessimistic) > 0 || parseNumericInput(incomeInputs.mostLikely) > 0 || parseNumericInput(incomeInputs.optimistic) > 0) && (
                <div className="rounded-xl border bg-card p-6 shadow-sm">
                    <h3 className="font-semibold text-lg mb-4">Scenario Comparison</h3>
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="border-b bg-muted/30">
                                    <th className="text-left px-4 py-3 text-sm font-semibold text-muted-foreground"></th>
                                    {SCENARIOS.map(s => (
                                        <th key={s.key} className={cn('text-right px-4 py-3 text-sm font-semibold', s.color)}>
                                            {s.label}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                <tr className="hover:bg-muted/20">
                                    <td className="px-4 py-3 text-sm font-medium">Monthly Income</td>
                                    {SCENARIOS.map(s => (
                                        <td key={s.key} className="px-4 py-3 text-right text-sm font-medium">
                                            {formatCurrency(results[s.key].monthlyIncome)}
                                        </td>
                                    ))}
                                </tr>
                                <tr className="hover:bg-muted/20">
                                    <td className="px-4 py-3 text-sm font-medium">Total Income ({remainingMonths} mos)</td>
                                    {SCENARIOS.map(s => (
                                        <td key={s.key} className="px-4 py-3 text-right text-sm font-medium text-emerald-600 dark:text-emerald-400">
                                            +{formatCurrency(results[s.key].totalIncome)}
                                        </td>
                                    ))}
                                </tr>
                                {otherIncome > 0 && (
                                    <tr className="hover:bg-muted/20">
                                        <td className="px-4 py-3 text-sm font-medium">Other Income</td>
                                        {SCENARIOS.map(s => (
                                            <td key={s.key} className="px-4 py-3 text-right text-sm font-medium text-violet-600 dark:text-violet-400">
                                                +{formatCurrency(otherIncome)}
                                            </td>
                                        ))}
                                    </tr>
                                )}
                                <tr className="hover:bg-muted/20">
                                    <td className="px-4 py-3 text-sm font-medium">Current Cash</td>
                                    {SCENARIOS.map(s => (
                                        <td key={s.key} className="px-4 py-3 text-right text-sm font-medium">
                                            {formatCurrency(totalCashNow)}
                                        </td>
                                    ))}
                                </tr>
                                <tr className="hover:bg-muted/20">
                                    <td className="px-4 py-3 text-sm font-medium">Expected Expense</td>
                                    {SCENARIOS.map(s => (
                                        <td key={s.key} className="px-4 py-3 text-right text-sm font-medium text-red-500">
                                            −{formatCurrency(expectedExpensesFromBudget)}
                                        </td>
                                    ))}
                                </tr>
                                <tr className="border-t-2 border-dashed hover:bg-muted/20">
                                    <td className="px-4 py-4 font-bold">End-of-Year Cash</td>
                                    {SCENARIOS.map(s => (
                                        <td key={s.key} className={cn(
                                            'px-4 py-4 text-right font-bold text-lg',
                                            results[s.key].finalCash >= 0
                                                ? 'text-emerald-600 dark:text-emerald-400'
                                                : 'text-red-600 dark:text-red-400'
                                        )}>
                                            {formatCurrency(results[s.key].finalCash)}
                                        </td>
                                    ))}
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Formula explanation */}
            <div className="text-xs text-muted-foreground bg-muted/30 border rounded-lg p-4 flex items-start gap-2">
                <Info className="h-4 w-4 mt-0.5 shrink-0" />
                <div>
                    <p className="font-semibold mb-1">Formula:</p>
                    <p>
                        Projected Cash = Total Cash Now + (Monthly Income × {remainingMonths} remaining months){otherIncome > 0 ? ' + Other Income' : ''} − Expected Remaining Expense (from Budget)
                    </p>
                    <p className="mt-1 opacity-75">
                        Expected Expense = Total yearly budget ({currentYear}) − Year-to-date spending already recorded.
                    </p>
                    {receivedThisMonth && (
                        <p className="mt-1 opacity-75">
                            Note: Current month excluded from remaining months because income was already received.
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
}
