import { useState, useMemo } from 'react';
import { useStore } from '../../hooks/useStore';
import { useTranslation } from '../../hooks/useTranslation';
import { useCurrency } from '../../hooks/useCurrency';
import { AssetAllocationChart } from '../assets/AssetAllocationChart';
import { TrendingUp, Coins, Briefcase, Plus, Pencil, Trash2, X, Calendar, DollarSign, ArrowDownCircle } from 'lucide-react';
import { AssetForm } from '../assets/AssetForm';
import type { Asset, AssetPurchase, InvestmentLog } from '../../types';

// Helper to compute stats for a single asset based on purchase transactions (buy/sell events)
export function getAssetStats(asset: Asset) {
    const currentPrice = asset.pricePerUnit || 0;
    const purchases = asset.purchases || [];
    
    if (purchases.length === 0) {
        // Fallback for legacy assets
        const quantity = asset.quantity || 0;
        const totalCost = asset.value; 
        const avgCost = quantity > 0 ? totalCost / quantity : 0;
        return {
            quantity,
            avgCost,
            totalCost,
            currentValue: asset.value,
            profitLoss: 0, // Unrealized
            profitLossPercent: 0,
            realizedProfitLoss: 0,
            currentPrice
        };
    }
    
    // Process transactions in chronological order to calculate running average cost & realized P/L
    // If transactions occur on the same date, guarantee that BUYs are processed before SELLs
    const sortedTx = [...purchases].sort((a, b) => {
        const dateCompare = a.date.localeCompare(b.date);
        if (dateCompare !== 0) return dateCompare;
        
        const aType = a.type || 'buy';
        const bType = b.type || 'buy';
        if (aType === 'buy' && bType === 'sell') return -1;
        if (aType === 'sell' && bType === 'buy') return 1;
        return 0;
    });
    
    let currentQty = 0;
    let runningAvgCost = 0;
    let realizedProfitLoss = 0;
    
    for (const tx of sortedTx) {
        const isSell = tx.type === 'sell';
        const txQty = tx.quantity || 0;
        const txPrice = tx.pricePerUnit || 0;
        
        if (!isSell) {
            // BUY
            const newQty = currentQty + txQty;
            const newCost = (currentQty * runningAvgCost) + (txQty * txPrice);
            runningAvgCost = newQty > 0 ? newCost / newQty : 0;
            currentQty = newQty;
        } else {
            // SELL
            // Cap sell quantity to current holdings to prevent negative quantities
            const actualSellQty = Math.min(txQty, currentQty);
            if (actualSellQty > 0) {
                // Profit on sell = actualSellQty * (sellPrice - averageBuyPrice)
                realizedProfitLoss += actualSellQty * (txPrice - runningAvgCost);
                currentQty -= actualSellQty;
                if (currentQty === 0) {
                    runningAvgCost = 0; // Reset if completely sold out
                }
            }
        }
    }
    
    const currentValue = currentQty * currentPrice;
    const totalCost = currentQty * runningAvgCost; // Cost basis of remaining units
    const profitLoss = currentValue - totalCost; // Unrealized P/L of remaining units
    const profitLossPercent = totalCost > 0 ? (profitLoss / totalCost) * 100 : 0;
    
    return {
        quantity: currentQty,
        avgCost: runningAvgCost,
        totalCost,
        currentValue,
        profitLoss, // Unrealized
        profitLossPercent,
        realizedProfitLoss,
        currentPrice
    };
}

