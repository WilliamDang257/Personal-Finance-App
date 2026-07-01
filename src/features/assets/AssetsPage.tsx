import { useState, useMemo } from 'react';
import { useStore } from '../../hooks/useStore';
import { useTranslation } from '../../hooks/useTranslation';
import { AssetForm } from './AssetForm';
import { classifyAsset } from '../../lib/assetUtils';

import { Plus, Trash2, Wallet, TrendingUp, Pencil, Landmark, Briefcase, MinusCircle, PlusCircle, Building2, Coins, CreditCard } from 'lucide-react';
import type { Asset, AssetType } from '../../types';

type AssetGroup = 'equity' | 'liabilities';

interface AssetsPageProps {
    mode?: 'cash' | 'receivable' | 'debt' | 'other' | 'equity' | 'liability';
}

export function AssetsPage({ mode = 'equity' }: AssetsPageProps) {
    const { t } = useTranslation();
    const { assets, removeAsset, settings } = useStore();
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingAsset, setEditingAsset] = useState<Asset | undefined>(undefined);

    // Derived from mode
    const activeGroup: AssetGroup = (mode === 'liability' || mode === 'debt') ? 'liabilities' : 'equity';

    // New state for form props
    const [formMode, setFormMode] = useState<'simple' | 'default'>('default');
    const [formFixedType, setFormFixedType] = useState<AssetType | undefined>(undefined);


    const formatter = new Intl.NumberFormat(settings.language === 'vi' ? 'vi-VN' : (settings.language === 'ko' ? 'ko-KR' : 'en-US'), {
        style: 'currency',
        currency: settings.currency,
        maximumFractionDigits: 0
    });

    const getIcon = (type: string) => {
        switch (type) {
            case 'Stock': return TrendingUp;
            case 'Bond': return Building2;
            case 'Crypto': return Coins;
            case 'Gold': return Coins;
            case 'Business': return Briefcase;
            case 'investment': return TrendingUp;
            case 'Bank Deposit':
            case 'saving': return Landmark;
            case 'Cash':
            case 'cash': return Wallet;
            case 'receivable': return PlusCircle;
            case 'payable':
            case 'loan': return MinusCircle;
            case 'credit': return CreditCard;
            default: return Briefcase;
        }
    };

    const handleEdit = (asset: Asset) => {
        setEditingAsset(asset);
        // Set fixed type to the current asset's type to hide the selector during edit
        setFormFixedType(asset.type as AssetType);
        // Determine mode based on asset type
        const isSimple = ['Cash', 'Bank Deposit', 'saving', 'cash', 'receivable', 'lending', 'other'].includes(asset.type);
        setFormMode(isSimple ? 'simple' : 'default');
        setIsFormOpen(true);
    };

    const handleClose = () => {
        setIsFormOpen(false);
        setEditingAsset(undefined);
    };

    const activeSpace = settings.activeSpace;
    const profileAssets = assets.filter(a => a.spaceId === activeSpace);


    const sections = useMemo(() => {
        const cash = profileAssets.filter(a => classifyAsset(a) === 'cash');
        const investment = profileAssets.filter(a => classifyAsset(a) === 'investment');
        const receivable = profileAssets.filter(a => classifyAsset(a) === 'receivable');
        const lending = profileAssets.filter(a => classifyAsset(a) === 'lending');
        const liabilities = profileAssets.filter(a => classifyAsset(a) === 'liabilities');
        const other = profileAssets.filter(a => classifyAsset(a) === 'other');

        return { cash, investment, receivable, lending, liabilities, other };
    }, [profileAssets]);

    const stats = useMemo(() => {
        const totalCash = sections.cash.filter(a => !a.excludeFromTotal).reduce((acc, c) => acc + c.value, 0);
        const totalInvestment = sections.investment.filter(a => !a.excludeFromTotal).reduce((acc, c) => acc + c.value, 0);
        const totalReceivable = (sections.receivable.filter(a => !a.excludeFromTotal).reduce((acc, c) => acc + c.value, 0)) + 
                                (sections.lending.filter(a => !a.excludeFromTotal).reduce((acc, c) => acc + c.value, 0));
        const totalLiabilities = sections.liabilities.filter(a => !a.excludeFromTotal).reduce((acc, c) => acc + c.value, 0);
        const totalOther = sections.other.filter(a => !a.excludeFromTotal).reduce((acc, c) => acc + c.value, 0);

        const totalEquity = totalCash + totalInvestment + totalReceivable + totalOther;

        return { 
            totalEquity, 
            totalLiabilities, 
            netWorth: totalEquity - totalLiabilities, 
            totalCash, 
            totalInvestment, 
            totalReceivable,
            totalOther
        };
    }, [sections]);

    const handleAddCash = () => {
        setFormMode('simple');
        setFormFixedType('Cash');
        setIsFormOpen(true);
    };

    const handleAddReceivable = () => {
        setFormMode('simple');
        setFormFixedType('receivable');
        setIsFormOpen(true);
    };

    const handleAddLending = () => {
        setFormMode('simple');
        setFormFixedType('lending');
        setIsFormOpen(true);
    };

    const handleAddLiability = () => {
        setFormMode('default');
        setFormFixedType('payable');
        setIsFormOpen(true);
    };

    const handleAddOther = () => {
        setFormMode('simple');
        setFormFixedType('other');
        setIsFormOpen(true);
    };

    const renderAssetList = (title: string, items: Asset[], total: number, onAdd?: () => void) => (
        <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-3">
                    <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wider">{title}</h4>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{items.length}</span>
                </div>
                {onAdd && (
                    <button
                        onClick={onAdd}
                        className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-all"
                        title={t.assets.addItem}
                    >
                        <Plus className="h-4 w-4" />
                    </button>
                )}
            </div>

            <div className="divide-y border rounded-xl bg-card overflow-hidden">
                {items.length === 0 && (
                    <div className="p-8 text-center text-sm text-muted-foreground bg-muted/5">
                        {t.assets.noItems}
                    </div>
                )}
                {items.map((asset) => {
                    const Icon = getIcon(asset.type);
                    return (
                        <div
                            key={asset.id}
                            className="group flex flex-col sm:flex-row sm:items-center justify-between p-4 gap-4 hover:bg-muted/50 transition-colors"
                        >
                            <div className="flex items-center gap-4">
                                <div className="rounded-full bg-secondary/50 p-2.5 text-foreground ring-1 ring-border shrink-0">
                                    <Icon className="h-4 w-4" />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="font-semibold text-sm truncate">{asset.name}</h3>
                                    <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                                        <span className="capitalize">{asset.type.replace('_', ' ')}</span>
                                        {asset.quantity && asset.pricePerUnit && (
                                            <>
                                                <span>•</span>
                                                <span>{asset.quantity} x {formatter.format(asset.pricePerUnit)}</span>
                                            </>
                                        )}
                                        {asset.excludeFromTotal && (
                                            <>
                                                <span>•</span>
                                                <span className="text-orange-500 font-medium">{t.assets.excludedFromTotalBadge}</span>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-6 text-right w-full sm:w-auto pl-12 sm:pl-0">
                                <div>
                                    <div className={`font-medium ${classifyAsset(asset) === 'liabilities' ? 'text-red-600' : 'text-foreground'}`}>
                                        {formatter.format(asset.value)}
                                    </div>
                                </div>
                                <div className="flex items-center gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                                    <button
                                        onClick={() => handleEdit(asset)}
                                        className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-background border border-transparent hover:border-border transition-all"
                                    >
                                        <Pencil className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                        onClick={() => {
                                            if (confirm(`Delete "${asset.name}"? This cannot be undone.`)) {
                                                removeAsset(asset.id);
                                            }
                                        }}
                                        className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-background border border-transparent hover:border-border transition-all"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
            {items.length > 0 && (
                <div className="flex justify-end px-4">
                    <p className="text-xs font-medium text-muted-foreground">
                        {t.assets.total}: <span className="text-foreground ml-1">{formatter.format(total)}</span>
                    </p>
                </div>
            )}
        </div>
    );

    return (
        <div id={mode === 'equity' ? 'assets-equity-page' : 'assets-liability-page'} className="p-4 md:p-6 max-w-5xl mx-auto space-y-8">
            <div className="flex flex-col gap-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">
                            {mode === 'cash' || mode === 'equity' ? t.assets.cashAssets : 
                             mode === 'receivable' ? t.assets.moneyOwed :
                             mode === 'other' ? t.assets.otherAsset :
                             t.assets.liabilities}
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            {mode === 'cash' || mode === 'equity' ? t.assets.cashSubtitle :
                             mode === 'receivable' ? t.assets.moneyOwedSubtitle :
                             mode === 'other' ? t.assets.otherAssetSubtitle :
                             t.assets.liabilitiesSubtitle}
                        </p>
                    </div>
                </div>


                {/* Hero Stats */}
                <div className="grid gap-4 md:grid-cols-2">

                    {mode === 'debt' || mode === 'liability' ? (
                        <div className="rounded-xl border bg-card p-5 shadow-sm">
                            <div className="flex items-center gap-2 text-muted-foreground mb-2">
                                <MinusCircle className="h-4 w-4" />
                                <span className="text-xs font-medium uppercase tracking-wider">{t.assets.totalLiabilities}</span>
                            </div>
                            <div className="text-2xl font-bold text-red-600">
                                {formatter.format(stats.totalLiabilities)}
                            </div>
                        </div>
                    ) : mode === 'receivable' ? (
                        <div className="rounded-xl border bg-card p-5 shadow-sm">
                            <div className="flex items-center gap-2 text-muted-foreground mb-2">
                                <PlusCircle className="h-4 w-4" />
                                <span className="text-xs font-medium uppercase tracking-wider">{t.assets.total} {t.assets.moneyOwed}</span>
                            </div>
                            <div className="text-2xl font-bold text-cyan-600">
                                {formatter.format(stats.totalReceivable)}
                            </div>
                        </div>
                    ) : mode === 'other' ? (
                        <div className="rounded-xl border bg-card p-5 shadow-sm">
                            <div className="flex items-center gap-2 text-muted-foreground mb-2">
                                <Briefcase className="h-4 w-4" />
                                <span className="text-xs font-medium uppercase tracking-wider">{t.assets.total} {t.assets.otherAsset}</span>
                            </div>
                            <div className="text-2xl font-bold text-slate-600">
                                {formatter.format(stats.totalOther)}
                            </div>
                        </div>
                    ) : (
                        <>
                            <div className="rounded-xl border bg-card p-5 shadow-sm">
                                <div className="flex items-center gap-2 text-muted-foreground mb-2">
                                    <TrendingUp className="h-4 w-4" />
                                    <span className="text-xs font-medium uppercase tracking-wider">{t.assets.totalCash}</span>
                                </div>
                                <div className="text-2xl font-bold text-emerald-600">
                                    {formatter.format(stats.totalCash)}
                                </div>
                            </div>
                            <div className="rounded-xl border bg-card/50 p-5 border-dashed flex flex-col justify-center">
                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-muted-foreground">{t.assets.cash}</span>
                                    <span className="font-medium">{formatter.format(stats.totalCash)}</span>
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </div>

            <div className="space-y-10">
                {mode === 'cash' || mode === 'equity' ? (
                    <>
                        {renderAssetList(t.assets.cashEquivalents, sections.cash, stats.totalCash, handleAddCash)}
                    </>
                ) : mode === 'receivable' ? (
                    <>
                        {renderAssetList(t.assets.lendingAccounts, sections.lending, sections.lending.filter(a => !a.excludeFromTotal).reduce((acc, a) => acc + a.value, 0), handleAddLending)}
                        {renderAssetList(t.assets.receivableAccounts, sections.receivable, sections.receivable.filter(a => !a.excludeFromTotal).reduce((acc, a) => acc + a.value, 0), handleAddReceivable)}
                    </>
                ) : mode === 'other' ? (
                    renderAssetList(t.assets.otherAsset, sections.other, stats.totalOther, handleAddOther)
                ) : (
                    renderAssetList(t.assets.debtsPayables, sections.liabilities, stats.totalLiabilities, handleAddLiability)
                )}
            </div>


            {
                isFormOpen && (
                    <AssetForm
                        onClose={handleClose}
                        initialData={editingAsset}
                        group={activeGroup}
                        mode={formMode}
                        fixedType={formFixedType}
                    />
                )
            }
        </div >
    );
}
