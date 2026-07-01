import { useMemo } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { useStore } from '../../hooks/useStore';
import { selectAssetData } from '../../store/selectors';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from '../../hooks/useTranslation';
import { useNavigate } from 'react-router-dom';
import { useCurrency } from '../../hooks/useCurrency';


export const AssetListCard = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { assets, settings } = useStore(useShallow(selectAssetData));
    const activeSpace = settings.activeSpace;

    const { format: formatCurrency } = useCurrency();

    const spaceAssets = useMemo(() => assets.filter(a => a.spaceId === activeSpace), [assets, activeSpace]);

    const totalAssets = spaceAssets.reduce((sum, a) => sum + (a.bucket !== 'payable' ? a.value : 0), 0);
    const totalDebt = spaceAssets.reduce((sum, a) => sum + (a.bucket === 'payable' ? Math.abs(a.value) : 0), 0);

    const categories = useMemo(() => {
        const buckets = ['cash', 'investment', 'receivable', 'other'] as const;
        const colorMap: Record<string, string> = {
            cash: '#10B981',
            investment: '#3B82F6',
            receivable: '#F59E0B',
            other: '#6B7280'
        };
        const labelMap: Record<string, string> = {
            cash: (t.assets as any)?.cash || 'Cash',
            investment: (t.assets as any)?.investment || 'Investments',
            receivable: (t.assets as any)?.receivable || 'Receivables',
            other: (t.assets as any)?.other || 'Other Assets'
        };

        return buckets.map(b => {
            const bucketAssets = spaceAssets.filter(a => a.bucket === b);
            const value = bucketAssets.reduce((sum, a) => sum + a.value, 0);
            return {
                name: b,
                label: labelMap[b],
                path: '/assets',
                value,
                count: bucketAssets.length,
                color: colorMap[b]
            };
        });
    }, [spaceAssets, t]);

    const pieData = categories.filter(c => c.value > 0);
    const allCategories = [...categories, {
        name: 'debt',
        label: (t.assets as any)?.payable || 'Debt',
        path: '/assets',
        value: totalDebt,
        count: spaceAssets.filter(a => a.bucket === 'payable').length,
        color: '#F43F5E'
    }];    const totalValue = categories.reduce((sum, c) => sum + c.value, 0);

    if (spaceAssets.length === 0) {
        return (
            <div className="rounded-xl border bg-card p-6 shadow-sm flex items-center justify-center text-muted-foreground text-sm h-[200px]">
                No assets yet. Add your first asset to see the breakdown.
            </div>
        );
    }

    return (
        <div className="rounded-xl border bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold">{t.assets.title}</h3>
                <div className="flex items-center gap-4 text-sm">
                    <div>
                        <span className="text-muted-foreground">Total Assets: </span>
                        <span className="font-semibold text-emerald-600">{formatCurrency(totalAssets)}</span>
                    </div>
                    <div>
                        <span className="text-muted-foreground">Total Debt: </span>
                        <span className="font-semibold text-rose-600">{formatCurrency(totalDebt)}</span>
                    </div>
                </div>
            </div>

            <div className="flex flex-col md:flex-row gap-6 items-center">
                {/* Pie Chart */}
                <div className="w-full md:w-1/3 h-[200px]">
                    <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                            <Pie
                                data={pieData}
                                cx="50%"
                                cy="50%"
                                innerRadius={50}
                                outerRadius={80}
                                paddingAngle={2}
                                dataKey="value"
                            >
                                {pieData.map((entry, index) => (
                                    <Cell
                                        key={`cell-${index}`}
                                        fill={entry.color}
                                        className="cursor-pointer hover:opacity-80 transition-opacity"
                                        onClick={() => navigate(entry.path)}
                                    />
                                ))}
                            </Pie>
                            <Tooltip
                                formatter={(value: number | undefined) => value !== undefined ? formatCurrency(value) : ''}
                                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                            />
                        </PieChart>
                    </ResponsiveContainer>
                </div>

                {/* Legend as clickable cards */}
                <div className="flex-1 grid grid-cols-2 md:grid-cols-5 gap-3">
                    {allCategories.map((category) => {
                        const percent = totalValue > 0 ? ((category.value / totalValue) * 100).toFixed(1) : 0;
                        return (
                            <button
                                key={category.name}
                                onClick={() => navigate(category.path)}
                                className="flex flex-col p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors text-left group"
                            >
                                <div className="flex items-center gap-2 mb-1">
                                    <div
                                        className="w-3 h-3 rounded-full"
                                        style={{ backgroundColor: category.color }}
                                    />
                                    <span className="text-xs font-medium text-muted-foreground truncate">
                                        {category.label}
                                    </span>
                                </div>
                                <div className="text-sm font-bold truncate" style={{ color: category.name === 'debt' ? '#F43F5E' : undefined }}>
                                    {formatCurrency(category.value)}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                    {percent}% · {category.count} {category.count === 1 ? 'item' : 'items'}
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
