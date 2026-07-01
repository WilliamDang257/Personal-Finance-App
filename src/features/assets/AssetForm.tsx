import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useStore } from '../../hooks/useStore';
import { useTranslation } from '../../hooks/useTranslation';
import { showToast } from '../../hooks/useToast';
import type { Asset, AssetType } from '../../types';
import { X, Loader2 } from 'lucide-react';
import stocksData from '../../data/stocks.json';
import { dnseService } from '../../services/stocks/DnseService';
import { goldPriceService, GOLD_TYPES } from '../../services/stocks/GoldPriceService';

interface StockEntry { symbol: string; name: string; exchange: string; link: string; }
const allStocks = stocksData as StockEntry[];

interface AssetFormProps {
    onClose: () => void;
    initialData?: Asset;
    suggestedType?: AssetType;
    group: 'equity' | 'liabilities';
    mode?: 'simple' | 'default';
    fixedType?: AssetType;
    /** When true, renders form content only (no backdrop/card wrapper). Used when parent provides its own modal shell. */
    inlineMode?: boolean;
}

export function AssetForm({ onClose, initialData, suggestedType, group, mode = 'default', fixedType, inlineMode }: AssetFormProps) {
    const { t } = useTranslation();
    const { addAsset, updateAsset, settings } = useStore();

    // Initialize state directly from props
    const [name, setName] = useState(initialData?.name || '');
    const [description, setDescription] = useState(initialData?.description || '');

    const [type, setType] = useState<AssetType>(
        fixedType || (initialData?.type) || suggestedType || (group === 'equity' ? 'Cash' : 'payable')
    );

    const computedInitialValue = (() => {
        if (initialData?.quantity && initialData?.pricePerUnit) {
            return (initialData.quantity * initialData.pricePerUnit).toString();
        }
        return initialData?.value?.toString() || '';
    })();

    const [value, setValue] = useState(computedInitialValue);
    const [displayValue, setDisplayValue] = useState(''); // Formatted display for simple forms
    const [quantity, setQuantity] = useState(initialData?.quantity?.toString() || '');
    const [pricePerUnit, _setPricePerUnit] = useState(initialData?.pricePerUnit?.toString() || '');
    const [cafefUrl, setCafefUrl] = useState(initialData?.cafefUrl || '');
    const [dnseSymbol, setDnseSymbol] = useState(initialData?.dnseSymbol || '');
    const [goldType, setGoldType] = useState(initialData?.goldType || '');
    const [isFetchingPrice, setIsFetchingPrice] = useState(false);
    const [excludeFromTotal, setExcludeFromTotal] = useState(initialData?.excludeFromTotal || false);

    // Stock autocomplete
    const [showDropdown, setShowDropdown] = useState(false);
    const [searchQuery, setSearchQuery] = useState(initialData?.name || '');
    const dropdownRef = useRef<HTMLDivElement>(null);

    const isStockType = type === 'Stock' || type === 'Fund certificate';
    const isGoldType = type === 'Gold' || type.toLowerCase().includes('gold') || type.toLowerCase().includes('vàng');

    const searchResults = useMemo(() => {
        if (!searchQuery || !isStockType) return [];
        const q = searchQuery.toUpperCase();
        const results: StockEntry[] = [];
        // Symbol prefix matches first
        for (const s of allStocks) {
            if (s.symbol.startsWith(q)) results.push(s);
            if (results.length >= 8) break;
        }
        // Then name contains
        if (results.length < 8) {
            const qLower = searchQuery.toLowerCase();
            for (const s of allStocks) {
                if (!s.symbol.startsWith(q) && s.name.toLowerCase().includes(qLower)) {
                    results.push(s);
                    if (results.length >= 8) break;
                }
            }
        }
        return results;
    }, [searchQuery, isStockType]);

    // Close dropdown on outside click
    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
                setShowDropdown(false);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    const handleSelectStock = async (stock: StockEntry) => {
        setName(stock.symbol);
        setSearchQuery(stock.symbol);
        setDnseSymbol(stock.symbol);
        setCafefUrl(stock.link);
        setShowDropdown(false);

        setIsFetchingPrice(true);
        let price: number | null = null;

        try {
            // Try DNSE first if credentials are configured
            const apiKey = settings.dnse?.apiKey;
            const apiSecret = settings.dnse?.apiSecret;
            if (apiKey && apiSecret) {
                try {
                    price = await dnseService.getPrice(stock.symbol, apiKey, apiSecret);
                } catch {
                    // fall through to CafeF
                }
            }

            // Fallback: fetch from CafeF using the URL we already have from stocks.json
            if (price === null || price <= 0) {
                const { stockPriceService } = await import('../../services/stocks/StockPriceService');
                const priceData = await stockPriceService.fetchPrice(stock.link, stock.symbol);
                price = priceData.price;
            }

            if (price && price > 0) {
                _setPricePerUnit(price.toString());
                if (quantity) {
                    const total = parseFloat(quantity) * price;
                    if (!isNaN(total)) setValue(total.toFixed(2));
                }
            }
        } catch (e) {
            console.error('Price fetch failed:', e);
        } finally {
            setIsFetchingPrice(false);
        }
    };

    const handleGoldSelect = async (goldCode: string) => {
        const goldType = GOLD_TYPES.find(t => t.code === goldCode);
        if (!goldType) return;

        setName(goldType.name);
        setSearchQuery(goldType.name);
        setGoldType(goldCode);
        setIsFetchingPrice(true);

        try {
            const priceData = await goldPriceService.fetchPrice(goldCode);
            // Convert to price per "chỉ" (1 chỉ = 1/10 lượng/tael)
            // API usually returns price per tael/lượng in millions or direct VND
            // We'll normalize this based on the service's output
            const pricePerChiVND = (priceData.buyPrice / 10) * (priceData.buyPrice < 1000 ? 1_000_000 : 1);
            
            _setPricePerUnit(pricePerChiVND.toString());
            if (quantity) {
                const total = parseFloat(quantity) * pricePerChiVND;
                if (!isNaN(total)) setValue(total.toFixed(2));
            }
        } catch (e) {
            console.error('Gold price fetch failed:', e);
        } finally {
            setIsFetchingPrice(false);
        }
    };

    // Determine if form should be simple based on the SELECTED type or forced mode
    const isSimpleForm = useMemo(() => {
        if (mode === 'simple') return true;

        const complexTypes = ['Stock', 'Bond', 'Fund certificate', 'Gold', 'Crypto', 'Business', 'investment'];
        return !complexTypes.includes(type);
    }, [type, mode]);


    const formatter = new Intl.NumberFormat(
        settings.language === 'vi' ? 'vi-VN' : settings.language === 'ko' ? 'ko-KR' : 'en-US',
        { style: 'currency', currency: settings.currency || 'VND', maximumFractionDigits: 0 }
    );

    // Format number with thousand separators
    const formatNumber = useCallback((value: string): string => {
        if (!value) return '';
        const num = value.replace(/[^\d]/g, ''); // Remove non-digits
        if (!num) return '';
        return parseInt(num).toLocaleString('en-US'); // Format with commas
    }, []);

    // Auto-calculate total value when quantity or pricePerUnit changes
    const handleQuantityChange = (newQuantity: string) => {
        setQuantity(newQuantity);
        if (!isSimpleForm && newQuantity && pricePerUnit) {
            const total = parseFloat(newQuantity) * parseFloat(pricePerUnit);
            if (!isNaN(total)) {
                setValue(total.toFixed(2));
            }
        }
    };

    // Handle value input with live formatting (for simple forms)
    const handleValueChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const input = e.target.value;

        if (isSimpleForm) {
            // Simple form: format with thousand separators
            const numericValue = input.replace(/[^\d]/g, '');
            setValue(numericValue);
            setDisplayValue(formatNumber(numericValue));
        } else {
            // Complex form: allow decimal input (read-only anyway)
            setValue(input);
        }
    };

    // Initialize displayValue when value or isSimpleForm changes
    // Format initial values
    // Initialize displayValue when value or isSimpleForm changes
    useEffect(() => {
        if (isSimpleForm && value) {
            setDisplayValue(formatNumber(value));
        }
    }, [value, isSimpleForm, formatNumber]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const isStockOrGold = type === 'Stock' || type === 'Gold';
        if (!name || (!isStockOrGold && !value)) return;

        const targetSpaceId = initialData ? initialData.spaceId : settings.activeSpace;
        
        let bucket: 'cash' | 'investment' | 'receivable' | 'payable' | 'other' = 'other';
        if (['payable', 'loan', 'credit'].includes(type)) {
            bucket = 'payable';
        } else if (['receivable', 'lending'].includes(type)) {
            bucket = 'receivable';
        } else if ((settings.categories?.investment || []).includes(type) || type === 'investment' || 
                   ['Stock', 'Bond', 'Fund certificate', 'Gold', 'Crypto', 'Business'].includes(type)) {
            bucket = 'investment';
        } else if (['Cash', 'Bank Deposit', 'saving', 'cash', 'Tiền mặt', 'Tiền gửi ngân hàng', 'Tiết kiệm'].includes(type)) {
            bucket = 'cash';
        }

        let purchasesList = initialData?.purchases || [];
        const currentQty = isStockOrGold ? (initialData?.quantity || 0) : (quantity ? parseFloat(quantity) : 0);
        const finalValue = isStockOrGold ? (initialData?.value || 0) : (value ? parseFloat(value) : 0);

        let finalCafefUrl = cafefUrl || undefined;
        let finalDnseSymbol = dnseSymbol.trim().toUpperCase() || undefined;
        let finalName = name;

        if (type === 'Stock') {
            const cleanSymbol = name.trim().toUpperCase();
            const stockMatch = allStocks.find(s => s.symbol === cleanSymbol);
            if (stockMatch) {
                finalCafefUrl = stockMatch.link;
                finalDnseSymbol = stockMatch.symbol;
                finalName = stockMatch.symbol;
            }
        }

        const assetData: Asset = {
            id: initialData ? initialData.id : crypto.randomUUID(),
            name: finalName,
            type,
            value: finalValue,
            quantity: currentQty,
            pricePerUnit: pricePerUnit ? parseFloat(pricePerUnit) : undefined,
            spaceId: targetSpaceId,
            bucket,
            lastUpdated: new Date().toISOString(),
            cafefUrl: finalCafefUrl,
            dnseSymbol: finalDnseSymbol,
            goldType: goldType || undefined,
            goldCity: type === 'Gold' ? 'Hà Nội' : undefined,
            description: description || undefined,
            excludeFromTotal,
            purchases: purchasesList.length > 0 ? purchasesList : undefined,
        };

        if (initialData) {
            // Editing an existing asset — just update it
            updateAsset(assetData);
        } else {
            // Adding a new asset — check for merge candidates
            // Gold assets should NOT be merged (different providers have different prices)
            const allAssets = useStore.getState().assets;
            const existingAsset = type !== 'Gold'
                ? allAssets.find(a =>
                    a.name.toLowerCase() === name.toLowerCase() &&
                    a.type === type &&
                    a.spaceId === targetSpaceId
                )
                : undefined;

            if (existingAsset && existingAsset.quantity != null && assetData.quantity != null) {
                // Merge: add quantities together, keep the latest price
                const mergedQuantity = existingAsset.quantity + assetData.quantity;
                const mergedPrice = assetData.pricePerUnit ?? existingAsset.pricePerUnit;
                const mergedValue = mergedPrice ? mergedQuantity * mergedPrice : existingAsset.value + assetData.value;
                const mergedPurchases = [
                    ...(existingAsset.purchases || []),
                    ...(assetData.purchases || [])
                ];

                updateAsset({
                    ...existingAsset,
                    quantity: mergedQuantity,
                    pricePerUnit: mergedPrice,
                    value: mergedValue,
                    lastUpdated: new Date().toISOString(),
                    cafefUrl: assetData.cafefUrl || existingAsset.cafefUrl,
                    dnseSymbol: assetData.dnseSymbol || existingAsset.dnseSymbol,
                    description: assetData.description || existingAsset.description,
                    purchases: mergedPurchases.length > 0 ? mergedPurchases : undefined,
                });
                showToast('success', `Merged with existing ${name} — new total: ${mergedQuantity} units`, 4000);
            } else {
                addAsset(assetData);
            }
        }
        onClose();
    };

    return (
        <div className={inlineMode ? '' : 'fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm'}>
            <div className={inlineMode ? 'p-6 pt-2' : 'w-full max-w-md rounded-xl border bg-card p-6 shadow-lg sm:w-[450px]'}>
                {!inlineMode && (
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-semibold">{initialData ? 'Edit Asset' : `Add ${fixedType || (group === 'equity' ? 'Asset' : 'Liability')}`}</h3>
                        <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
                            <X className="h-5 w-5" />
                        </button>
                    </div>
                )}
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <label className="text-sm font-medium">{isSimpleForm ? 'Source Name' : 'Asset Symbol/Name'}</label>
                        </div>

                        {isStockType ? (
                            <div className="relative" ref={dropdownRef}>
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={e => {
                                        setSearchQuery(e.target.value);
                                        setName(e.target.value.toUpperCase());
                                        setShowDropdown(true);
                                    }}
                                    onFocus={() => setShowDropdown(true)}
                                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring font-mono uppercase"
                                    placeholder="Type symbol, e.g. HPG"
                                    required
                                    autoComplete="off"
                                />
                                {showDropdown && searchResults.length > 0 && (
                                    <ul className="absolute z-50 mt-1 w-full rounded-md border border-border bg-card shadow-lg overflow-hidden">
                                        {searchResults.map(stock => (
                                            <li key={stock.symbol}>
                                                <button
                                                    type="button"
                                                    onMouseDown={() => handleSelectStock(stock)}
                                                    className="w-full text-left px-3 py-2 hover:bg-muted flex items-center justify-between gap-2"
                                                >
                                                    <span className="font-mono font-semibold text-sm">{stock.symbol}</span>
                                                    <span className="text-xs text-muted-foreground truncate flex-1 text-right">{stock.name}</span>
                                                    <span className="text-xs bg-muted px-1 rounded shrink-0">{stock.exchange}</span>
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        ) : isGoldType ? (
                            <select
                                value={goldType || ''}
                                onChange={(e) => handleGoldSelect(e.target.value)}
                                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                                required
                            >
                                <option value="" disabled>Select gold type...</option>
                                {GOLD_TYPES.map(t => (
                                    <option key={t.code} value={t.code}>{t.name} ({t.brand})</option>
                                ))}
                            </select>
                        ) : (
                            <input
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                                placeholder="e.g., Bank Name"
                                required
                            />
                        )}
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-medium">Description <span className="text-muted-foreground font-normal">(Optional)</span></label>
                        <textarea
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                            placeholder="Add details about this asset..."
                            rows={2}
                        />
                    </div>

                    {!fixedType && (
                        <div className="space-y-2">
                            <label className="text-sm font-medium">Type</label>
                            <select
                                value={type}
                                onChange={(e) => setType(e.target.value as AssetType)}
                                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                            >
                                {group === 'equity' ? (
                                    (settings.categories?.investment || []).map((cat: string) => (
                                        <option key={cat} value={cat}>{cat}</option>
                                    ))
                                ) : (
                                    <optgroup label="Liabilities">
                                        <option value="payable">Payable</option>
                                        <option value="loan">Loan</option>
                                        <option value="credit">Credit Card</option>
                                    </optgroup>
                                )}
                            </select>
                        </div>
                    )}



                    {isStockType || isGoldType ? (
                        <div className="text-sm text-muted-foreground bg-blue-50 dark:bg-blue-950/20 p-4 rounded-md border border-blue-200 dark:border-blue-800 space-y-2">
                            <p className="font-semibold text-blue-700 dark:text-blue-400 flex items-center gap-1.5">
                                {isStockType ? '📈 Stock Tracking' : '🪙 Gold Tracking'}
                            </p>
                            <p className="text-xs leading-relaxed">
                                This asset will be tracked by logging buy/sell events. Click **Add Asset** to create it, then log transactions via the **Purchases** list on the Investments page.
                            </p>
                        </div>
                    ) : (
                        <>
                            {!isSimpleForm && (
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium">Quantity</label>
                                        <input
                                            type="number"
                                            value={quantity}
                                            onChange={(e) => handleQuantityChange(e.target.value)}
                                            disabled={!!(initialData?.purchases && initialData.purchases.length > 0)}
                                            className={`w-full rounded-md border border-input px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring ${
                                                !!(initialData?.purchases && initialData.purchases.length > 0)
                                                    ? 'bg-muted cursor-not-allowed text-muted-foreground font-medium'
                                                    : 'bg-background'
                                            }`}
                                            placeholder="0"
                                            step="any"
                                        />
                                        {!!(initialData?.purchases && initialData.purchases.length > 0) && (
                                            <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-1 leading-tight">
                                                Quantity is computed from purchases. Manage them on the Investments page.
                                            </p>
                                        )}
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium">Avg Price per Unit</label>
                                        <div className={`w-full rounded-md border border-input px-3 py-2 text-sm font-medium flex items-center gap-2 ${isFetchingPrice ? 'bg-background' : 'bg-muted'}`}>
                                            {isFetchingPrice
                                                ? <><Loader2 className="h-3 w-3 animate-spin text-blue-500" /><span className="text-muted-foreground">Fetching price…</span></>
                                                : pricePerUnit ? formatter.format(parseFloat(pricePerUnit)) : formatter.format(0)
                                            }
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            {isStockType ? 'Auto-fetched from market when you pick a symbol' : isGoldType ? 'Auto-fetched from vang.today' : 'Price per share/unit'}
                                        </p>
                                    </div>
                                </div>
                            )}

                            <div className="space-y-2">
                                <label className="text-sm font-medium">
                                    {!isSimpleForm ? 'Total Value (Auto-calculated)' : 'Value'}
                                    {!isSimpleForm && <span className="text-xs text-muted-foreground ml-2">= Quantity × Price</span>}
                                </label>
                                {!isSimpleForm ? (
                                    // Read-only formatted display for complex assets
                                    <div className="w-full rounded-md border border-input bg-muted px-3 py-2 text-sm font-semibold text-foreground">
                                        {value ? formatter.format(parseFloat(value)) : formatter.format(0)}
                                    </div>
                                ) : (
                                    // Editable formatted input for simple assets
                                    <input
                                        type="text"
                                        value={displayValue}
                                        onChange={handleValueChange}
                                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring font-semibold"
                                        placeholder="0"
                                        required
                                    />
                                )}
                                {!isSimpleForm && (
                                    <p className="text-xs text-muted-foreground">
                                        This field is automatically calculated from quantity and price per unit
                                    </p>
                                )}
                            </div>
                        </>
                    )}
                    <div className="flex items-start space-x-3 space-y-0 rounded-md border p-4 bg-muted/20">
                        <input
                            type="checkbox"
                            id="excludeFromTotal"
                            checked={excludeFromTotal}
                            onChange={(e) => setExcludeFromTotal(e.target.checked)}
                            className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary mt-1"
                        />
                        <div className="space-y-1 leading-none">
                            <label
                                htmlFor="excludeFromTotal"
                                className="text-sm font-medium leading-none cursor-pointer"
                            >
                                {t.assets.excludeFromTotal}
                            </label>
                            <p className="text-xs text-muted-foreground">
                                {t.assets.excludeFromTotalTooltip}
                            </p>
                        </div>
                    </div>
                    <button
                        type="submit"
                        className="w-full rounded-md bg-primary py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                    >
                        {initialData ? 'Update Asset' : `Add ${fixedType || (group === 'equity' ? 'Asset' : 'Liability')}`}
                    </button>
                </form>
            </div>
        </div>
    );
}
