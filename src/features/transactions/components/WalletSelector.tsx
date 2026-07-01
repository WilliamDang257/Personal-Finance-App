import { Wallet } from 'lucide-react';
import type { Asset, TransactionType } from '../../../types';
import { useCurrency } from '../../../hooks/useCurrency';

interface WalletSelectorProps {
    // Data
    cashWallets: Asset[];
    receivableWallets: Asset[];
    payableWallets: Asset[];
    allWallets: Asset[];
    currency: string;
    type: TransactionType;
    isLending: boolean;
    isDebt: boolean;

    // State
    targetWalletId: string;
    sourceWalletId: string;
    destinationWalletId: string;

    // Handlers
    onTargetChange: (id: string) => void;
    onSourceChange: (id: string) => void;
    onDestinationChange: (id: string) => void;
}

export function WalletSelector({
    cashWallets,
    receivableWallets,
    payableWallets,
    allWallets,
    type,
    isLending,
    isDebt,
    targetWalletId,
    sourceWalletId,
    destinationWalletId,
    onTargetChange,
    onSourceChange,
    onDestinationChange
}: WalletSelectorProps) {
    const { format: formatCurrency } = useCurrency();
    
    if (allWallets.length === 0) return null;

    return (
        <div className="space-y-4">
            <div className="space-y-2">
                <label className="text-sm font-medium flex items-center gap-1">
                    <Wallet className="h-3.5 w-3.5" />
                    Target Account
                </label>
                <select
                    value={targetWalletId}
                    onChange={(e) => onTargetChange(e.target.value)}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                >
                    <option value="">No account (manual tracking)</option>

                    {cashWallets.length > 0 && (
                        <optgroup label="Cash Wallets">
                            {cashWallets.map(wallet => (
                                <option key={wallet.id} value={wallet.id}>
                                    {wallet.name} ({formatCurrency(wallet.value)})
                                </option>
                            ))}
                        </optgroup>
                    )}

                    {receivableWallets.length > 0 && (
                        <optgroup label="Lending (Receivable)">
                            {receivableWallets.map(wallet => (
                                <option key={wallet.id} value={wallet.id}>
                                    {wallet.name} ({formatCurrency(wallet.value)})
                                </option>
                            ))}
                        </optgroup>
                    )}

                    {payableWallets.length > 0 && (
                        <optgroup label="Debt (Payable)">
                            {payableWallets.map(wallet => (
                                <option key={wallet.id} value={wallet.id}>
                                    {wallet.name} ({formatCurrency(wallet.value)})
                                </option>
                            ))}
                        </optgroup>
                    )}
                </select>
            </div>

            {/* Secondary Wallet for Lending (Source) */}
            {isLending && type === 'expense' && (
                <div className="space-y-2 pl-4 border-l-2 border-muted">
                    <label className="text-sm font-medium flex items-center gap-1">
                        <Wallet className="h-3.5 w-3.5 text-muted-foreground" />
                        Paid From (Cash Wallet)
                    </label>
                    <select
                        value={sourceWalletId}
                        onChange={(e) => onSourceChange(e.target.value)}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                        <option value="">None</option>
                        {cashWallets.map(wallet => (
                            <option key={wallet.id} value={wallet.id}>
                                {wallet.name} ({formatCurrency(wallet.value)})
                            </option>
                        ))}
                    </select>
                    <p className="text-xs text-muted-foreground">
                        Amount will be deducted from this wallet
                    </p>
                </div>
            )}

            {/* Secondary Wallet for Collection (Destination) */}
            {isLending && type === 'income' && (
                <div className="space-y-2 pl-4 border-l-2 border-muted">
                    <label className="text-sm font-medium flex items-center gap-1">
                        <Wallet className="h-3.5 w-3.5 text-muted-foreground" />
                        Deposited To (Cash Wallet)
                    </label>
                    <select
                        value={destinationWalletId}
                        onChange={(e) => onDestinationChange(e.target.value)}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                        <option value="">None</option>
                        {cashWallets.map(wallet => (
                            <option key={wallet.id} value={wallet.id}>
                                {wallet.name} ({formatCurrency(wallet.value)})
                            </option>
                        ))}
                    </select>
                    <p className="text-xs text-muted-foreground">
                        Amount will be added to this wallet
                    </p>
                </div>
            )}

            {/* Secondary Wallet for Debt (Destination) */}
            {isDebt && type === 'income' && (
                <div className="space-y-2 pl-4 border-l-2 border-muted">
                    <label className="text-sm font-medium flex items-center gap-1">
                        <Wallet className="h-3.5 w-3.5 text-muted-foreground" />
                        Deposited To (Cash Wallet)
                    </label>
                    <select
                        value={destinationWalletId}
                        onChange={(e) => onDestinationChange(e.target.value)}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                        <option value="">None</option>
                        {cashWallets.map(wallet => (
                            <option key={wallet.id} value={wallet.id}>
                                {wallet.name} ({formatCurrency(wallet.value)})
                            </option>
                        ))}
                    </select>
                    <p className="text-xs text-muted-foreground">
                        Amount will be added to this wallet
                    </p>
                </div>
            )}

            {/* Secondary Wallet for Repayment (Source) */}
            {isDebt && type === 'expense' && (
                <div className="space-y-2 pl-4 border-l-2 border-muted">
                    <label className="text-sm font-medium flex items-center gap-1">
                        <Wallet className="h-3.5 w-3.5 text-muted-foreground" />
                        Paid From (Cash Wallet)
                    </label>
                    <select
                        value={sourceWalletId}
                        onChange={(e) => onSourceChange(e.target.value)}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                        <option value="">None</option>
                        {cashWallets.map(wallet => (
                            <option key={wallet.id} value={wallet.id}>
                                {wallet.name} ({formatCurrency(wallet.value)})
                            </option>
                        ))}
                    </select>
                    <p className="text-xs text-muted-foreground">
                        Amount will be deducted from this wallet
                    </p>
                </div>
            )}
        </div>
    );
}
