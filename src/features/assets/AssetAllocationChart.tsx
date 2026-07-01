import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { useStore } from '../../hooks/useStore';
import { classifyAsset } from '../../lib/assetUtils';
import { useMemo } from 'react';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#a855f7', '#ec4899', '#6366f1'];

interface AssetAllocationChartProps {
    mode?: 'summary' | 'details';
    activeTab?: string;
    includeLiabilities?: boolean;
}

export function AssetAllocationChart({ mode = 'summary', activeTab, includeLiabilities = false }: AssetAllocationChartProps) {
    const { assets, settings } = useStore();

    const data = useMemo(() => {
        const activeSpace = settings.activeSpace;
        const profileAssets = assets.filter(a => a.spaceId === activeSpace && !a.excludeFromTotal);

        // Map detailed category to simplified chart bucket
        // 'lending' and 'receivable' both show as 'receivable'; 'liabilities' shows as 'payable'
        const chartBucket = (a: typeof profileAssets[0]): string => {
            const cat = classifyAsset(a);
            if (cat === 'liabilities') return 'payable';
            if (cat === 'lending') return 'receivable';
            return cat;
        };

        let grouped: Record<string, number> = {};

        if (mode === 'details' && activeTab) {
            grouped = profileAssets
                .filter(a => chartBucket(a) === activeTab)
                .reduce((acc, curr) => {
                    const label = ['cash', 'receivable', 'payable'].includes(activeTab)
                        ? curr.name
                        : curr.type.charAt(0).toUpperCase() + curr.type.slice(1);
                    acc[label] = (acc[label] || 0) + curr.value;
                    return acc;
                }, {} as Record<string, number>);
        } else {
            grouped = profileAssets
                .filter(a => includeLiabilities ? true : chartBucket(a) !== 'payable')
                .reduce((acc, curr) => {
                    const bucket = chartBucket(curr);
                    const label =
                        bucket === 'cash' ? 'Cash' :
                        bucket === 'investment' ? 'Investments' :
                        bucket === 'receivable' ? 'Receivable' :
                        bucket === 'payable' ? 'Payable' : 'Other';
                    acc[label] = (acc[label] || 0) + curr.value;
                    return acc;
                }, {} as Record<string, number>);
        }

        return Object.entries(grouped)
            .map(([name, value]) => ({ name, value }))
            .filter(item => item.value > 0)
            .sort((a, b) => b.value - a.value);
    }, [assets, settings.activeSpace, mode, activeTab, includeLiabilities]);

    const totalValue = useMemo(() => {
        return data.reduce((acc, curr) => acc + curr.value, 0);
    }, [data]);

    const formatter = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: settings.currency,
    });

    if (assets.length === 0) {
        return (
            <div className="h-full flex items-center justify-center text-muted-foreground">
                <p>No assets to display.</p>
            </div>
        );
    }

    return (
        <div className="w-full h-full min-h-[300px] relative">
            <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                    <Pie
                        data={data}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={85}
                        fill="#8884d8"
                        paddingAngle={5}
                        dataKey="value"
                    >
                        {data.map((_entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                    </Pie>
                    <Tooltip
                        formatter={(value: number | undefined) => {
                            if (value === undefined) return '';
                            const percent = ((value / totalValue) * 100).toFixed(1);
                            return [`${formatter.format(value)} (${percent}%)`];
                        }}
                        contentStyle={{ backgroundColor: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                        itemStyle={{ color: 'hsl(var(--popover-foreground))' }}
                    />
                    <Legend
                        formatter={(value) => {
                            const item = data.find(d => d.name === value);
                            const percent = item ? ((item.value / totalValue) * 100).toFixed(1) : 0;
                            const amount = item ? formatter.format(item.value) : '';
                            return `${value} (${percent}%) - ${amount}`;
                        }}
                        verticalAlign="bottom"
                        wrapperStyle={{ fontSize: '12px', paddingTop: '20px' }}
                    />
                </PieChart>
            </ResponsiveContainer>
        </div>
    );
}
