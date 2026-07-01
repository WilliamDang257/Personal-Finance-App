import { useState } from 'react';
import { useStore } from '../../hooks/useStore';
import { useTranslation } from '../../hooks/useTranslation';
import { Plus, Users, Calendar, ChevronRight, Trash2, Archive, ArchiveRestore } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '../../components/ui/Card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../components/ui/Dialog';
import { Input } from '../../components/ui/Input';
import { Label } from '../../components/ui/Label';
import { Textarea } from '../../components/ui/Textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/Select';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { nanoid } from 'nanoid';
import { Badge } from '../../components/ui/Badge';
import { cn } from '../../lib/utils';
import { AuthService } from '../../services/auth/authService';

export function GatheringsPage() {
    useTranslation();
    const navigate = useNavigate();
    const { gatherings, addGathering, removeGathering, updateGathering, settings, activeSpace } = useStore();
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [showArchived, setShowArchived] = useState(false);
    const [newGathering, setNewGathering] = useState({
        name: '',
        description: '',
        currency: 'VND' // Default to VND as requested
    });

    const handleCreate = () => {
        if (!newGathering.name) return;

        const space = activeSpace();
        if (!space) return;

        const authService = AuthService.getInstance();
        const userName = authService.getUserDisplayName() || 'Me';

        const gathering = {
            id: nanoid(),
            name: newGathering.name,
            description: newGathering.description,
            date: new Date().toISOString(),
            currency: newGathering.currency,
            members: [{ name: userName }], // Start with current user
            transactions: [],
            status: 'open' as const,
            spaceId: space.id
        };

        addGathering(gathering);
        setIsCreateModalOpen(false);
        setNewGathering({ name: '', description: '', currency: settings.currency || 'VND' });
        navigate(`/gatherings/${gathering.id}`);
    };

    return (
        <div className="space-y-6 p-6 pb-24 md:pb-6 animate-in fade-in duration-500">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Gatherings</h1>
                    <p className="text-muted-foreground">Manage group expenses and share payments.</p>
                </div>
                <div className="flex items-center gap-3">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowArchived(!showArchived)}
                        className={cn(
                            "gap-2",
                            showArchived && "bg-pink-50 border-pink-200 text-pink-600 dark:bg-pink-900/20"
                        )}
                    >
                        <Calendar className="h-4 w-4" />
                        {showArchived ? 'Hide Archived' : 'Show Archived'}
                    </Button>
                    <Button 
                        className="bg-pink-600 hover:bg-pink-700 text-white"
                        onClick={() => setIsCreateModalOpen(true)}
                    >
                        <Plus className="mr-2 h-4 w-4" />
                        New Gathering
                    </Button>
                </div>
                <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
                    <DialogContent className="sm:max-w-[425px] p-6"> {/* Added p-6 for padding */}
                        <DialogHeader>
                            <DialogTitle>Create New Gathering</DialogTitle>
                            <DialogDescription>
                                Set up a new group event to track shared expenses.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">
                            <div className="grid gap-2">
                                <Label htmlFor="name">Name</Label>
                                <Input
                                    id="name"
                                    placeholder="e.g. Weekend Trip, Dinner Party"
                                    className="border-pink-200 focus:border-pink-500 focus:ring-pink-500 dark:border-pink-900/30"
                                    value={newGathering.name}
                                    onChange={(e) => setNewGathering({ ...newGathering, name: e.target.value })}
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="description">Description (Optional)</Label>
                                <Textarea
                                    id="description"
                                    placeholder="What is this gathering for?"
                                    className="border-pink-200 focus:border-pink-500 focus:ring-pink-500 dark:border-pink-900/30"
                                    value={newGathering.description}
                                    onChange={(e) => setNewGathering({ ...newGathering, description: e.target.value })}
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="currency">Currency</Label>
                                <Select
                                    value={newGathering.currency}
                                    onValueChange={(v: string) => setNewGathering({ ...newGathering, currency: v })}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select currency" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="USD">USD ($)</SelectItem>
                                        <SelectItem value="EUR">EUR (€)</SelectItem>
                                        <SelectItem value="VND">VND (₫)</SelectItem>
                                        <SelectItem value="GBP">GBP (£)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                        <DialogFooter>
                            <Button variant="outline" onClick={() => setIsCreateModalOpen(false)}>Cancel</Button>
                            <Button onClick={handleCreate} disabled={!newGathering.name} className="bg-pink-600 hover:bg-pink-700">
                                Create Gathering
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>

            {gatherings.length === 0 ? (
                <div className="flex min-h-[400px] flex-col items-center justify-center rounded-lg border border-dashed text-center">
                    <div className="flex h-20 w-20 items-center justify-center rounded-full bg-pink-100 dark:bg-pink-900/20">
                        <Users className="h-10 w-10 text-pink-600 dark:text-pink-400" />
                    </div>
                    <h2 className="mt-6 text-xl font-semibold">No Gatherings yet</h2>
                    <p className="mt-2 max-w-sm text-muted-foreground">
                        Create a gathering to start tracking shared expenses with your friends or colleagues.
                    </p>
                    <Button onClick={() => setIsCreateModalOpen(true)} className="mt-6 bg-pink-600 hover:bg-pink-700">
                        <Plus className="mr-2 h-4 w-4" />
                        Create your first gathering
                    </Button>
                </div>
            ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {gatherings
                        .filter(g => showArchived ? true : g.status !== 'archived')
                        .map((gathering) => (
                        <Card 
                            key={gathering.id} 
                            className={cn(
                                "group cursor-pointer transition-all hover:shadow-md border-l-4",
                                gathering.status === 'settled' ? "border-l-emerald-500" : "border-l-pink-500",
                                gathering.status === 'archived' && "opacity-60 grayscale-[0.5]"
                            )}
                            onClick={() => navigate(`/gatherings/${gathering.id}`)}
                        >
                            <CardHeader className="flex flex-row items-start justify-between pb-2 space-y-0">
                                <div className="space-y-1">
                                    <CardTitle className="text-lg leading-none">{gathering.name}</CardTitle>
                                    <CardDescription className="flex items-center text-xs">
                                        <Calendar className="mr-1 h-3 w-3" />
                                        {format(new Date(gathering.date), 'MMM d, yyyy')}
                                    </CardDescription>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Badge 
                                        variant={gathering.status === 'settled' ? 'success' : 'outline'}
                                        className={cn(
                                            gathering.status === 'archived' && "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400"
                                        )}
                                    >
                                        {gathering.status === 'settled' ? 'Settled' : gathering.status === 'archived' ? 'Archived' : 'Open'}
                                    </Badge>
                                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                                        <Button 
                                            variant="ghost" 
                                            size="icon" 
                                            className="h-8 w-8 text-muted-foreground/60 hover:text-pink-600 hover:bg-pink-50 dark:hover:bg-pink-900/20"
                                            onClick={() => {
                                                const newStatus = gathering.status === 'archived' ? 'open' : 'archived';
                                                updateGathering({ ...gathering, status: newStatus });
                                            }}
                                            title={gathering.status === 'archived' ? 'Unarchive' : 'Archive'}
                                        >
                                            {gathering.status === 'archived' ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
                                        </Button>
                                        <Button 
                                            variant="ghost" 
                                            size="icon" 
                                            className="h-8 w-8 text-muted-foreground/60 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                                            onClick={() => {
                                                if (confirm('Are you sure you want to delete this gathering? All transactions will be lost.')) {
                                                    removeGathering(gathering.id);
                                                }
                                            }}
                                            title="Delete"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                            </div>
                        </CardHeader>
                            <CardContent>
                                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                                    <div className="flex items-center gap-1">
                                        <Users className="h-4 w-4" />
                                        {gathering.members.length} members
                                    </div>
                                    <div className="flex items-center gap-1">
                                        <span className="font-medium text-foreground">
                                            {gathering.transactions.length}
                                        </span>
                                        transactions
                                    </div>
                                </div>
                            </CardContent>
                            <CardFooter className="pt-0">
                                <div className="flex w-full items-center justify-between">
                                    <span className="text-sm font-medium">
                                        Total: {gathering.currency} {gathering.transactions.reduce((acc, tr) => acc + tr.amount, 0).toLocaleString()}
                                    </span>
                                    <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1" />
                                </div>
                            </CardFooter>
                        </Card>
                    ))}
                </div>
            )}
        </div>
    );
}

export default GatheringsPage;
