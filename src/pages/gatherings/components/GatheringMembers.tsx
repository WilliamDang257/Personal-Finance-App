import { useState } from 'react';
import type { Gathering } from '../../../types';
import { useStore } from '../../../hooks/useStore';
import { Plus, User, X } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { showToast } from '../../../hooks/useToast';
import { Badge } from '../../../components/ui/Badge';

interface GatheringMembersProps {
    gathering: Gathering;
}

export function GatheringMembers({ gathering }: GatheringMembersProps) {
    const { updateGathering } = useStore();
    const [newName, setNewName] = useState('');

    const addMember = () => {
        if (!newName.trim()) return;
        
        const exists = gathering.members.some(m => m.name.toLowerCase() === newName.trim().toLowerCase());
        if (exists) {
            showToast('error', 'Member name must be unique within a gathering.', 3000);
            return;
        }

        const updatedMembers = [...gathering.members, { name: newName.trim() }];
        updateGathering({ ...gathering, members: updatedMembers });
        setNewName('');
    };

    const removeMember = (name: string) => {
        // Check if member is in any transaction (R1.6)
        const isReferenced = gathering.transactions.some(tx => 
            tx.paidBy === name || tx.sharedBy.includes(name)
        );

        if (isReferenced) {
            showToast('error', 'Cannot remove member who is part of a transaction.', 4000);
            return;
        }

        const updatedMembers = gathering.members.filter(m => m.name !== name);
        updateGathering({ ...gathering, members: updatedMembers });
    };

    const isSettled = gathering.status === 'settled';

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold flex items-center gap-2">
                    <User className="h-5 w-5 text-pink-500" />
                    Members ({gathering.members.length})
                </h3>
            </div>

            {!isSettled && (
                <div className="flex gap-2">
                    <Input
                        placeholder="Add member name..."
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && addMember()}
                        className="max-w-[200px] border-pink-200 focus:border-pink-500 focus:ring-pink-500 dark:border-pink-900/30"
                    />
                    <Button size="icon" onClick={addMember} disabled={!newName.trim()}>
                        <Plus className="h-4 w-4" />
                    </Button>
                </div>
            )}

            <div className="flex flex-wrap gap-2">
                {gathering.members.map((member) => (
                    <Badge 
                        key={member.name} 
                        variant="secondary" 
                        className="pl-3 pr-2 py-1 gap-2 text-sm bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400"
                    >
                        {member.name}
                        {!isSettled && (
                            <button 
                                onClick={() => removeMember(member.name)}
                                className="hover:text-pink-900 dark:hover:text-pink-200 transition-colors"
                            >
                                <X className="h-3 w-3" />
                            </button>
                        )}
                    </Badge>
                ))}
            </div>
        </div>
    );
}