export function InvestmentsPage() {
    const { t } = useTranslation();
    const { assets, settings, removeAsset, investmentLogs, addInvestmentLog, removeInvestmentLog } = useStore();
    const activeSpace = settings.activeSpace;
    const { format: formatCurrency } = useCurrency();

    // Capital deposit form state
    const [depositDate, setDepositDate] = useState(() => new Date().toISOString().split('T')[0]);
    const [depositAmount, setDepositAmount] = useState('');
    const [depositNote, setDepositNote] = useState('');

    // Tab state
    const [activeTab, setActiveTab] = useState<'summary' | 'stocks' | 'gold'>('summary');
    
    // Form and modal state
    const [isAssetFormOpen, setIsAssetFormOpen] = useState(false);
    const [editingAsset, setEditingAsset] = useState<Asset | undefined>(undefined);
    const [assetFormType, setAssetFormType] = useState<'Stock' | 'Gold'>('Stock');
    const [selectedAssetForPurchases, setSelectedAssetForPurchases] = useState<Asset | undefined>(undefined);
    const [isUpdatingPrices, setIsUpdatingPrices] = useState(false);


    // Filters all investment assets for this space
    const investmentAssets = useMemo(() => {
        return assets.filter(a => a.spaceId === activeSpace && (
            ['Stock', 'Bond', 'Fund certificate', 'Crypto', 'Gold', 'investment'].includes(a.type) ||
            a.bucket === 'investment'
        ));
    }, [assets, activeSpace]);

    // Current total portfolio market value
    const currentPortfolioValue = useMemo(() => {
        return investmentAssets.reduce((acc, asset) => acc + asset.value, 0);
    }, [investmentAssets]);

    // Split investment assets into stocks and gold
    const stockAssets = useMemo(() => {
        return investmentAssets.filter(a => a.type === 'Stock');
    }, [investmentAssets]);

    const goldAssets = useMemo(() => {
        return investmentAssets.filter(a => a.type === 'Gold' || a.type.toLowerCase().includes('gold') || a.type.toLowerCase().includes('vàng'));
    }, [investmentAssets]);

    // Capital deposits filtered by active space
    const depositLogs = useMemo(() => {
        return (investmentLogs as InvestmentLog[])
            .filter(l => l.spaceId === activeSpace)
            .sort((a, b) => b.date.localeCompare(a.date));
    }, [investmentLogs, activeSpace]);

    const totalCapitalDeposited = useMemo(() => {
        return depositLogs.reduce((sum, l) => sum + l.amount, 0);
    }, [depositLogs]);

    // Overall portfolio performance stats
    const overallStats = useMemo(() => {
        let totalVal = 0;
        let totalCost = 0;
        let totalRealized = 0;
        for (const asset of investmentAssets) {
            const stats = getAssetStats(asset);
            totalVal += stats.currentValue;
            totalCost += stats.totalCost;
            totalRealized += stats.realizedProfitLoss;
        }
        const profitLoss = totalVal - totalCost; // Unrealized P/L of remaining holdings
        const profitLossPercent = totalCost > 0 ? (profitLoss / totalCost) * 100 : 0;
        
        // Idle cash in investment account = Deposited - Remaining Cost Basis + Realized Profit
        const idleCash = totalCapitalDeposited > 0 
            ? Math.max(0, totalCapitalDeposited - totalCost + totalRealized) 
            : 0;
        const truePortfolioValue = totalVal + idleCash;
        
        // True return (absolute) = (Holdings Market Value + Idle Cash) - Total Deposited
        // Mathematically: totalVal - totalCost + totalRealized = Unrealized P/L + Realized P/L
        const trueReturn = profitLoss + totalRealized;
        const trueReturnPercent = totalCapitalDeposited > 0 ? (trueReturn / totalCapitalDeposited) * 100 : 0;
        
        return {
            totalValue: totalVal,
            totalCost,
            profitLoss, // Unrealized
            profitLossPercent,
            realizedProfitLoss: totalRealized,
            trueReturn,
            trueReturnPercent,
            idleCash,
            truePortfolioValue
        };
    }, [investmentAssets, totalCapitalDeposited]);

    // Stock portfolio stats
    const stockStats = useMemo(() => {
        let totalVal = 0;
        let totalCost = 0;
        let totalRealized = 0;
        for (const asset of stockAssets) {
            const stats = getAssetStats(asset);
            totalVal += stats.currentValue;
            totalCost += stats.totalCost;
            totalRealized += stats.realizedProfitLoss;
        }
        const profitLoss = totalVal - totalCost;
        const profitLossPercent = totalCost > 0 ? (profitLoss / totalCost) * 100 : 0;
        return {
            totalValue: totalVal,
            totalCost,
            profitLoss, // Unrealized
            profitLossPercent,
            realizedProfitLoss: totalRealized
        };
    }, [stockAssets]);

    // Gold portfolio stats
    const goldStats = useMemo(() => {
        let totalVal = 0;
        let totalCost = 0;
        let totalRealized = 0;
        for (const asset of goldAssets) {
            const stats = getAssetStats(asset);
            totalVal += stats.currentValue;
            totalCost += stats.totalCost;
            totalRealized += stats.realizedProfitLoss;
        }
        const profitLoss = totalVal - totalCost;
        const profitLossPercent = totalCost > 0 ? (profitLoss / totalCost) * 100 : 0;
        return {
            totalValue: totalVal,
            totalCost,
            profitLoss, // Unrealized
            profitLossPercent,
            realizedProfitLoss: totalRealized
        };
    }, [goldAssets]);

    // Allocation breakdown table data (Summary Tab)
    const typeBreakdown = useMemo(() => {
        const groups: Record<string, { value: number; cost: number }> = {};
        for (const asset of investmentAssets) {
            const type = asset.type || 'Other';
            const stats = getAssetStats(asset);
            if (!groups[type]) {
                groups[type] = { value: 0, cost: 0 };
            }
            groups[type].value += stats.currentValue;
            groups[type].cost += stats.totalCost;
        }
        return Object.entries(groups).map(([type, stats]) => {
            const pL = stats.value - stats.cost;
            const pLPercent = stats.cost > 0 ? (pL / stats.cost) * 100 : 0;
            const allocation = currentPortfolioValue > 0 ? (stats.value / currentPortfolioValue) * 100 : 0;
            return {
                type,
                value: stats.value,
                cost: stats.cost,
                profitLoss: pL,
                profitLossPercent: pLPercent,
                allocation
            };
        }).sort((a, b) => b.value - a.value);
    }, [investmentAssets, currentPortfolioValue]);

    const handleAddAsset = () => {
        setEditingAsset(undefined);
        setIsAssetFormOpen(true);
    };

    const handleEditAsset = (asset: Asset) => {
        setEditingAsset(asset);
        setIsAssetFormOpen(true);
    };



    // Update stock prices via CafeF
    const handleUpdateStockPrices = async () => {
        setIsUpdatingPrices(true);
        const { stockPriceService } = await import('../../services/stocks/StockPriceService');
        const { updateAsset } = useStore.getState();
        const { default: stocksData } = await import('../../data/stocks.json');
        const allStocks = stocksData as Array<{ symbol: string; link: string }>;

        const stocksToUpdate: Asset[] = [];

        for (const stock of stockAssets) {
            let url = stock.cafefUrl;
            if (!url) {
                const match = allStocks.find(s => s.symbol.toUpperCase() === stock.name.trim().toUpperCase());
                if (match) {
                    url = match.link;
                    // Heal the asset in the store so it has it for future runs
                    updateAsset({
                        ...stock,
                        cafefUrl: url,
                        dnseSymbol: match.symbol
                    });
                }
            }
            if (url) {
                stocksToUpdate.push({
                    ...stock,
                    cafefUrl: url
                });
            }
        }

        if (stocksToUpdate.length === 0) {
            alert('No stock assets configured for CafeF auto-updates. Add CafeF URL to enable auto-updates.');
            setIsUpdatingPrices(false);
            return;
        }

        let successCount = 0;
        let failCount = 0;

        for (const stock of stocksToUpdate) {
            try {
                const priceData = await stockPriceService.fetchPrice(stock.cafefUrl!, stock.name);
                const stats = getAssetStats(stock);
                const newPrice = priceData.price;
                const newQty = stats.quantity;
                updateAsset({
                    ...stock,
                    pricePerUnit: newPrice,
                    value: newQty > 0 ? newQty * newPrice : newPrice,
                    lastUpdated: new Date().toISOString()
                });
                successCount++;
            } catch (error) {
                console.error(`Failed to update ${stock.name}:`, error);
                failCount++;
            }
        }

        setIsUpdatingPrices(false);
        alert(`Updated ${successCount} of ${stocksToUpdate.length} stocks. ${failCount > 0 ? `Failed: ${failCount}` : ''}`);
    };

    // Update gold prices via vang.today
    const handleUpdateGoldPrices = async () => {
        setIsUpdatingPrices(true);
        const { goldPriceService } = await import('../../services/stocks/GoldPriceService');
        const { updateAsset } = useStore.getState();

        const goldToUpdate = goldAssets.filter(a => a.goldType || a.name);

        if (goldToUpdate.length === 0) {
            alert('No gold assets configured for auto-updates. Select gold type when adding/editing gold.');
            setIsUpdatingPrices(false);
            return;
        }

        let successCount = 0;
        let failCount = 0;

        for (const gold of goldToUpdate) {
            try {
                const priceData = await goldPriceService.fetchPrice(gold.goldType || gold.name);
                const pricePerChiVND = (priceData.buyPrice / 10) * (priceData.buyPrice < 1000 ? 1_000_000 : 1);
                const stats = getAssetStats(gold);
                const newQty = stats.quantity;
                updateAsset({
                    ...gold,
                    pricePerUnit: pricePerChiVND,
                    value: newQty > 0 ? newQty * pricePerChiVND : pricePerChiVND,
                    lastUpdated: new Date().toISOString()
                });
                successCount++;
            } catch (error) {
                console.error(`Failed to update ${gold.name}:`, error);
                failCount++;
            }
        }

        setIsUpdatingPrices(false);
        alert(`Updated ${successCount} of ${goldToUpdate.length} gold assets. ${failCount > 0 ? `Failed: ${failCount}` : ''}`);
    };





    return (
        <div id="investments-portfolio" className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
            {/* Header */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-2 border-b">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight">{t.investments.title}</h2>
                    <p className="text-muted-foreground mt-2">{t.investments.subtitle}</p>
                </div>
                <div className="flex flex-wrap gap-2 items-center">
                    {/* Single Add Asset button */}
                    <button
                        onClick={handleAddAsset}
                        className="flex items-center gap-2 px-3.5 py-2 text-sm font-semibold rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-all shadow-sm"
                    >
                        <Plus className="h-4 w-4" />
                        <span>{t.assets.addAsset}</span>
                    </button>
                </div>
            </div>

            {/* Tabs Selector */}
            <div className="flex border-b border-border shrink-0">
                <button
                    onClick={() => setActiveTab('summary')}
                    className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all -mb-px ${
                        activeTab === 'summary'
                            ? 'border-primary text-primary'
                            : 'border-transparent text-muted-foreground hover:text-foreground'
                    }`}
                >
                    <Briefcase className="h-4 w-4" />
                    <span>Summary</span>
                </button>
                <button
                    onClick={() => setActiveTab('stocks')}
                    className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all -mb-px ${
                        activeTab === 'stocks'
                            ? 'border-primary text-primary'
                            : 'border-transparent text-muted-foreground hover:text-foreground'
                    }`}
                >
                    <TrendingUp className="h-4 w-4" />
                    <span>Stocks</span>
                </button>
                <button
                    onClick={() => setActiveTab('gold')}
                    className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all -mb-px ${
                        activeTab === 'gold'
                            ? 'border-primary text-primary'
                            : 'border-transparent text-muted-foreground hover:text-foreground'
                    }`}
                >
                    <Coins className="h-4 w-4" />
                    <span>Gold</span>
                </button>
            </div>

            {/* TAB CONTENT: SUMMARY */}
            {activeTab === 'summary' && (
                <div className="space-y-6">
                    {/* Overall Summary Cards — 5 columns on lg */}
                    <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-5">
                        <div className="rounded-xl border bg-card p-5 shadow-sm">
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Market Value</p>
                            <h3 className="text-xl font-bold mt-2 truncate text-foreground">{formatCurrency(overallStats.totalValue)}</h3>
                        </div>
                        <div className="rounded-xl border bg-card p-5 shadow-sm">
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Total Buy Cost</p>
                            <h3 className="text-xl font-bold mt-2 truncate text-foreground">{formatCurrency(overallStats.totalCost)}</h3>
                            <p className="text-[10px] text-muted-foreground mt-1 whitespace-nowrap">Sum of all purchase prices</p>
                        </div>
                        <div className="rounded-xl border bg-card p-5 shadow-sm">
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Unrealized P/L</p>
                            <div className="flex items-baseline gap-1.5 mt-2">
                                <h3 className={`text-xl font-bold truncate ${overallStats.profitLoss >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                    {overallStats.profitLoss >= 0 ? '+' : ''}{formatCurrency(overallStats.profitLoss)}
                                </h3>
                                <span className={`text-xs font-semibold ${overallStats.profitLoss >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                    ({overallStats.profitLoss >= 0 ? '+' : ''}{overallStats.profitLossPercent.toFixed(1)}%)
                                </span>
                            </div>
                            <p className="text-[10px] text-muted-foreground mt-1 whitespace-nowrap font-medium">vs. buy cost</p>
                        </div>
                        <div className="rounded-xl border bg-card p-5 shadow-sm border-amber-200 dark:border-amber-800">
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Capital Deposited</p>
                            <h3 className="text-xl font-bold mt-2 truncate text-foreground">{formatCurrency(totalCapitalDeposited)}</h3>
                            <p className="text-[10px] text-muted-foreground mt-1 whitespace-nowrap">{depositLogs.length} deposit{depositLogs.length !== 1 ? 's' : ''} logged</p>
                        </div>
                        <div className={`rounded-xl border p-5 shadow-sm ${
                            totalCapitalDeposited > 0
                                ? overallStats.trueReturn >= 0
                                    ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800'
                                    : 'bg-rose-50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800'
                                : 'bg-card'
                        }`}>
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">True Return</p>
                            {totalCapitalDeposited > 0 ? (
                                <>
                                    <div className="flex items-baseline gap-1.5 mt-2">
                                        <h3 className={`text-xl font-bold truncate ${overallStats.trueReturn >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                            {overallStats.trueReturn >= 0 ? '+' : ''}{formatCurrency(overallStats.trueReturn)}
                                        </h3>
                                        <span className={`text-xs font-semibold ${overallStats.trueReturn >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                            ({overallStats.trueReturn >= 0 ? '+' : ''}{overallStats.trueReturnPercent.toFixed(1)}%)
                                        </span>
                                    </div>
                                    <p className="text-[10px] text-muted-foreground mt-1 truncate" title={`Total portfolio value: ${formatCurrency(overallStats.truePortfolioValue)} (incl. ${formatCurrency(overallStats.idleCash)} idle)`}>
                                        Total: {formatCurrency(overallStats.truePortfolioValue)} ({formatCurrency(overallStats.idleCash)} idle)
                                    </p>
                                </>
                            ) : (
                                <>
                                    <p className="text-sm text-muted-foreground mt-2">Log deposits on Stock Tab</p>
                                    <p className="text-[10px] text-muted-foreground mt-1 whitespace-nowrap">vs. cash deposited</p>
                                </>
                            )}
                        </div>
                    </div>

                    {/* Chart and Table Breakdown */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                        {/* Allocation Chart */}
                        <div className="rounded-xl border bg-card p-5 md:p-6 shadow-sm flex flex-col lg:col-span-7">
                            <h3 className="font-semibold mb-4 text-base">{t.investments.allocation}</h3>
                            <div className="h-[300px] md:h-[350px] w-full flex-1">
                                <AssetAllocationChart mode="details" activeTab="investment" />
                            </div>
                        </div>

                        {/* Breakdown Table */}
                        <div className="rounded-xl border bg-card p-5 md:p-6 shadow-sm overflow-hidden flex flex-col lg:col-span-5">
                            <h3 className="font-semibold mb-4 text-base">Breakdown by Asset Type</h3>
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm text-left">
                                    <thead className="text-xs uppercase text-muted-foreground border-b bg-muted/30">
                                        <tr>
                                            <th className="px-4 py-2">Asset Type</th>
                                            <th className="px-4 py-2 text-right">Value</th>
                                            <th className="px-4 py-2 text-right">Cost</th>
                                            <th className="px-4 py-2 text-right">P/L</th>
                                            <th className="px-4 py-2 text-right">Allocation</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {typeBreakdown.length === 0 ? (
                                            <tr>
                                                <td colSpan={5} className="p-8 text-center text-muted-foreground">
                                                    No investment assets found. Add new assets to populate this table.
                                                </td>
                                            </tr>
                                        ) : (
                                            typeBreakdown.map(b => (
                                                <tr key={b.type} className="hover:bg-muted/30 transition-colors">
                                                    <td className="px-4 py-3 font-semibold capitalize flex items-center gap-2">
                                                        <div className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                                                        {b.type}
                                                    </td>
                                                    <td className="px-4 py-3 text-right font-mono font-medium">{formatCurrency(b.value)}</td>
                                                    <td className="px-4 py-3 text-right font-mono text-muted-foreground">{formatCurrency(b.cost)}</td>
                                                    <td className={`px-4 py-3 text-right font-mono font-semibold ${b.profitLoss >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                                        {b.profitLoss >= 0 ? '+' : ''}{b.profitLossPercent.toFixed(1)}%
                                                    </td>
                                                    <td className="px-4 py-3 text-right font-mono font-medium text-muted-foreground">{b.allocation.toFixed(1)}%</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB CONTENT: STOCKS */}
            {activeTab === 'stocks' && (
                <div className="space-y-6">
                    {/* Stocks Stats */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="grid gap-4 grid-cols-1 sm:grid-cols-3 flex-1">
                            <div className="rounded-xl border bg-card p-4 shadow-sm">
                                <p className="text-xs font-semibold text-muted-foreground uppercase">Stock Market Value</p>
                                <h3 className="text-xl font-bold mt-1 truncate">{formatCurrency(stockStats.totalValue)}</h3>
                            </div>
                            <div className="rounded-xl border bg-card p-4 shadow-sm">
                                <p className="text-xs font-semibold text-muted-foreground uppercase">Total Stock Cost</p>
                                <h3 className="text-xl font-bold mt-1 truncate">{formatCurrency(stockStats.totalCost)}</h3>
                            </div>
                            <div className="rounded-xl border bg-card p-4 shadow-sm">
                                <p className="text-xs font-semibold text-muted-foreground uppercase">Stock Return (P/L)</p>
                                {(() => {
                                    const stockReturn = stockStats.profitLoss + stockStats.realizedProfitLoss;
                                    return (
                                        <div className="mt-1">
                                            <h3 className={`text-xl font-bold ${stockReturn >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                                {stockReturn >= 0 ? '+' : ''}{formatCurrency(stockReturn)}
                                            </h3>
                                            <p className="text-[10px] text-muted-foreground font-semibold mt-0.5 whitespace-nowrap">
                                                (Unrealized: {stockStats.profitLoss >= 0 ? '+' : ''}{formatCurrency(stockStats.profitLoss)} | Realized: {stockStats.realizedProfitLoss >= 0 ? '+' : ''}{formatCurrency(stockStats.realizedProfitLoss)})
                                            </p>
                                        </div>
                                    );
                                })()}
                            </div>
                        </div>

                        {/* Action buttons */}
                        <div className="flex gap-2 self-end md:self-center shrink-0">
                            <button
                                onClick={handleUpdateStockPrices}
                                disabled={isUpdatingPrices}
                                className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-medium transition-all shadow-sm"
                                title="Update prices via CafeF"
                            >
                                <TrendingUp className="h-3.5 w-3.5" />
                                <span>{isUpdatingPrices ? 'Updating...' : 'Update CafeF'}</span>
                            </button>
                        </div>
                    </div>

                    {/* Stock Table */}
                    <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
                        <div className="p-4 border-b flex items-center justify-between">
                            <h3 className="font-semibold text-base">Stock Holdings</h3>
                            <span className="text-xs text-muted-foreground">{stockAssets.length} Stocks</span>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left">
                                <thead className="text-xs uppercase text-muted-foreground border-b bg-muted/30">
                                    <tr>
                                        <th className="px-4 py-3">Ticker / Name</th>
                                        <th className="px-4 py-3 text-right">Quantity</th>
                                        <th className="px-4 py-3 text-right">Avg Cost</th>
                                        <th className="px-4 py-3 text-right">Live Price</th>
                                        <th className="px-4 py-3 text-right">Total Cost</th>
                                        <th className="px-4 py-3 text-right">Market Value</th>
                                        <th className="px-4 py-3 text-right">Profit / Loss</th>
                                        <th className="px-4 py-3 text-center">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {stockAssets.length === 0 ? (
                                        <tr>
                                            <td colSpan={8} className="p-8 text-center text-muted-foreground">
                                                No stock assets found. Click Add Asset at the top to add your first stock.
                                            </td>
                                        </tr>
                                    ) : (
                                        stockAssets.map(stock => {
                                            const stats = getAssetStats(stock);
                                            return (
                                                <tr key={stock.id} className="hover:bg-muted/30 transition-colors">
                                                    <td className="px-4 py-3.5 font-medium">
                                                        <div className="flex items-center gap-2">
                                                            <span className="font-mono text-base font-bold text-primary">{stock.name}</span>
                                                            {stock.dnseSymbol && (
                                                                <span className="font-mono text-[10px] bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 px-1 rounded border border-blue-200/40">
                                                                    DNSE: {stock.dnseSymbol}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="text-[10px] text-muted-foreground mt-0.5 max-w-[150px] truncate" title={stock.description}>
                                                            {stock.description || 'No description'}
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3.5 text-right font-mono font-medium">{stats.quantity}</td>
                                                    <td className="px-4 py-3.5 text-right font-mono text-muted-foreground">{formatCurrency(stats.avgCost)}</td>
                                                    <td className="px-4 py-3.5 text-right font-mono">
                                                        <span className="inline-block font-bold text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/30 px-2 py-1 rounded border border-sky-100 dark:border-sky-900/30">
                                                            {formatCurrency(stats.currentPrice)}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3.5 text-right font-mono text-muted-foreground">{formatCurrency(stats.totalCost)}</td>
                                                    <td className="px-4 py-3.5 text-right font-mono font-bold">{formatCurrency(stats.currentValue)}</td>
                                                    <td className="px-4 py-3.5 text-right font-mono">
                                                        <div className={`font-semibold ${stats.profitLoss >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                                            {stats.profitLoss >= 0 ? '+' : ''}{formatCurrency(stats.profitLoss)} ({stats.profitLoss >= 0 ? '+' : ''}{stats.profitLossPercent.toFixed(1)}%)
                                                        </div>
                                                        {stats.realizedProfitLoss !== 0 && (
                                                            <div className={`text-[10px] mt-0.5 font-medium ${stats.realizedProfitLoss >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                                                Realized: {stats.realizedProfitLoss >= 0 ? '+' : ''}{formatCurrency(stats.realizedProfitLoss)}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3.5 text-center">
                                                        <div className="flex items-center justify-center gap-1.5">
                                                            <button
                                                                onClick={() => setSelectedAssetForPurchases(stock)}
                                                                className="flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold bg-secondary hover:bg-secondary/80 border text-secondary-foreground transition-all"
                                                                title="Log stock buy or sell trade"
                                                            >
                                                                <Calendar className="h-3.5 w-3.5" />
                                                                <span>Log Trade</span>
                                                            </button>
                                                            <button
                                                                onClick={() => handleEditAsset(stock)}
                                                                className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted border border-transparent transition-all"
                                                                title="Edit Asset Details"
                                                            >
                                                                <Pencil className="h-3.5 w-3.5" />
                                                            </button>
                                                            <button
                                                                onClick={() => removeAsset(stock.id)}
                                                                className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-muted border border-transparent transition-all"
                                                                title="Delete Asset"
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Capital Deposits Panel */}
                    <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
                        <div className="p-4 md:p-5 border-b flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className="rounded-full bg-amber-100 dark:bg-amber-900/30 p-2 text-amber-600 dark:text-amber-400">
                                    <DollarSign className="h-4 w-4" />
                                </div>
                                <div>
                                    <h3 className="font-semibold text-base">Capital Deposits</h3>
                                    <p className="text-xs text-muted-foreground">Track money you transfer into your investment account</p>
                                </div>
                            </div>
                            <div className="text-right">
                                <p className="text-xs text-muted-foreground">Total Deposited</p>
                                <p className="text-base font-bold">{formatCurrency(totalCapitalDeposited)}</p>
                            </div>
                        </div>

                        {/* Add deposit form */}
                        <form
                            onSubmit={e => {
                                e.preventDefault();
                                const amt = parseFloat(depositAmount);
                                if (isNaN(amt) || amt <= 0) {
                                    alert('Please enter a valid deposit amount.');
                                    return;
                                }
                                const newLog: InvestmentLog = {
                                    id: crypto.randomUUID(),
                                    date: depositDate,
                                    amount: amt,
                                    note: depositNote.trim() || 'Capital deposit',
                                    spaceId: activeSpace,
                                };
                                addInvestmentLog(newLog);
                                setDepositAmount('');
                                setDepositNote('');
                                setDepositDate(new Date().toISOString().split('T')[0]);
                            }}
                            className="p-4 md:p-5 bg-muted/20 border-b flex flex-col sm:flex-row gap-3 items-end"
                        >
                            <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-muted-foreground">Date</label>
                                    <input
                                        type="date"
                                        value={depositDate}
                                        onChange={e => setDepositDate(e.target.value)}
                                        className="w-full rounded border border-input bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                                        required
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-muted-foreground">Amount</label>
                                    <input
                                        type="number"
                                        value={depositAmount}
                                        onChange={e => setDepositAmount(e.target.value)}
                                        placeholder="e.g. 10000000"
                                        step="any"
                                        className="w-full rounded border border-input bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                                        required
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-muted-foreground">Note (Optional)</label>
                                    <input
                                        type="text"
                                        value={depositNote}
                                        onChange={e => setDepositNote(e.target.value)}
                                        placeholder="e.g. Monthly top-up"
                                        className="w-full rounded border border-input bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                                    />
                                </div>
                            </div>
                            <button
                                type="submit"
                                className="flex items-center gap-1.5 bg-primary text-primary-foreground text-sm font-semibold py-1.5 px-4 rounded hover:bg-primary/90 transition-all shadow-sm whitespace-nowrap shrink-0"
                            >
                                <ArrowDownCircle className="h-3.5 w-3.5" />
                                Log Deposit
                            </button>
                        </form>

                        {/* Deposit history */}
                        {depositLogs.length === 0 ? (
                            <div className="p-8 text-center text-muted-foreground text-sm">
                                No deposits logged yet. Use the form above to record a transfer to your investment account.
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm text-left">
                                    <thead className="text-xs uppercase text-muted-foreground border-b bg-muted/30">
                                        <tr>
                                            <th className="px-4 py-2">Date</th>
                                            <th className="px-4 py-2 text-right">Amount</th>
                                            <th className="px-4 py-2">Note</th>
                                            <th className="px-4 py-2 text-center">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {depositLogs.map(log => (
                                            <tr key={log.id} className="hover:bg-muted/30 transition-colors">
                                                <td className="px-4 py-3 font-medium whitespace-nowrap">{log.date}</td>
                                                <td className="px-4 py-3 text-right font-mono font-bold text-amber-600 dark:text-amber-400">
                                                    {formatCurrency(log.amount)}
                                                </td>
                                                <td className="px-4 py-3 text-muted-foreground">{log.note || '—'}</td>
                                                <td className="px-4 py-3 text-center">
                                                    <button
                                                        onClick={() => {
                                                            if (confirm('Delete this deposit entry?')) removeInvestmentLog(log.id);
                                                        }}
                                                        className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                                                        title="Delete deposit"
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* TAB CONTENT: GOLD */}
            {activeTab === 'gold' && (
                <div className="space-y-6">
                    {/* Gold Stats */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="grid gap-4 grid-cols-1 sm:grid-cols-3 flex-1">
                            <div className="rounded-xl border bg-card p-4 shadow-sm">
                                <p className="text-xs font-semibold text-muted-foreground uppercase">Gold Market Value</p>
                                <h3 className="text-xl font-bold mt-1 truncate">{formatCurrency(goldStats.totalValue)}</h3>
                            </div>
                            <div className="rounded-xl border bg-card p-4 shadow-sm">
                                <p className="text-xs font-semibold text-muted-foreground uppercase">Total Gold Cost</p>
                                <h3 className="text-xl font-bold mt-1 truncate">{formatCurrency(goldStats.totalCost)}</h3>
                            </div>
                            <div className="rounded-xl border bg-card p-4 shadow-sm">
                                <p className="text-xs font-semibold text-muted-foreground uppercase">Gold Return (P/L)</p>
                                {(() => {
                                    const goldReturn = goldStats.profitLoss + goldStats.realizedProfitLoss;
                                    return (
                                        <div className="mt-1">
                                            <h3 className={`text-xl font-bold ${goldReturn >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                                {goldReturn >= 0 ? '+' : ''}{formatCurrency(goldReturn)}
                                            </h3>
                                            <p className="text-[10px] text-muted-foreground font-semibold mt-0.5 whitespace-nowrap">
                                                (Unrealized: {goldStats.profitLoss >= 0 ? '+' : ''}{formatCurrency(goldStats.profitLoss)} | Realized: {goldStats.realizedProfitLoss >= 0 ? '+' : ''}{formatCurrency(goldStats.realizedProfitLoss)})
                                            </p>
                                        </div>
                                    );
                                })()}
                            </div>
                        </div>

                        {/* Action buttons */}
                        <div className="flex gap-2 self-end md:self-center shrink-0">
                            <button
                                onClick={handleUpdateGoldPrices}
                                disabled={isUpdatingPrices}
                                className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-medium transition-all shadow-sm"
                                title="Update Gold Prices from vang.today"
                            >
                                <TrendingUp className="h-3.5 w-3.5" />
                                <span>{isUpdatingPrices ? 'Updating...' : 'Sync Prices'}</span>
                            </button>
                        </div>
                    </div>

                    {/* Gold Table */}
                    <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
                        <div className="p-4 border-b flex items-center justify-between">
                            <h3 className="font-semibold text-base">Gold Holdings</h3>
                            <span className="text-xs text-muted-foreground">{goldAssets.length} Gold Products</span>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left">
                                <thead className="text-xs uppercase text-muted-foreground border-b bg-muted/30">
                                    <tr>
                                        <th className="px-4 py-3">Brand / Type</th>
                                        <th className="px-4 py-3 text-right">Quantity (chỉ)</th>
                                        <th className="px-4 py-3 text-right">Avg Cost</th>
                                        <th className="px-4 py-3 text-right">Live Price</th>
                                        <th className="px-4 py-3 text-right">Total Cost</th>
                                        <th className="px-4 py-3 text-right">Market Value</th>
                                        <th className="px-4 py-3 text-right">Profit / Loss</th>
                                        <th className="px-4 py-3 text-center">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {goldAssets.length === 0 ? (
                                        <tr>
                                            <td colSpan={8} className="p-8 text-center text-muted-foreground">
                                                No gold assets found. Click Add Asset at the top to add your first gold holding.
                                            </td>
                                        </tr>
                                    ) : (
                                        goldAssets.map(gold => {
                                            const stats = getAssetStats(gold);
                                            return (
                                                <tr key={gold.id} className="hover:bg-muted/30 transition-colors">
                                                    <td className="px-4 py-3.5 font-semibold">
                                                        <div className="flex items-center gap-2 text-base font-bold text-primary">
                                                            {gold.name}
                                                        </div>
                                                        <div className="text-[10px] text-muted-foreground mt-0.5">
                                                            Code: {gold.goldType || 'None'}
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3.5 text-right font-mono font-medium">{stats.quantity} chỉ</td>
                                                    <td className="px-4 py-3.5 text-right font-mono text-muted-foreground">{formatCurrency(stats.avgCost)}</td>
                                                    <td className="px-4 py-3.5 text-right font-mono">
                                                        <span className="inline-block font-bold text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/30 px-2 py-1 rounded border border-sky-100 dark:border-sky-900/30">
                                                            {formatCurrency(stats.currentPrice)}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3.5 text-right font-mono text-muted-foreground">{formatCurrency(stats.totalCost)}</td>
                                                    <td className="px-4 py-3.5 text-right font-mono font-bold">{formatCurrency(stats.currentValue)}</td>
                                                    <td className="px-4 py-3.5 text-right font-mono">
                                                        <div className={`font-semibold ${stats.profitLoss >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                                            {stats.profitLoss >= 0 ? '+' : ''}{formatCurrency(stats.profitLoss)} ({stats.profitLoss >= 0 ? '+' : ''}{stats.profitLossPercent.toFixed(1)}%)
                                                        </div>
                                                        {stats.realizedProfitLoss !== 0 && (
                                                            <div className={`text-[10px] mt-0.5 font-medium ${stats.realizedProfitLoss >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                                                Realized: {stats.realizedProfitLoss >= 0 ? '+' : ''}{formatCurrency(stats.realizedProfitLoss)}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3.5 text-center">
                                                        <div className="flex items-center justify-center gap-1.5">
                                                            <button
                                                                onClick={() => setSelectedAssetForPurchases(gold)}
                                                                className="flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold bg-secondary hover:bg-secondary/80 border text-secondary-foreground transition-all"
                                                                title="Log gold buy or sell trade"
                                                            >
                                                                <Calendar className="h-3.5 w-3.5" />
                                                                <span>Log Trade</span>
                                                            </button>
                                                            <button
                                                                onClick={() => handleEditAsset(gold)}
                                                                className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted border border-transparent transition-all"
                                                                title="Edit Asset Details"
                                                            >
                                                                <Pencil className="h-3.5 w-3.5" />
                                                            </button>
                                                            <button
                                                                onClick={() => removeAsset(gold.id)}
                                                                className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-muted border border-transparent transition-all"
                                                                title="Delete Asset"
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* Asset Add/Edit Form with Stock/Gold tab switcher */}
            {isAssetFormOpen && (
                editingAsset ? (
                    // Editing: no tab switcher needed, type is locked to the asset's own type
                    <AssetForm
                        key={editingAsset.id}
                        onClose={() => setIsAssetFormOpen(false)}
                        initialData={editingAsset}
                        group="equity"
                        mode="default"
                        fixedType={editingAsset.type}
                    />
                ) : (
                    // Adding new: show Stock / Gold tab switcher above the form
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                        <div className="w-full max-w-md rounded-xl border bg-card shadow-lg sm:w-[450px] overflow-hidden">
                            {/* Tab switcher header */}
                            <div className="flex items-center justify-between px-6 pt-5 pb-0">
                                <h3 className="text-lg font-semibold">Add Investment</h3>
                                <button onClick={() => setIsAssetFormOpen(false)} className="text-muted-foreground hover:text-foreground">
                                    <X className="h-5 w-5" />
                                </button>
                            </div>
                            <div className="flex gap-3 px-6 pt-4 pb-2">
                                <button
                                    type="button"
                                    onClick={() => setAssetFormType('Stock')}
                                    className={`flex-1 flex items-center justify-center gap-2 rounded-md py-2 text-sm font-semibold transition-colors border ${
                                        assetFormType === 'Stock'
                                            ? 'bg-blue-500/10 border-blue-500 text-blue-600 dark:text-blue-400'
                                            : 'bg-background border-input text-muted-foreground hover:bg-accent'
                                    }`}
                                >
                                    <TrendingUp className="h-4 w-4" />
                                    Stock
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setAssetFormType('Gold')}
                                    className={`flex-1 flex items-center justify-center gap-2 rounded-md py-2 text-sm font-semibold transition-colors border ${
                                        assetFormType === 'Gold'
                                            ? 'bg-amber-500/10 border-amber-500 text-amber-600 dark:text-amber-400'
                                            : 'bg-background border-input text-muted-foreground hover:bg-accent'
                                    }`}
                                >
                                    <Coins className="h-4 w-4" />
                                    Gold
                                </button>
                            </div>
                            {/* Render the appropriate AssetForm without its own backdrop */}
                            <AssetForm
                                key={assetFormType}
                                onClose={() => setIsAssetFormOpen(false)}
                                group="equity"
                                mode="default"
                                fixedType={assetFormType}
                                inlineMode
                            />
                        </div>
                    </div>
                )
            )}

            {/* Purchase History Management Modal */}
            {selectedAssetForPurchases && (
                <AssetPurchasesModal
                    asset={selectedAssetForPurchases}
                    isOpen={!!selectedAssetForPurchases}
                    onClose={() => setSelectedAssetForPurchases(undefined)}
                />
            )}
        </div>
    );
}

interface AssetPurchasesModalProps {
    asset: Asset;
    isOpen: boolean;
    onClose: () => void;
}

function AssetPurchasesModal({ asset, isOpen, onClose }: AssetPurchasesModalProps) {
    const { updateAsset } = useStore();
    const { format: formatCurrency } = useCurrency();
    
    // Toggle state for Buy/Sell
    const [txType, setTxType] = useState<'buy' | 'sell'>('buy');
    
    // Add purchase form state
    const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
    const [quantity, setQuantity] = useState('');
    const [price, setPrice] = useState('');
    const [note, setNote] = useState('');

    if (!isOpen) return null;

    const purchases = asset.purchases || [];
    
    // Dynamically calculate current holdings up to now
    const currentStats = getAssetStats(asset);
    const currentHoldings = currentStats.quantity;

    const handleAddPurchase = (e: React.FormEvent) => {
        e.preventDefault();
        const qtyNum = parseFloat(quantity);
        const priceNum = parseFloat(price);
        if (isNaN(qtyNum) || qtyNum <= 0 || isNaN(priceNum) || priceNum <= 0) {
            alert('Please enter valid positive numbers for quantity and price.');
            return;
        }

        if (txType === 'sell' && qtyNum > currentHoldings) {
            alert(`Insufficient holdings! You can only sell up to ${currentHoldings} units.`);
            return;
        }

        const newPurchase: AssetPurchase = {
            id: crypto.randomUUID(),
            date,
            quantity: qtyNum,
            pricePerUnit: priceNum,
            type: txType,
            note: note.trim() || undefined
        };

        const updatedPurchases = [...purchases, newPurchase].sort((a, b) => b.date.localeCompare(a.date));
        
        // Compute updated stats using the new purchases array
        const tempAsset = { ...asset, purchases: updatedPurchases };
        const newStats = getAssetStats(tempAsset);

        updateAsset({
            ...asset,
            quantity: newStats.quantity > 0 ? newStats.quantity : undefined,
            value: newStats.currentValue,
            pricePerUnit: asset.pricePerUnit || priceNum,
            purchases: updatedPurchases,
            lastUpdated: new Date().toISOString()
        });

        // Reset form
        setQuantity('');
        setPrice('');
        setNote('');
        setDate(new Date().toISOString().split('T')[0]);
    };

    const handleDeletePurchase = (purchaseId: string) => {
        if (!confirm('Are you sure you want to delete this transaction?')) return;

        const updatedPurchases = purchases.filter(p => p.id !== purchaseId);
        
        // Re-compute stats
        const tempAsset = { ...asset, purchases: updatedPurchases };
        const newStats = getAssetStats(tempAsset);

        updateAsset({
            ...asset,
            quantity: newStats.quantity > 0 ? newStats.quantity : undefined,
            value: newStats.currentValue,
            purchases: updatedPurchases.length > 0 ? updatedPurchases : undefined,
            lastUpdated: new Date().toISOString()
        });
    };

    // Calculate historical realized profit/loss to display in the header
    const overallAssetStats = getAssetStats(asset);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
            <div className="w-full max-w-2xl rounded-xl border bg-card p-6 shadow-xl flex flex-col max-h-[85vh] text-card-foreground">
                <div className="flex items-center justify-between mb-4 pb-2 border-b">
                    <div>
                        <h3 className="text-lg font-bold">Transaction Logs: <span className="font-mono text-primary">{asset.name}</span></h3>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground mt-0.5">
                            <span className="capitalize">Category: {asset.type}</span>
                            <span>•</span>
                            <span className="font-semibold text-foreground">Owned: {currentHoldings} units</span>
                            {overallAssetStats.realizedProfitLoss !== 0 && (
                                <>
                                    <span>•</span>
                                    <span className={`font-bold ${overallAssetStats.realizedProfitLoss >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                        Realized P/L: {overallAssetStats.realizedProfitLoss >= 0 ? '+' : ''}{formatCurrency(overallAssetStats.realizedProfitLoss)}
                                    </span>
                                </>
                            )}
                        </div>
                    </div>
                    <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {/* Form to log a new transaction */}
                <form onSubmit={handleAddPurchase} className="bg-muted/30 p-4 rounded-lg border mb-4 space-y-3 shrink-0">
                    <div className="flex justify-between items-center">
                        <h4 className="text-sm font-semibold">Log Transaction</h4>
                        <div className="flex rounded-md bg-muted p-0.5 border text-xs">
                            <button
                                type="button"
                                onClick={() => setTxType('buy')}
                                className={`rounded px-3 py-1 font-semibold transition-colors ${
                                    txType === 'buy'
                                        ? 'bg-blue-600 text-white shadow'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                BUY
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    if (currentHoldings <= 0) {
                                        alert('You do not own any units of this asset to sell.');
                                        return;
                                    }
                                    setTxType('sell');
                                }}
                                disabled={currentHoldings <= 0}
                                className={`rounded px-3 py-1 font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                                    txType === 'sell'
                                        ? 'bg-rose-600 text-white shadow'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                SELL
                            </button>
                        </div>
                    </div>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-muted-foreground">Date</label>
                            <input
                                type="date"
                                value={date}
                                onChange={e => setDate(e.target.value)}
                                className="w-full rounded border border-input bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                                required
                            />
                        </div>
                        <div className="space-y-1">
                            <div className="flex justify-between items-baseline">
                                <label className="text-xs font-semibold text-muted-foreground">Quantity</label>
                                {txType === 'sell' && (
                                    <span className="text-[10px] text-muted-foreground">Max: {currentHoldings}</span>
                                )}
                            </div>
                            <input
                                type="number"
                                value={quantity}
                                onChange={e => setQuantity(e.target.value)}
                                placeholder="0"
                                max={txType === 'sell' ? currentHoldings : undefined}
                                step="any"
                                className="w-full rounded border border-input bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-primary font-mono"
                                required
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-muted-foreground">
                                {txType === 'buy' ? 'Buy Price per Unit' : 'Sell Price per Unit'}
                            </label>
                            <input
                                type="number"
                                value={price}
                                onChange={e => setPrice(e.target.value)}
                                placeholder="0"
                                step="any"
                                className="w-full rounded border border-input bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-primary font-mono"
                                required
                            />
                        </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                        <div className="space-y-1 sm:col-span-3">
                            <label className="text-xs font-semibold text-muted-foreground">Note (Optional)</label>
                            <input
                                type="text"
                                value={note}
                                onChange={e => setNote(e.target.value)}
                                placeholder={txType === 'buy' ? 'e.g. Monthly SIP buy' : 'e.g. Profit taking'}
                                className="w-full rounded border border-input bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                            />
                        </div>
                        <button
                            type="submit"
                            className={`w-full flex items-center justify-center gap-1 text-white text-sm font-semibold py-1.5 px-3 rounded transition-all shadow-sm ${
                                txType === 'buy' ? 'bg-blue-600 hover:bg-blue-700' : 'bg-rose-600 hover:bg-rose-700'
                            }`}
                        >
                            <Plus className="h-3.5 w-3.5" />
                            {txType === 'buy' ? 'Log Buy' : 'Log Sell'}
                        </button>
                    </div>
                </form>

                {/* History List */}
                <div className="flex-1 overflow-y-auto min-h-0 border rounded-lg">
                    {purchases.length === 0 ? (
                        <div className="p-8 text-center text-muted-foreground text-sm">
                            No transactions logged yet. Fill out the form above to add one.
                        </div>
                    ) : (
                        <table className="w-full text-sm text-left border-collapse">
                            <thead className="bg-muted text-xs uppercase text-muted-foreground sticky top-0 border-b">
                                <tr>
                                    <th className="px-4 py-2">Date</th>
                                    <th className="px-4 py-2 text-center">Type</th>
                                    <th className="px-4 py-2 text-right">Qty</th>
                                    <th className="px-4 py-2 text-right">Price</th>
                                    <th className="px-4 py-2 text-right">Total</th>
                                    <th className="px-4 py-2">Note</th>
                                    <th className="px-4 py-2 text-center">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {purchases.map(p => {
                                    const isSell = p.type === 'sell';
                                    return (
                                        <tr key={p.id} className="hover:bg-muted/40 transition-colors">
                                            <td className="px-4 py-3 font-medium whitespace-nowrap">
                                                {p.date}
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                                    isSell
                                                        ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                                                        : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                                }`}>
                                                    {isSell ? 'SELL' : 'BUY'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-right font-mono">
                                                {p.quantity}
                                            </td>
                                            <td className="px-4 py-3 text-right font-mono">
                                                {formatCurrency(p.pricePerUnit)}
                                            </td>
                                            <td className="px-4 py-3 text-right font-mono font-bold">
                                                {formatCurrency(p.quantity * p.pricePerUnit)}
                                            </td>
                                            <td className="px-4 py-3 text-muted-foreground max-w-[150px] truncate" title={p.note}>
                                                {p.note || '—'}
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <button
                                                    onClick={() => handleDeletePurchase(p.id)}
                                                    className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                                                    title="Delete Transaction"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    );
}
