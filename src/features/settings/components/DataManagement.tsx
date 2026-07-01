import { useRef, useState } from 'react';
import { Download, Upload, FileSpreadsheet } from 'lucide-react';
import { useStore } from '../../../hooks/useStore';
import type { AppSettings, Transaction, Asset, Budget, MonthlySummary, ChatMessage, InvestmentLog, Reminder, Gathering } from '../../../types';
import { showToast } from '../../../hooks/useToast';

interface DataManagementProps {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    t: any;
    settings: AppSettings;
    transactions: Transaction[];
    assets: Asset[];
    budgets: Budget[];
    importData: (data: { transactions: Transaction[], assets: Asset[], budgets: Budget[], settings: AppSettings, monthlySummaries: MonthlySummary[], chatMessages: ChatMessage[], investmentLogs: InvestmentLog[], reminders: Reminder[], gatherings: Gathering[] }) => void;
    importSpaceData: (spaceId: string, data?: { transactions: Transaction[], assets: Asset[], budgets: Budget[], monthlySummaries: MonthlySummary[], chatMessages: ChatMessage[], investmentLogs: InvestmentLog[], reminders: Reminder[], gatherings: Gathering[] }) => void;
    addTransaction: (t: Transaction) => void;
    addAsset: (a: Asset) => void;
}

