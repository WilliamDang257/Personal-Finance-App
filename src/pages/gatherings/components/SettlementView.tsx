import type { Gathering } from '../../../types';
import { SettlementService } from '../../../services/gathering/SettlementService';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { Badge } from '../../../components/ui/Badge';

interface SettlementViewProps {
    gathering: Gathering;
}

export function SettlementView({ gathering }: SettlementViewProps) {
    const isSettled = gathering.status === 'settled';
    const settlements = isSettled 
        ? (gathering.settlementSnapshot || []) 
        : SettlementService.simplifyDebts(gathering);

    const balances = SettlementService.calculateBalances(gathering);

    if (settlements.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center p-8 text-center bg-muted/30 rounded-xl border border-dashed">
                <CheckCircle2 className="h-10 w-10 text-emerald-500 mb-2" />
                <h4 className="font-semibold text-lg">Everyone is even!</h4>
                <p className="text-sm text-muted-foreground">No pending payments needed.</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-3">
                    <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Balances</h4>
                    <div className="space-y-2">
                        {Object.entries(balances).sort((a, b) => b[1] - a[1]).map(([name, balance]) => (
                            <div key={name} className="flex items-center justify-between p-3 rounded-lg bg-card border">
                                <span className="font-medium">{name}</span>
                                <span className={balance >= 0 ? "text-emerald-600 font-bold" : "text-rose-600 font-bold"}>
                                    {balance > 0 ? '+' : ''}{balance.toLocaleString()} {gathering.currency}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="space-y-3">
                    <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
                        {isSettled ? 'Settlement History' : 'Suggested Payments'}
                    </h4>
                    <div className="space-y-2">
                        {settlements.map((s, i) => (
                            <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-pink-50 dark:bg-pink-900/10 border border-pink-100 dark:border-pink-900/20">
                                <div className="flex-1 text-sm font-medium">{s.from}</div>
                                <div className="flex flex-col items-center px-2">
                                    <span className="text-[10px] uppercase text-muted-foreground">pays</span>
                                    <ArrowRight className="h-4 w-4 text-pink-500" />
                                </div>
                                <div className="flex-1 text-sm font-medium text-right">{s.to}</div>
                                <div className="ml-4 pl-4 border-l border-pink-200 dark:border-pink-800">
                                    <Badge className="bg-pink-600 hover:bg-pink-600 font-mono">
                                        {s.amount.toLocaleString()} {gathering.currency}
                                    </Badge>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {isSettled && (
                <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-900/10 border border-emerald-100 dark:border-emerald-900/20 text-emerald-700 dark:text-emerald-400 flex items-center gap-3">
                    <CheckCircle2 className="h-5 w-5" />
                    <span className="text-sm font-medium">This gathering has been settled and is now read-only.</span>
                </div>
            )}
        </div>
    );
}
