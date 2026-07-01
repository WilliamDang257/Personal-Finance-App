import { useStore } from '../../hooks/useStore';
import { useMemo } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { useCurrency } from '../../hooks/useCurrency';
import { motion } from 'framer-motion';

const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6'];

interface Props {
    selectedDate: Date;
    viewMode: 'month' | 'year';
}

export function CategoryBreakdown({ selectedDate, viewMode }: Props) {
    const { transactions, settings } = useStore();
    const { format } = useCurrency();

    const data = useMemo(() => {
        const activeSpace = settings.activeSpace;
        const targetMonth = selectedDate.getMonth();
        const targetYear = selectedDate.getFullYear();

        const byCategory = transactions.reduce((acc, t) => {
            const d = new Date(t.date);
            if (
                t.type !== 'expense' ||
                t.spaceId !== activeSpace ||
                d.getFullYear() !== targetYear ||
                (viewMode === 'month' && d.getMonth() !== targetMonth)
            ) return acc;
            acc[t.category] = (acc[t.category] || 0) + t.amount;
            return acc;
        }, {} as Record<string, number>);

        return Object.entries(byCategory)
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value)
            .slice(0, 5);
    }, [transactions, settings.activeSpace, selectedDate, viewMode]);

    const total = data.reduce((sum, item) => sum + item.value, 0);

    if (data.length === 0) {
        return (
            <div className="h-[220px] flex items-center justify-center text-muted-foreground text-sm">
                No expense data for this period.
            </div>
        );
    }

    return (
        <div className="grid md:grid-cols-2 gap-4 items-center">
            {/* Donut chart */}
            <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                        <Pie
                            data={data}
                            cx="50%"
                            cy="50%"
                            innerRadius={58}
                            outerRadius={88}
                            paddingAngle={3}
                            dataKey="value"
                            animationBegin={0}
                            animationDuration={600}
                        >
                            {data.map((_entry, index) => (
                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                        </Pie>
                        <Tooltip
                            formatter={(value: number | undefined) =>
                                value !== undefined ? format(value) : ''
                            }
                            contentStyle={{
                                borderRadius: '10px',
                                border: 'none',
                                boxShadow: '0 4px 16px rgba(0,0,0,0.12)',
                                backgroundColor: 'hsl(var(--popover))',
                                color: 'hsl(var(--popover-foreground))',
                            }}
                        />
                    </PieChart>
                </ResponsiveContainer>
            </div>

            {/* Ranked bar rows */}
            <div className="space-y-3">
                {data.map((item, index) => {
                    const pct = total > 0 ? (item.value / total) * 100 : 0;
                    const color = COLORS[index % COLORS.length];
                    return (
                        <div key={item.name} className="space-y-1">
                            <div className="flex items-center justify-between text-sm">
                                <div className="flex items-center gap-2 min-w-0">
                                    <span
                                        className="w-5 h-5 flex items-center justify-center rounded-full text-[10px] font-bold text-white shrink-0"
                                        style={{ backgroundColor: color }}
                                    >
                                        {index + 1}
                                    </span>
                                    <span className="font-medium truncate">{item.name}</span>
                                </div>
                                <div className="flex items-center gap-2 shrink-0 ml-2">
                                    <span className="text-xs text-muted-foreground">{pct.toFixed(1)}%</span>
                                    <span className="text-xs font-semibold">{format(item.value)}</span>
                                </div>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                                <motion.div
                                    className="h-full rounded-full"
                                    style={{ backgroundColor: color }}
                                    initial={{ width: 0 }}
                                    animate={{ width: `${pct}%` }}
                                    transition={{ duration: 0.5, delay: index * 0.06, ease: 'easeOut' }}
                                />
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
