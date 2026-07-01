import {
    ComposedChart, Area, Line,
    XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, Legend
} from 'recharts';
import { useStore } from '../../hooks/useStore';
import { useMemo } from 'react';
import { useCurrency } from '../../hooks/useCurrency';

interface Props {
    selectedDate: Date;
    viewMode: 'month' | 'year';
}

export function CashFlowChart({ selectedDate, viewMode }: Props) {
    const { transactions, settings } = useStore();
    const { format } = useCurrency();

    const data = useMemo(() => {
        const targetYear = selectedDate.getFullYear();
        const targetMonth = selectedDate.getMonth();
        const activeSpace = settings.activeSpace;
        const result: Record<string, { income: number; expense: number }> = {};

        if (viewMode === 'year') {
            for (let i = 0; i < 12; i++) {
                const key = new Date(targetYear, i, 1).toLocaleString('default', { month: 'short' });
                result[key] = { income: 0, expense: 0 };
            }
            transactions.forEach(t => {
                if (t.spaceId !== activeSpace) return;
                const d = new Date(t.date);
                if (d.getFullYear() === targetYear) {
                    const key = d.toLocaleString('default', { month: 'short' });
                    if (result[key]) {
                        if (t.type === 'income') result[key].income += t.amount;
                        else result[key].expense += t.amount;
                    }
                }
            });
        } else {
            const daysInMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
            for (let i = 1; i <= daysInMonth; i++) {
                result[i.toString()] = { income: 0, expense: 0 };
            }
            transactions.forEach(t => {
                if (t.spaceId !== activeSpace) return;
                const d = new Date(t.date);
                if (d.getFullYear() === targetYear && d.getMonth() === targetMonth) {
                    const key = d.getDate().toString();
                    if (result[key]) {
                        if (t.type === 'income') result[key].income += t.amount;
                        else result[key].expense += t.amount;
                    }
                }
            });
        }

        return Object.entries(result).map(([name, { income, expense }]) => ({
            name,
            Income: income,
            Expense: expense,
            Net: income - expense,
        }));
    }, [transactions, settings.activeSpace, selectedDate, viewMode]);

    return (
        <div className="h-full w-full min-h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={data} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
                    <defs>
                        <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#22c55e" stopOpacity={0.28} />
                            <stop offset="95%" stopColor="#22c55e" stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.28} />
                            <stop offset="95%" stopColor="#ef4444" stopOpacity={0.02} />
                        </linearGradient>
                    </defs>

                    <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="hsl(var(--border))"
                    />
                    <XAxis
                        dataKey="name"
                        stroke="hsl(var(--muted-foreground))"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                    />
                    <YAxis
                        stroke="hsl(var(--muted-foreground))"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(v) => format(v)}
                        width={80}
                    />
                    <Tooltip
                        cursor={{ fill: 'hsl(var(--muted)/0.4)' }}
                        contentStyle={{
                            backgroundColor: 'hsl(var(--popover))',
                            borderColor: 'hsl(var(--border))',
                            borderRadius: '10px',
                            boxShadow: '0 4px 16px rgba(0,0,0,0.12)',
                        }}
                        itemStyle={{ color: 'hsl(var(--popover-foreground))' }}
                        formatter={(value: number | undefined) =>
                            value !== undefined ? format(value) : ''
                        }
                    />
                    <Legend
                        wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                    />

                    <Area
                        type="monotone"
                        dataKey="Income"
                        name="Income"
                        stroke="#22c55e"
                        strokeWidth={2}
                        fill="url(#incomeGrad)"
                        dot={false}
                        activeDot={{ r: 5, strokeWidth: 0 }}
                    />
                    <Area
                        type="monotone"
                        dataKey="Expense"
                        name="Expense"
                        stroke="#ef4444"
                        strokeWidth={2}
                        fill="url(#expenseGrad)"
                        dot={false}
                        activeDot={{ r: 5, strokeWidth: 0 }}
                    />
                    <Line
                        type="monotone"
                        dataKey="Net"
                        name="Net"
                        stroke="#6366f1"
                        strokeWidth={2}
                        dot={false}
                        activeDot={{ r: 5 }}
                        strokeDasharray="5 3"
                    />
                </ComposedChart>
            </ResponsiveContainer>
        </div>
    );
}
