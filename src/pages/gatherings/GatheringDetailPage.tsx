import { useParams, useNavigate } from 'react-router-dom';
import { useStore } from '../../hooks/useStore';
import { ArrowLeft, CheckCircle2, Users, Receipt, PieChart } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/Tabs';
import { GatheringMembers } from './components/GatheringMembers';
import { GatheringTransactions } from './components/GatheringTransactions';
import { SettlementView } from './components/SettlementView';
import { SettlementService } from '../../services/gathering/SettlementService';
import { Badge } from '../../components/ui/Badge';
import { format } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';

export function GatheringDetailPage() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { gatherings, setGatheringStatus } = useStore();
    const gathering = gatherings.find(g => g.id === id);

    if (!gathering) {
        return (
            <div className="flex flex-col items-center justify-center p-12">
                <h2 className="text-xl font-semibold">Gathering not found</h2>
                <Button variant="ghost" onClick={() => navigate('/gatherings')} className="mt-4">
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Back to Gatherings
                </Button>
            </div>
        );
    }

    const isSettled = gathering.status === 'settled';

    const handleSettle = () => {
        if (confirm('Are you sure you want to settle this gathering? This will make it read-only and save the current payment plan.')) {
            const settlements = SettlementService.simplifyDebts(gathering);
            setGatheringStatus(gathering.id, 'settled', settlements);
        }
    };

    const totalSpent = gathering.transactions.reduce((acc, t) => acc + t.amount, 0);

    return (
        <div className="space-y-6 p-6 pb-24 md:pb-6 animate-in slide-in-from-right duration-500">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" onClick={() => navigate('/gatherings')}>
                        <ArrowLeft className="h-4 w-4" />
                    </Button>
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="text-2xl font-bold tracking-tight">{gathering.name}</h1>
                            <Badge variant={isSettled ? 'success' : 'outline'}>
                                {isSettled ? 'Settled' : 'Open'}
                            </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                            {format(new Date(gathering.date), 'MMMM d, yyyy')} • {gathering.description || 'No description'}
                        </p>
                    </div>
                </div>

                {!isSettled && (
                    <Button 
                        onClick={handleSettle} 
                        className="bg-emerald-600 hover:bg-emerald-700 text-white"
                        disabled={gathering.transactions.length === 0}
                    >
                        <CheckCircle2 className="mr-2 h-4 w-4" />
                        Settle Gathering
                    </Button>
                )}
            </div>

            <div className="grid gap-6 lg:grid-cols-4">
                <Card className="lg:col-span-1 border-pink-100 dark:border-pink-900/20 bg-pink-50/30 dark:bg-pink-900/5">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Total Expenses</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-bold text-pink-600">
                            {totalSpent.toLocaleString()} {gathering.currency}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                            Spread across {gathering.members.length} members
                        </p>
                    </CardContent>
                </Card>

                <div className="lg:col-span-3">
                    <Tabs defaultValue="transactions" className="w-full">
                        <TabsList className="grid w-full grid-cols-3 mb-6">
                            <TabsTrigger value="transactions" className="gap-2">
                                <Receipt className="h-4 w-4" />
                                Transactions
                            </TabsTrigger>
                            <TabsTrigger value="settlement" className="gap-2">
                                <PieChart className="h-4 w-4" />
                                Settlement
                            </TabsTrigger>
                            <TabsTrigger value="members" className="gap-2">
                                <Users className="h-4 w-4" />
                                Members
                            </TabsTrigger>
                        </TabsList>

                        <TabsContent value="transactions" className="space-y-4">
                            <GatheringTransactions gathering={gathering} />
                        </TabsContent>

                        <TabsContent value="settlement" className="space-y-4">
                            <SettlementView gathering={gathering} />
                        </TabsContent>

                        <TabsContent value="members" className="space-y-4">
                            <GatheringMembers gathering={gathering} />
                        </TabsContent>
                    </Tabs>
                </div>
            </div>
        </div>
    );
}

export default GatheringDetailPage;
