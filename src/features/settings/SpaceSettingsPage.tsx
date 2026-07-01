import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../../hooks/useStore';
import { useTranslation } from '../../hooks/useTranslation';
import { useCurrency } from '../../hooks/useCurrency';
import { Target, Tags, Wallet, Trash2, Plus, Settings, Cloud, Users, UserPlus, Check, Copy, AlertTriangle, Database, Briefcase, RotateCcw } from 'lucide-react';
import { CloudSyncSettings } from './CloudSyncSettings';
import { SpaceService } from '../../services/space/SpaceService';
import { cn } from '../../lib/utils';
import type { Space, SpaceMember } from '../../types';
import { auth } from '../../services/firebase/firebaseConfig';
import { DataManagement } from './components/DataManagement';
import { showToast } from '../../hooks/useToast';

// Wrapper Component for the Page
export function SpaceSettingsPage() {
    const { t } = useTranslation();
    const { activeSpace, transactions, assets, budgets, importData, importSpaceData, addTransaction, addAsset, settings, resetSpaceData } = useStore();
    const [activeTab, setActiveTab] = useState<'general' | 'members' | 'categories' | 'automation' | 'cloud' | 'data' | 'all-spaces'>('general');

    // Fetch full space details (for members, ownerId, etc.) if cloud/hybrid
    const currentSpace = activeSpace();
    const [fullSpace, setFullSpace] = useState<Space | null>(null);
    const [loadingSpace, setLoadingSpace] = useState(false);

    useEffect(() => {
        const fetchSpace = async () => {
            // For local spaces, we don't have a Firestore document usually, or we aren't using it for members.
            // But valid cloud spaces should have one.
            if (currentSpace.storageMode === 'cloud') {
                setLoadingSpace(true);
                try {
                    const space = await SpaceService.getInstance().getSpace(currentSpace.id);
                    if (space) setFullSpace(space);
                } catch (err) {
                    console.error("Failed to fetch space details", err);
                } finally {
                    setLoadingSpace(false);
                }
            } else {
                setFullSpace(null);
            }
        };
        fetchSpace();
    }, [currentSpace.id, currentSpace.storageMode]);


    const spaceName = currentSpace.name;

    const tabs = [
        { id: 'general', label: 'General', icon: Settings },
        { id: 'members', label: 'Members', icon: Users },
        { id: 'categories', label: t.settings.categoryManagement, icon: Tags },
        { id: 'cloud', label: 'Cloud & Sync', icon: Cloud },
        { id: 'data', label: 'Data', icon: Database },
        { id: 'all-spaces', label: 'All Spaces', icon: Briefcase },
    ];

    // Determine current user data
    return (
        <div className="container mx-auto p-4 max-w-5xl space-y-8 animate-in fade-in duration-500">
            {/* Header */}
            <div>
                <h1 className="text-3xl font-bold tracking-tight mb-2">{t.settings.spaceSettings}</h1>
                <p className="text-muted-foreground">{t.settings.spaceSettingsDesc}</p>
            </div>

            {/* Space Info Card */}
            <div className="rounded-xl border bg-card p-6 shadow-sm flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xl font-bold">
                        {spaceName.charAt(0)}
                    </div>
                    <div>
                        <h2 className="text-xl font-semibold">{spaceName}</h2>
                        <div className="flex items-center gap-2 mt-1">
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${currentSpace.storageMode === 'cloud' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                                'bg-gray-100 text-gray-700 border-gray-200'
                                }`}>
                                {currentSpace.storageMode ? currentSpace.storageMode.charAt(0).toUpperCase() + currentSpace.storageMode.slice(1) : 'Local'} Profile
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex overflow-x-auto gap-2 pb-2 scrollbar-hide">
                {tabs.map(tab => {
                    const Icon = tab.icon;
                    return (
                        <button
                            key={tab.id}
                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                            onClick={() => setActiveTab(tab.id as any)}
                            className={cn(
                                "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap",
                                activeTab === tab.id
                                    ? "bg-primary text-primary-foreground shadow-sm"
                                    : "bg-card hover:bg-muted text-muted-foreground hover:text-foreground border"
                            )}
                        >
                            <Icon className="w-4 h-4" />
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            <div className="space-y-6">
                {activeTab === 'general' && <SpaceGeneralSettings fullSpace={fullSpace} />}
                {activeTab === 'members' && <SpaceMembersSettings fullSpace={fullSpace} loading={loadingSpace} />}
                {activeTab === 'categories' && <CategoryManagement />}
                {activeTab === 'cloud' && <CloudSyncSettings />}
                {activeTab === 'data' && (
                    <div className="space-y-6">
                        <DataManagement
                            t={t}
                            settings={settings}
                            transactions={transactions}
                            assets={assets}
                            budgets={budgets}
                            importData={importData}
                            importSpaceData={importSpaceData}
                            addTransaction={addTransaction}
                            addAsset={addAsset}
                        />
                        <ResetSpaceData resetSpaceData={resetSpaceData} />
                    </div>
                )}
                {activeTab === 'all-spaces' && <AllSpacesManagement />}
            </div>
        </div>
    );
}

function AllSpacesManagement() {
    const { settings, removeSpace, leaveSpace, activeSpace } = useStore();
    const currentSpace = activeSpace();

    // We can only start a delete/leave; actual logic is in store/service.
    // We rely on store actions which update UI optimistically or reload.

    const handleDelete = async (spaceId: string, name: string) => {
        if (!confirm(`Are you sure you want to delete "${name}" permanently?`)) return;
        try {
            await removeSpace(spaceId);
        } catch (error) {
            console.error(error);
            showToast('error', 'Failed to delete space: ' + (error as Error).message);
        }
    };

    const handleLeave = async (spaceId: string, name: string) => {
        if (!confirm(`Are you sure you want to leave "${name}"?`)) return;
        try {
            await leaveSpace(spaceId);
        } catch (error) {
            console.error(error);
            showToast('error', 'Failed to leave space: ' + (error as Error).message);
        }
    };

    return (
        <div className="space-y-6">
            <div className="rounded-xl border bg-card p-6 shadow-sm">
                <h3 className="font-semibold mb-4 flex items-center gap-2">
                    <Briefcase className="h-4 w-4" />
                    Manage All Spaces
                </h3>
                <div className="space-y-4">
                    {settings.spaces.map(space => (
                        <div key={space.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors">
                            <div className="flex items-center gap-4">
                                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold">
                                    {space.name.charAt(0)}
                                </div>
                                <div>
                                    <h4 className="font-medium flex items-center gap-2">
                                        {space.name}
                                        {space.id === currentSpace.id && <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">Active</span>}
                                    </h4>
                                    <p className="text-xs text-muted-foreground capitalize">{space.storageMode || 'Local'} • {space.role || 'Owner'}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                {/* We can't easily check 'owner' vs 'member' effectively without full space objects if they are cloud 
                                    But 'role' in SpaceReference helps. */}
                                {space.role === 'owner' || space.storageMode === 'local' ? (
                                    <button
                                        onClick={() => handleDelete(space.id, space.name)}
                                        className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-md transition-colors"
                                        title="Delete Space"
                                        disabled={settings.spaces.length <= 1} // Prevent deleting last space
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                ) : (
                                    <button
                                        onClick={() => handleLeave(space.id, space.name)}
                                        className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-md transition-colors"
                                        title="Leave Space"
                                    >
                                        <UserPlus className="w-4 h-4 rotate-45" /> {/* Use generic icon or Leave icon */}
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

// --- Sub-components ---

function SpaceGeneralSettings({ fullSpace }: { fullSpace: Space | null }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { getSpaceSetting, updateSpaceSetting, settings, activeSpace, updateSpace, removeSpace, leaveSpace } = useStore();
    const currency = getSpaceSetting('currency') || settings.currency || 'VND';
    const budgetRules = getSpaceSetting('budgetRules') || { enforceUniqueCategory: true };

    const spaceRef = activeSpace();
    const [newName, setNewName] = useState(spaceRef.name);
    const [deleteConfirm, setDeleteConfirm] = useState('');
    const [showDelete, setShowDelete] = useState(false);
    const [showLeave, setShowLeave] = useState(false);

    const handleRename = async () => {
        if (!newName.trim() || newName === spaceRef.name) return;
        try {
            await updateSpace(spaceRef.id, newName.trim());
            showToast('success', 'Space renamed successfully!');
        } catch (error) {
            console.error('Failed to rename space:', error);
            showToast('error', 'Failed to rename space: ' + (error as Error).message);
        }
    };

    const handleDelete = async () => {
        if (deleteConfirm !== spaceRef.name) return;
        try {
            await removeSpace(spaceRef.id);
            navigate('/dashboard');
        } catch (error) {
            console.error('Failed to delete space:', error);
            showToast('error', 'Failed to delete space: ' + (error as Error).message);
        }
    };

    const handleLeave = async () => {
        if (deleteConfirm !== spaceRef.name) return;
        try {
            await leaveSpace(spaceRef.id);
            navigate('/dashboard');
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } catch (error: any) {
            showToast('error', error.message);
        }
    };

    // Check if owner
    // If local (fullSpace is null), user is owner by default.
    // If cloud, check ownerId.
    const currentUser = auth?.currentUser;
    const isOwner = !fullSpace ? true : (fullSpace.ownerId === currentUser?.uid);

    return (
        <div className="space-y-6">
            {/* Rename Space */}
            <div className="rounded-xl border bg-card p-6 shadow-sm h-fit">
                <h3 className="font-semibold mb-4 flex items-center gap-2">
                    <Settings className="h-4 w-4" />
                    Space Details
                </h3>
                <div className="space-y-4">
                    <div className="space-y-2">
                        <label className="text-sm font-medium">Space Name</label>
                        <div className="flex gap-2">
                            <input
                                type="text"
                                value={newName}
                                onChange={(e) => setNewName(e.target.value)}
                                className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
                            />
                            <button
                                onClick={handleRename}
                                disabled={newName === spaceRef.name}
                                className="px-3 py-2 bg-primary text-primary-foreground rounded-md text-sm disabled:opacity-50"
                            >
                                Save
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <div className="rounded-xl border bg-card p-6 shadow-sm h-fit">
                <h3 className="font-semibold mb-4 flex items-center gap-2">
                    <Settings className="h-4 w-4" />
                    Regional Format
                </h3>
                <div className="space-y-4">
                    <div className="space-y-2">
                        <label className="text-sm font-medium">{t.settings.currency}</label>
                        <select
                            value={currency}
                            onChange={(e) => updateSpaceSetting('currency', e.target.value)}
                            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                        >
                            <option value="USD">USD ($)</option>
                            <option value="EUR">EUR (€)</option>
                            <option value="GBP">GBP (£)</option>
                            <option value="JPY">JPY (¥)</option>
                            <option value="VND">VND (₫)</option>
                            <option value="CNY">CNY (¥)</option>
                            <option value="KRW">KRW (₩)</option>
                        </select>
                        <p className="text-xs text-muted-foreground">Currency used for displaying amounts in this space.</p>
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-medium">Date Format</label>
                        <select
                            value={getSpaceSetting('dateFormat') || ''}
                            onChange={e => updateSpaceSetting('dateFormat', (e.target.value || undefined) as any)}
                            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                        >
                            <option value="">Auto (from language)</option>
                            <option value="DD/MM/YYYY">DD/MM/YYYY — 31/12/2025</option>
                            <option value="MM/DD/YYYY">MM/DD/YYYY — 12/31/2025</option>
                            <option value="YYYY-MM-DD">YYYY-MM-DD — 2025-12-31</option>
                        </select>
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-medium">Number Format</label>
                        <select
                            value={getSpaceSetting('numberFormat') || ''}
                            onChange={e => updateSpaceSetting('numberFormat', (e.target.value || undefined) as any)}
                            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                        >
                            <option value="">Auto (from language)</option>
                            <option value="comma-dot">1,000,000.00 (en-US)</option>
                            <option value="dot-comma">1.000.000,00 (vi-VN)</option>
                        </select>
                    </div>
                </div>
            </div>

            <div className="rounded-xl border bg-card p-6 shadow-sm h-fit">
                <h3 className="font-semibold mb-4 flex items-center gap-2">
                    <Target className="h-4 w-4" />
                    {t.settings.budgetRules}
                </h3>
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <div className="space-y-0.5">
                            <label className="text-sm font-medium">{t.settings.enforceUnique}</label>
                            <p className="text-xs text-muted-foreground">{t.settings.enforceUniqueDesc}</p>
                        </div>
                        <button
                            role="switch"
                            aria-checked={budgetRules.enforceUniqueCategory}
                            onClick={() => updateSpaceSetting('budgetRules', {
                                ...budgetRules,
                                enforceUniqueCategory: !budgetRules.enforceUniqueCategory
                            })}
                            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 ${budgetRules.enforceUniqueCategory ? 'bg-primary' : 'bg-input/20 border-2 border-input'}`}
                        >
                            <span
                                className={`inline-block h-4 w-4 transform rounded-full bg-background transition-transform shadow-sm ${budgetRules.enforceUniqueCategory ? 'translate-x-6' : 'translate-x-1'}`}
                            />
                        </button>
                    </div>
                </div>
            </div>

            <AssetAutomationSettings />

            {/* Danger Zone */}
            <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-6 shadow-sm h-fit">
                <h3 className="font-semibold mb-4 flex items-center gap-2 text-destructive">
                    <AlertTriangle className="h-4 w-4" />
                    Danger Zone
                </h3>

                {!showDelete && !showLeave && (
                    <div>
                        {isOwner ? (
                            <button
                                onClick={() => setShowDelete(true)}
                                className="px-4 py-2 bg-destructive text-destructive-foreground rounded-md text-sm hover:bg-destructive/90"
                            >
                                Delete Space
                            </button>
                        ) : (
                            <button
                                onClick={() => setShowLeave(true)}
                                className="px-4 py-2 bg-destructive text-destructive-foreground rounded-md text-sm hover:bg-destructive/90"
                            >
                                Leave Space
                            </button>
                        )}
                    </div>
                )}

                {(showDelete || showLeave) && (
                    <div className="space-y-4 animate-in fade-in">
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-destructive">
                                {showDelete ? `Delete "${spaceRef.name}" permanently?` : `Leave "${spaceRef.name}"?`}
                            </label>
                            <p className="text-xs text-muted-foreground">
                                This action cannot be undone. Type <strong>{spaceRef.name}</strong> to confirm.
                            </p>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    value={deleteConfirm}
                                    onChange={(e) => setDeleteConfirm(e.target.value)}
                                    className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
                                    placeholder="Type space name to confirm"
                                />
                                {showDelete ? (
                                    <button
                                        onClick={handleDelete}
                                        disabled={deleteConfirm !== spaceRef.name}
                                        className="px-3 py-2 bg-destructive text-destructive-foreground rounded-md text-sm disabled:opacity-50"
                                    >
                                        Delete
                                    </button>
                                ) : (
                                    <button
                                        onClick={handleLeave}
                                        disabled={deleteConfirm !== spaceRef.name}
                                        className="px-3 py-2 bg-destructive text-destructive-foreground rounded-md text-sm disabled:opacity-50"
                                    >
                                        Leave
                                    </button>
                                )}
                                <button
                                    onClick={() => {
                                        setShowDelete(false);
                                        setShowLeave(false);
                                        setDeleteConfirm('');
                                    }}
                                    className="px-3 py-2 bg-secondary text-secondary-foreground rounded-md text-sm"
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

function SpaceMembersSettings({ fullSpace, loading }: { fullSpace: Space | null, loading: boolean }) {


    const { activeSpace, settings, updateSettings } = useStore();
    const spaceRef = activeSpace();

    // Construct display members
    // If loading, show skeleton? Or just 'Loading...'
    // If fullSpace exists, use its members.
    // If not text (local), use current user as placeholder

    const currentUser = auth?.currentUser;
    const placeholderMember: SpaceMember = {
        userId: currentUser?.uid || 'local',
        displayName: currentUser?.displayName || 'You',
        email: currentUser?.email || '',
        role: 'owner',
        joinedAt: new Date().toISOString()
    };

    const members = fullSpace?.members || [placeholderMember];
    const isCloudSync = spaceRef.storageMode === 'cloud' || settings.storageMode === 'cloud';

    // Invite State
    const [isGeneratingInvite, setIsGeneratingInvite] = useState(false);
    const [inviteLink, setInviteLink] = useState('');
    const [copied, setCopied] = useState(false);
    const [error, setError] = useState<string | null>(null);


    const handleGenerateInvite = async () => {
        setIsGeneratingInvite(true);
        setError(null);
        try {
            const service = SpaceService.getInstance();

            // Ensure hybrid/cloud mode is enabled for this space so invited users can see it
            if (!spaceRef.storageMode || spaceRef.storageMode === 'local') {
                const spaces = settings.spaces;
                const updatedSpaces = spaces.map(s =>
                    s.id === spaceRef.id
                        ? { ...s, storageMode: 'cloud' as const }
                        : s
                );
                updateSettings({ spaces: updatedSpaces });
            }

            await service.ensureSpaceInFirestore(spaceRef.id, spaceRef.name);
            const invite = await service.generateInvite(spaceRef.id);
            const link = await service.getInviteLink(invite.code, spaceRef.id);
            setInviteLink(link);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } catch (err: any) {
            setError(err.message || 'Failed to generate invite');
        } finally {
            setIsGeneratingInvite(false);
        }
    };

    const copyLink = () => {
        navigator.clipboard.writeText(inviteLink);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div className="space-y-6">
            <div className="rounded-xl border bg-card p-6 shadow-sm h-fit">
                <h3 className="font-semibold mb-4 flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    Space Members
                </h3>

                {loading ? (
                    <div className="p-8 text-center text-muted-foreground">
                        Loading members...
                    </div>
                ) : (
                    <div className="divide-y rounded-md border">
                        {members.length > 0 ? members.map(member => (
                            <div key={member.userId} className="flex items-center justify-between p-4">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium">
                                        {member.displayName?.charAt(0) || 'U'}
                                    </div>
                                    <div>
                                        <p className="font-medium">{member.displayName} {member.userId === fullSpace?.ownerId && '(Owner)'}</p>
                                        <p className="text-xs text-muted-foreground">{member.email}</p>
                                    </div>
                                </div>
                                <span className="text-xs px-2 py-1 rounded-full bg-secondary text-secondary-foreground capitalize">
                                    {member.role || 'Member'}
                                </span>
                            </div>
                        )) : (
                            <div className="p-4 text-center text-muted-foreground text-sm">
                                No members found.
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Invite Section */}
            <div className="rounded-xl border bg-card p-6 shadow-sm h-fit">
                <h3 className="font-semibold mb-4 flex items-center gap-2">
                    <UserPlus className="h-4 w-4" />
                    Invite Members
                </h3>

                {!isCloudSync && !fullSpace ? (
                    <div className="p-4 bg-muted rounded-lg flex items-center gap-3">
                        <Cloud className="w-5 h-5 text-muted-foreground" />
                        <div className="flex-1">
                            <p className="text-sm font-medium">Cloud Sync Required</p>
                            <p className="text-xs text-muted-foreground">Enable Cloud Sync in the "Cloud & Sync" tab to invite members.</p>
                        </div>
                    </div>
                ) : (
                    <div className="space-y-4">
                        <p className="text-sm text-muted-foreground">
                            Generate a link to invite family members to this space.
                        </p>

                        {!inviteLink ? (
                            <button
                                onClick={handleGenerateInvite}
                                disabled={isGeneratingInvite}
                                className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm hover:bg-primary/90 disabled:opacity-50"
                            >
                                {isGeneratingInvite ? 'Generating...' : 'Generate Invite Link'}
                            </button>
                        ) : (
                            <div className="space-y-2">
                                <div className="flex items-center gap-2 p-2 rounded-md bg-muted border">
                                    <code className="text-sm flex-1 truncate">{inviteLink}</code>
                                    <button onClick={copyLink} className="p-2 hover:bg-accent rounded-md">
                                        {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                                    </button>
                                </div>
                                <p className="text-xs text-muted-foreground">Link expires in 3 days.</p>
                                <button
                                    onClick={() => setInviteLink('')}
                                    className="text-xs text-primary hover:underline"
                                >
                                    Generate New Link
                                </button>
                            </div>
                        )}
                        {error && <p className="text-sm text-destructive">{error}</p>}
                    </div>
                )}
            </div>
        </div>
    );
}


function CategoryManagement() {
    const { t } = useTranslation();
    const { getSpaceSetting, updateSpaceSetting, settings } = useStore();
    const [newExpense, setNewExpense] = useState('');
    const [newIncome, setNewIncome] = useState('');
    const [newInvestment, setNewInvestment] = useState('');

    const categories = getSpaceSetting('categories') || settings.categories || { income: [], expense: [], investment: [] };

    const addCategory = (type: 'expense' | 'income' | 'investment', value: string, setter: (v: string) => void) => {
        if (!value.trim()) return;
        const currentList = categories[type] || [];
        if (currentList.includes(value.trim())) return;

        updateSpaceSetting('categories', {
            ...categories,
            [type]: [...currentList, value.trim()]
        });
        setter('');
    };

    const removeCategory = (type: 'expense' | 'income' | 'investment', value: string) => {
        const currentList = categories[type] || [];
        updateSpaceSetting('categories', {
            ...categories,
            [type]: currentList.filter((c: string) => c !== value)
        });
    };

    return (
        <div className="rounded-xl border bg-card p-6 shadow-sm">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
                <Tags className="h-4 w-4" />
                {t.settings.categoryManagement}
            </h3>
            <div className="grid md:grid-cols-3 gap-8">
                {/* Expense Categories */}
                <div className="space-y-4">
                    <label className="text-sm font-medium">{t.settings.expenseCategories}</label>
                    <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2">
                        {(categories.expense || []).map((cat: string) => (
                            <div key={cat} className="flex items-center justify-between p-2 rounded-md bg-muted/50 group">
                                <span className="text-sm">{cat}</span>
                                <button
                                    onClick={() => removeCategory('expense', cat)}
                                    className="text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            </div>
                        ))}
                    </div>
                    <div className="flex gap-2">
                        <input
                            type="text"
                            placeholder={t.settings.newExpenseCategory}
                            value={newExpense}
                            onChange={(e) => setNewExpense(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && addCategory('expense', newExpense, setNewExpense)}
                            className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                        <button
                            onClick={() => addCategory('expense', newExpense, setNewExpense)}
                            className="p-2 rounded-md bg-primary text-primary-foreground hover:bg-primary/90"
                        >
                            <Plus className="h-4 w-4" />
                        </button>
                    </div>
                </div>

                {/* Income Categories */}
                <div className="space-y-4">
                    <label className="text-sm font-medium">{t.settings.incomeCategories}</label>
                    <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2">
                        {(categories.income || []).map((cat: string) => (
                            <div key={cat} className="flex items-center justify-between p-2 rounded-md bg-muted/50 group">
                                <span className="text-sm">{cat}</span>
                                <button
                                    onClick={() => removeCategory('income', cat)}
                                    className="text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            </div>
                        ))}
                    </div>
                    <div className="flex gap-2">
                        <input
                            type="text"
                            placeholder={t.settings.newIncomeCategory}
                            value={newIncome}
                            onChange={(e) => setNewIncome(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && addCategory('income', newIncome, setNewIncome)}
                            className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                        <button
                            onClick={() => addCategory('income', newIncome, setNewIncome)}
                            className="p-2 rounded-md bg-primary text-primary-foreground hover:bg-primary/90"
                        >
                            <Plus className="h-4 w-4" />
                        </button>
                    </div>
                </div>

                {/* Investment Categories */}
                <div className="space-y-4">
                    <label className="text-sm font-medium">Investment Types</label>
                    <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2">
                        {(categories.investment || []).map((cat: string) => (
                            <div key={cat} className="flex items-center justify-between p-2 rounded-md bg-muted/50 group">
                                <span className="text-sm">{cat}</span>
                                <button
                                    onClick={() => removeCategory('investment', cat)}
                                    className="text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            </div>
                        ))}
                    </div>
                    <div className="flex gap-2">
                        <input
                            type="text"
                            placeholder="New type..."
                            value={newInvestment}
                            onChange={(e) => setNewInvestment(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && addCategory('investment', newInvestment, setNewInvestment)}
                            className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                        <button
                            onClick={() => addCategory('investment', newInvestment, setNewInvestment)}
                            className="p-2 rounded-md bg-primary text-primary-foreground hover:bg-primary/90"
                        >
                            <Plus className="h-4 w-4" />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

function AssetAutomationSettings() {
    const { format: formatCurrency } = useCurrency();
    const { getSpaceSetting, updateSpaceSetting, settings, assets } = useStore();
    const spaceAutomation = getSpaceSetting('assetAutomation');

    // Default to enabled if not set
    const isEnabled = spaceAutomation?.enabled ?? true;
    const targetWalletId = spaceAutomation?.targetWalletId || '';

    // Filter for cash wallets in the CURRENT SPACE
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cashWallets = assets.filter((a: any) =>
        a.spaceId === settings.activeSpace &&
        (a.bucket === 'cash' || ['cash', 'saving', 'bank'].includes(a.type.toLowerCase()))
    );

    const toggleEnabled = () => {
        updateSpaceSetting('assetAutomation', {
            ...spaceAutomation,
            enabled: !isEnabled,
            targetWalletId: targetWalletId
        });
    };

    const handleWalletChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        updateSpaceSetting('assetAutomation', {
            enabled: isEnabled,
            targetWalletId: e.target.value
        });
    };

    return (
        <div className="rounded-xl border bg-card p-6 shadow-sm h-fit">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
                <Wallet className="h-4 w-4" />
                Automated Asset Calculation
            </h3>
            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                        <label className="text-sm font-medium">Enable Automation</label>
                        <p className="text-xs text-muted-foreground">
                            Automatically update wallet balance when adding/editing transactions.
                        </p>
                    </div>
                    <button
                        role="switch"
                        aria-checked={isEnabled}
                        onClick={toggleEnabled}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 ${isEnabled ? 'bg-primary' : 'bg-input/20 border-2 border-input'}`}
                    >
                        <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-background transition-transform shadow-sm ${isEnabled ? 'translate-x-6' : 'translate-x-1'}`}
                        />
                    </button>
                </div>

                {isEnabled && (
                    <div className="space-y-2 animate-in fade-in slide-in-from-top-2">
                        <label className="text-sm font-medium">Default Cash Wallet</label>
                        <select
                            value={targetWalletId}
                            onChange={handleWalletChange}
                            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                        >
                            <option value="" disabled>Select a wallet...</option>
                            {cashWallets.map((wallet: any) => (
                                <option key={wallet.id} value={wallet.id}>
                                    {wallet.name} ({formatCurrency(wallet.value)})
                                </option>
                            ))}
                        </select>
                        {cashWallets.length === 0 && (
                            <p className="text-xs text-destructive">
                                No cash wallets found in this space. Please create a Cash/Bank asset first.
                            </p>
                        )}
                        <p className="text-xs text-muted-foreground">
                            Transactions will affect this wallet's balance unless disabled.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}

function ResetSpaceData({ resetSpaceData }: { resetSpaceData: (spaceId: string) => Promise<void> }) {
    const { activeSpace } = useStore();
    const spaceRef = activeSpace();
    const [confirm, setConfirm] = useState('');
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);

    const handleReset = async () => {
        if (confirm !== spaceRef.name) return;
        setLoading(true);
        try {
            await resetSpaceData(spaceRef.id);
            showToast('success', `All data in "${spaceRef.name}" has been cleared.`);
            setOpen(false);
            setConfirm('');
        } catch {
            showToast('error', 'Failed to reset space data.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-6 shadow-sm">
            <h3 className="font-semibold mb-1 flex items-center gap-2 text-destructive">
                <RotateCcw className="h-4 w-4" />
                Reset Space Data
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
                Permanently delete all transactions, assets, budgets, and reminders in this space. The space itself is kept.
            </p>

            {!open ? (
                <button
                    onClick={() => setOpen(true)}
                    className="px-4 py-2 bg-destructive text-destructive-foreground rounded-md text-sm hover:bg-destructive/90"
                >
                    Reset Space Data
                </button>
            ) : (
                <div className="space-y-3">
                    <p className="text-sm text-muted-foreground">
                        Type <strong>{spaceRef.name}</strong> to confirm.
                    </p>
                    <input
                        type="text"
                        value={confirm}
                        onChange={e => setConfirm(e.target.value)}
                        placeholder="Space name"
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    />
                    <div className="flex gap-2">
                        <button
                            onClick={handleReset}
                            disabled={confirm !== spaceRef.name || loading}
                            className="px-4 py-2 bg-destructive text-destructive-foreground rounded-md text-sm disabled:opacity-50 hover:bg-destructive/90"
                        >
                            {loading ? 'Resetting…' : 'Confirm Reset'}
                        </button>
                        <button
                            onClick={() => { setOpen(false); setConfirm(''); }}
                            className="px-4 py-2 bg-secondary text-secondary-foreground rounded-md text-sm"
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
