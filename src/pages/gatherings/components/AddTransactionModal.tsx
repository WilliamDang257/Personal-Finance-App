import React, { useState, useEffect } from 'react';
import type { Gathering, GatheringTransaction, GatheringSplitMode } from '../../../types';
import { useStore } from '../../../hooks/useStore';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../../components/ui/Dialog';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Label } from '../../../components/ui/Label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/Select';
import { Checkbox } from '../../../components/ui/Checkbox';
import { Textarea } from '../../../components/ui/Textarea';
import { nanoid } from 'nanoid';
import { Plus } from 'lucide-react';
import { showToast } from '../../../hooks/useToast';
import { cn } from '../../../lib/utils';

interface AddTransactionModalProps {
    isOpen: boolean;
    onClose: () => void;
    gathering: Gathering;
    editingTransaction?: GatheringTransaction;
}

export function AddTransactionModal({ isOpen, onClose, gathering, editingTransaction }: AddTransactionModalProps) {
    const { addGatheringTransaction, updateGatheringTransaction } = useStore();
    
    const [title, setTitle] = useState('');
    const [amount, setAmount] = useState<string>('');
    const [paidBy, setPaidBy] = useState('');
    const [sharedBy, setSharedBy] = useState<string[]>([]);
    const [splitMode, setSplitMode] = useState<GatheringSplitMode>('equal');
    const [customShares, setCustomShares] = useState<Record<string, number>>({});
    const [currency, setCurrency] = useState(gathering.currency);
    const [note, setNote] = useState('');
    const [newMemberName, setNewMemberName] = useState('');
    const { updateGathering } = useStore();

    useEffect(() => {
        if (editingTransaction) {
            setTitle(editingTransaction.title);
            setAmount(editingTransaction.amount.toString());
            setPaidBy(editingTransaction.paidBy);
            setSharedBy(editingTransaction.sharedBy);
            setSplitMode(editingTransaction.splitMode);
            setCustomShares(editingTransaction.customShares || {});
            setCurrency(editingTransaction.currency || gathering.currency);
            setNote(editingTransaction.note || '');
        } else {
            setTitle('');
            setAmount('');
            setPaidBy(gathering.members[0]?.name || '');
            setSharedBy(gathering.members.map(m => m.name));
            setSplitMode('equal');
            setCustomShares({});
            setCurrency(gathering.currency);
            setNote('');
        }
        setNewMemberName('');
    }, [editingTransaction, isOpen, gathering]);

    const handleToggleSharer = (name: string) => {
        setSharedBy(prev => 
            prev.includes(name) ? prev.filter(n => n !== name) : [...prev, name]
        );
    };

    const handleCustomShareChange = (name: string, value: string) => {
        const numValue = parseFloat(value) || 0;
        setCustomShares(prev => ({ ...prev, [name]: numValue }));
    };

    const handleAddMember = () => {
        const name = newMemberName.trim();
        if (!name) return;
        if (gathering.members.some(m => m.name.toLowerCase() === name.toLowerCase())) {
            showToast('error', 'Member already exists', 3000);
            return;
        }

        const updatedGathering = {
            ...gathering,
            members: [...gathering.members, { name }]
        };
        updateGathering(updatedGathering);
        setSharedBy(prev => [...prev, name]);
        setNewMemberName('');
        showToast('success', `Added ${name} to members`, 2000);
    };

    const totalShared = Object.values(customShares).reduce((a, b) => a + b, 0);
    const numAmount = parseFloat(amount) || 0;
    const diff = numAmount - totalShared;
    const percentTotal = Object.values(customShares).reduce((a, b) => a + b, 0);
    const percentDiff = 100 - percentTotal;

    const formatAmount = (val: string) => {
        if (!val) return '';
        const [int, dec] = val.split('.');
        const formattedInt = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        return dec !== undefined ? `${formattedInt}.${dec}` : formattedInt;
    };

    const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const raw = e.target.value.replace(/,/g, '');
        if (/^\d*\.?\d*$/.test(raw)) {
            setAmount(raw);
        }
    };

    const validate = () => {
        if (!title) return 'Title is required';
        const numAmount = parseFloat(amount);
        if (isNaN(numAmount) || numAmount <= 0) return 'Amount must be greater than 0';
        if (!paidBy) return 'Payer is required';
        if (sharedBy.length === 0) return 'At least one person must share the expense';

        if (splitMode === 'custom_amount') {
            const totalShared = Object.values(customShares).reduce((a, b) => a + b, 0);
            if (Math.abs(totalShared - numAmount) > 0.01) {
                return `Total shares (${totalShared}) must equal transaction amount (${numAmount})`;
            }
        }

        if (splitMode === 'custom_percentage') {
            const totalPercent = Object.values(customShares).reduce((a, b) => a + b, 0);
            if (Math.abs(totalPercent - 100) > 0.01) {
                return 'Total percentage must equal 100%';
            }
        }

        return null;
    };

    const handleSubmit = () => {
        const error = validate();
        if (error) {
            showToast('error', error, 4000);
            return;
        }

        const transaction: GatheringTransaction = {
            id: editingTransaction?.id || nanoid(),
            title,
            amount: parseFloat(amount),
            currency,
            paidBy,
            sharedBy,
            splitMode,
            customShares: splitMode === 'equal' ? undefined : customShares,
            date: new Date().toISOString(),
            note: note.trim() || undefined
        };

        if (editingTransaction) {
            updateGatheringTransaction(gathering.id, transaction);
        } else {
            addGatheringTransaction(gathering.id, transaction);
        }

        onClose();
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto p-6">
                <DialogHeader>
                    <DialogTitle>{editingTransaction ? 'Edit Transaction' : 'Add New Transaction'}</DialogTitle>
                    <DialogDescription>
                        Track an expense shared by the group.
                    </DialogDescription>
                </DialogHeader>

                <div className="grid gap-6 py-4">
                    <div className="grid gap-4">
                        <div className="grid gap-2">
                            <Label htmlFor="title">Title</Label>
                            <Input 
                                id="title" 
                                value={title} 
                                onChange={(e) => setTitle(e.target.value)} 
                                placeholder="Dinner, Uber, etc." 
                                className="border-pink-200 focus:border-pink-500 focus:ring-pink-500 dark:border-pink-900/30"
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="amount">Amount</Label>
                            <div className="flex gap-2 items-center">
                                <div className="w-[80px]">
                                    <div className="flex h-10 w-full items-center justify-center rounded-md border border-pink-100 bg-pink-50/50 px-3 py-2 text-sm font-bold text-pink-700 dark:border-pink-900/30 dark:bg-pink-900/20 dark:text-pink-400">
                                        {gathering.currency}
                                    </div>
                                </div>
                                <div className="flex-1 min-w-0">
                                    <Input 
                                        id="amount" 
                                        type="text" 
                                        inputMode="decimal"
                                        value={formatAmount(amount)} 
                                        onChange={handleAmountChange} 
                                        placeholder="0.00"
                                        className="w-full border-pink-200 focus:border-pink-500 focus:ring-pink-500 dark:border-pink-900/30 font-semibold" 
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="note">Note (Optional)</Label>
                        <Textarea 
                            id="note"
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            placeholder="Add details about this transaction..."
                            className="min-h-[80px] border-pink-200 focus:border-pink-500 focus:ring-pink-500 dark:border-pink-900/30"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="grid gap-2">
                            <Label htmlFor="paidBy">Paid By</Label>
                            <Select value={paidBy} onValueChange={setPaidBy}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Who paid?" />
                                </SelectTrigger>
                                <SelectContent>
                                    {gathering.members.map(m => (
                                        <SelectItem key={m.name} value={m.name}>{m.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="splitMode">Split Mode</Label>
                            <Select value={splitMode} onValueChange={(v: any) => setSplitMode(v)}>
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="equal">Equal Split</SelectItem>
                                    <SelectItem value="custom_amount">Custom Amount</SelectItem>
                                    <SelectItem value="custom_percentage">Custom Percentage</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <Label>Shared By</Label>
                            {splitMode === 'custom_amount' && numAmount > 0 && (
                                <div className={cn(
                                    "text-xs font-medium px-2 py-1 rounded-full",
                                    Math.abs(diff) < 0.01 ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400"
                                )}>
                                    {Math.abs(diff) < 0.01 ? 'Total matches amount' : `Remaining: ${diff.toLocaleString()} ${currency}`}
                                </div>
                            )}
                            {splitMode === 'custom_percentage' && (
                                <div className={cn(
                                    "text-xs font-medium px-2 py-1 rounded-full",
                                    Math.abs(percentDiff) < 0.01 ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400"
                                )}>
                                    {Math.abs(percentDiff) < 0.01 ? '100% reached' : `Remaining: ${percentDiff.toFixed(1)}%`}
                                </div>
                            )}
                        </div>
                        
                        <div className="flex gap-2 mb-4">
                            <Input 
                                value={newMemberName}
                                onChange={(e) => setNewMemberName(e.target.value)}
                                placeholder="Add new person..."
                                className="flex-1 h-9 border-pink-200 focus:border-pink-500 focus:ring-pink-500 dark:border-pink-900/30"
                                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddMember())}
                            />
                            <Button 
                                type="button" 
                                variant="outline" 
                                size="sm" 
                                className="h-9 gap-1 border-pink-200 hover:bg-pink-50"
                                onClick={handleAddMember}
                            >
                                <Plus className="w-4 h-4" />
                                Add
                            </Button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {gathering.members.map(member => (
                                <div 
                                    key={member.name} 
                                    className={cn(
                                        "flex items-center justify-between p-3 rounded-lg border transition-colors",
                                        sharedBy.includes(member.name) ? "bg-pink-50/50 border-pink-100 dark:bg-pink-900/10 dark:border-pink-900/30" : "bg-card border-transparent"
                                    )}
                                >
                                    <div className="flex items-center gap-3">
                                        <Checkbox 
                                            id={`share-${member.name}`} 
                                            checked={sharedBy.includes(member.name)}
                                            onCheckedChange={() => handleToggleSharer(member.name)}
                                        />
                                        <Label htmlFor={`share-${member.name}`} className="cursor-pointer font-medium">{member.name}</Label>
                                    </div>
                                    
                                    {sharedBy.includes(member.name) && splitMode !== 'equal' && (
                                        <div className="flex items-center gap-2 max-w-[120px]">
                                            <Input
                                                type={splitMode === 'custom_amount' ? "text" : "number"}
                                                inputMode="decimal"
                                                className="h-8 text-right border-pink-100 focus:border-pink-500 focus:ring-pink-500 dark:border-pink-900/30"
                                                value={splitMode === 'custom_amount' ? formatAmount((customShares[member.name] || 0).toString()) : (customShares[member.name] || '')}
                                                onChange={(e) => {
                                                    const val = splitMode === 'custom_amount' ? e.target.value.replace(/,/g, '') : e.target.value;
                                                    if (/^\d*\.?\d*$/.test(val)) {
                                                        handleCustomShareChange(member.name, val);
                                                    }
                                                }}
                                                placeholder={splitMode === 'custom_percentage' ? '%' : '0'}
                                            />
                                            {splitMode === 'custom_percentage' && <span className="text-xs text-muted-foreground font-bold">%</span>}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                <DialogFooter>
                    <Button variant="outline" onClick={onClose}>Cancel</Button>
                    <Button onClick={handleSubmit} className="bg-pink-600 hover:bg-pink-700">
                        {editingTransaction ? 'Update' : 'Add'} Transaction
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