export function DataManagement({ t, settings, transactions, assets, budgets, importData, importSpaceData }: DataManagementProps) {
    const [importStatus, setImportStatus] = useState<string>('');

    const fileInputRef = useRef<HTMLInputElement>(null);


    const handleExport = () => {
        // Filter data by active space
        const activeSpaceId = settings.activeSpace;
        const activeSpaceName = settings.spaces.find(s => s.id === activeSpaceId)?.name || activeSpaceId;
        const filteredTransactions = transactions.filter(t => t.spaceId === activeSpaceId);
        const filteredAssets = assets.filter(a => a.spaceId === activeSpaceId);
        const filteredBudgets = budgets.filter(b => b.spaceId === activeSpaceId);
        const allSummaries = useStore.getState().monthlySummaries;
        const allMessages = useStore.getState().chatMessages;
        const filteredSummaries = allSummaries.filter(s => s.spaceId === activeSpaceId);
        const filteredMessages = allMessages.filter(m => m.spaceId === activeSpaceId);

        const data = {
            transactions: filteredTransactions,
            assets: filteredAssets,
            budgets: filteredBudgets,
            settings,
            monthlySummaries: filteredSummaries,
            chatMessages: filteredMessages,
            investmentLogs: useStore.getState().investmentLogs.filter(l => l.spaceId === activeSpaceId),
            reminders: useStore.getState().reminders.filter(r => r.spaceId === activeSpaceId),
            gatherings: useStore.getState().gatherings.filter(g => g.spaceId === activeSpaceId),
            exportDate: new Date().toISOString(),
            version: '1.0',
            spaceId: activeSpaceId,
            spaceName: activeSpaceName
        };
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `finance_backup_${activeSpaceName}_${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const handleExcelExport = async () => {
        const XLSX = await import('xlsx');
        const workbook = XLSX.utils.book_new();

        // Filter data by active space
        const activeSpaceId = settings.activeSpace;
        const activeSpaceName = settings.spaces.find(s => s.id === activeSpaceId)?.name || activeSpaceId;
        const filteredTransactions = transactions.filter(t => t.spaceId === activeSpaceId);
        const filteredAssets = assets.filter(a => a.spaceId === activeSpaceId);
        const filteredBudgets = budgets.filter(b => b.spaceId === activeSpaceId);

        const transactionsData = filteredTransactions.map((t: Transaction) => ({
            Date: t.date,
            Type: t.type,
            Category: t.category,
            Amount: t.amount,
            Description: t.description,
            SpaceId: t.spaceId
        }));
        const transactionsSheet = XLSX.utils.json_to_sheet(transactionsData);
        XLSX.utils.book_append_sheet(workbook, transactionsSheet, 'Transactions');

        const assetsData = filteredAssets.map((a: Asset) => ({
            Name: a.name,
            Type: a.type,
            Value: a.value,
            Quantity: a.quantity || '',
            'Price Per Unit': a.pricePerUnit || '',
            Bucket: a.bucket,
            SpaceId: a.spaceId,
            'Last Updated': a.lastUpdated
        }));
        const assetsSheet = XLSX.utils.json_to_sheet(assetsData);
        XLSX.utils.book_append_sheet(workbook, assetsSheet, 'Assets');

        const budgetsData = filteredBudgets.map((b: Budget) => ({
            Category: b.category,
            Amount: b.amount,
            Period: b.period,
            SpaceId: b.spaceId
        }));
        const budgetsSheet = XLSX.utils.json_to_sheet(budgetsData);
        XLSX.utils.book_append_sheet(workbook, budgetsSheet, 'Budgets');

        const dateStr = new Date().toISOString().split('T')[0];
        XLSX.writeFile(workbook, `finance_backup_${activeSpaceName}_${dateStr}.xlsx`);
    };

    const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const json = JSON.parse(event.target?.result as string);
                if (!json.transactions || !Array.isArray(json.transactions)) {
                    throw new Error('Invalid backup file format');
                }
                if (window.confirm('Warning: This will REPLACE all your current data with the backup. This action cannot be undone. Are you sure?')) {
                    importData({
                        transactions: json.transactions || [],
                        assets: json.assets || [],
                        budgets: json.budgets || [],
                        monthlySummaries: json.monthlySummaries || [],
                        chatMessages: json.chatMessages || [],
                        investmentLogs: json.investmentLogs || [],
                        reminders: json.reminders || [],
                        gatherings: json.gatherings || [],
                        settings: json.settings || settings
                    });
                    setImportStatus('Restore successful!');
                    setTimeout(() => setImportStatus(''), 3000);
                }
            } catch (error) {
                console.error('Import failed:', error);
                setImportStatus('Error: Invalid backup file');
            }
        };
        reader.readAsText(file);
    };

    const handleSpaceImport = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const json = JSON.parse(event.target?.result as string);
                if (!json.transactions || !Array.isArray(json.transactions)) {
                    throw new Error('Invalid backup file format');
                }

                // Check if the backup is from a different space
                const backupSpaceId = json.spaceId; // Provided in new backups
                const activeSpaceId = settings.activeSpace;

                // If backup has format info, we can warn user
                const isDifferentSpace = backupSpaceId && backupSpaceId !== activeSpaceId;

                const message = isDifferentSpace
                    ? `You are importing data from space "${json.spaceName || backupSpaceId}" into "${settings.spaces.find(s => s.id === activeSpaceId)?.name}".\n\nThis will ADD data to your current space. Continue?`
                    : `This will ADD data from the backup to your current space. Duplicates may occur if careful. Continue?`;

                if (window.confirm(message)) {
                    importSpaceData(activeSpaceId, {
                        transactions: json.transactions || [],
                        assets: json.assets || [],
                        budgets: json.budgets || [],
                        monthlySummaries: json.monthlySummaries || [],
                        chatMessages: json.chatMessages || [],
                        investmentLogs: json.investmentLogs || [],
                        reminders: json.reminders || [],
                        gatherings: json.gatherings || []
                    });
                    setImportStatus('Import successful!');
                    setTimeout(() => setImportStatus(''), 3000);
                }
            } catch (error) {
                console.error('Import failed:', error);
                setImportStatus('Error: Invalid backup file');
            }
        };
        reader.readAsText(file);
    };

    return (
        <div className="rounded-xl border bg-card p-6 shadow-sm">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
                <Upload className="h-4 w-4" />
                {t.settings.data?.title || 'Data Management'}
            </h3>

            <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                    <button
                        onClick={handleExport}
                        className="flex items-center justify-center gap-2 rounded-md border border-input bg-background px-4 py-3 text-sm font-medium hover:bg-accent hover:text-accent-foreground"
                    >
                        <Download className="h-4 w-4" />
                        {t.settings.data?.export_json || 'Export Backup (JSON)'}
                    </button>
                    <button
                        onClick={() => fileInputRef.current?.click()}
                        className="flex items-center justify-center gap-2 rounded-md border border-input bg-background px-4 py-3 text-sm font-medium hover:bg-accent hover:text-accent-foreground"
                    >
                        <Upload className="h-4 w-4" />
                        {t.settings.data?.restore_json || 'Restore Backup (JSON)'}
                    </button>

                    <button
                        onClick={() => {
                            if (window.confirm('Import demo data? This will add realistic sample data to your current space.')) {
                                importSpaceData(settings.activeSpace, undefined);
                                showToast('success', 'Demo data imported!');
                            }
                        }}
                        className="flex items-center justify-center gap-2 rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-medium hover:bg-blue-100 text-blue-700 col-span-2"
                    >
                        <Upload className="h-4 w-4" />
                        Import Demo Data
                    </button>
                </div>
                <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleImport}
                    accept=".json"
                    className="hidden"
                />

                <div className="grid grid-cols-2 gap-4">
                    <button
                        onClick={handleExcelExport}
                        className="flex items-center justify-center gap-2 rounded-md border border-input bg-background px-4 py-3 text-sm font-medium hover:bg-accent hover:text-accent-foreground text-green-700 border-green-200 bg-green-50"
                    >
                        <FileSpreadsheet className="h-4 w-4" />
                        Export Excel
                    </button>
                    <button
                        onClick={() => {
                            // Trigger import space flow (reuses hidden input but with different handler? No, need a new input or improved handler)
                            // Re-using the same input logic but calling safe import
                            // Actually, let's make a separate input for "Import into Space"
                            const input = document.createElement('input');
                            input.type = 'file';
                            input.accept = '.json';
                            input.onchange = (e) => handleSpaceImport(e as unknown as React.ChangeEvent<HTMLInputElement>);
                            input.click();
                        }}
                        className="flex items-center justify-center gap-2 rounded-md border border-dashed border-primary/50 bg-primary/5 px-4 py-3 text-sm font-medium hover:bg-primary/10 text-primary"
                    >
                        <Upload className="h-4 w-4" />
                        Import into Space (Safe)
                    </button>
                </div>


                {importStatus && (
                    <p className={`text - sm text - center ${importStatus.includes('Error') ? 'text-destructive' : 'text-green-600'} `}>
                        {importStatus}
                    </p>
                )}

                <div className="rounded-lg bg-yellow-50 p-4 border border-yellow-100">
                    <p className="text-xs text-yellow-800">
                        <strong>Note:</strong> JSON Backup includes all data (transactions, settings, budgets).
                        Restoring will strictly overwrite existing data. Use "Import into Space" to add data safely.
                    </p>
                </div>
            </div>
        </div>
    );
}

