import { useState, useEffect, useCallback } from 'react';
import { useStore } from '../../../hooks/useStore';
import type { Transaction, TransactionType, Asset } from '../../../types';
import { SYSTEM_CATEGORIES } from '../../../constants/systemCategories';

interface UseTransactionFormProps {
    initialData?: Transaction;
    prefillData?: Partial<Transaction>;
    onSuccess?: (transaction: Transaction) => void;
    onClose: () => void;
}

export function useTransactionForm({ initialData, prefillData, onSuccess, onClose }: UseTransactionFormProps) {
    const { addTransaction, updateTransaction, settings, assets, getSpaceSetting, transactions } = useStore();

    // State
    const [type, setType] = useState<TransactionType>('expense');
    const [amount, setAmount] = useState('');
    const [category, setCategory] = useState('');
    const [description, setDescription] = useState('');
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [note, setNote] = useState('');
    const [targetWalletId, setTargetWalletId] = useState<string>('');
    const [sourceWalletId, setSourceWalletId] = useState<string>('');
    const [destinationWalletId, setDestinationWalletId] = useState<string>('');
    const [tags, setTags] = useState<string[]>([]);

    // Derived Data
    const allTags = Array.from(new Set(transactions.flatMap(t => t.tags || [])));
    const spaceCategories = getSpaceSetting('categories') || settings.categories || { income: [], expense: [], investment: [] };
    const spaceAssetAutomation = getSpaceSetting('assetAutomation') || settings.assetAutomation;
    const spaceCurrency = getSpaceSetting('currency') || settings.currency || 'VND';
    const targetSpaceId = initialData?.spaceId || prefillData?.spaceId || settings.activeSpace;

    // Filter Assets
    const cashWallets = assets.filter((a) =>
        a.spaceId === targetSpaceId &&
        (a.bucket === 'cash' || ['cash', 'saving', 'bank'].includes(a.type.toLowerCase()))
    );

    const receivableWallets = assets.filter((a) =>
        a.spaceId === targetSpaceId &&
        (a.bucket === 'receivable' || a.type === 'receivable')
    );

    const payableWallets = assets.filter((a) =>
        a.spaceId === targetSpaceId &&
        (a.bucket === 'payable' || ['payable', 'loan', 'credit'].includes(a.type))
    );

    const allWallets = [...cashWallets, ...receivableWallets, ...payableWallets];

    // Helpers
    const isSmartWallet = useCallback((asset: Asset) =>
        asset.bucket === 'receivable' || asset.type === 'receivable' ||
        asset.bucket === 'payable' || ['payable', 'loan', 'credit'].includes(asset.type), []);

    const isReceivableAsset = useCallback((asset: Asset) =>
        asset.bucket === 'receivable' || asset.type === 'receivable', []);

    const isPayableAsset = useCallback((asset: Asset) =>
        asset.bucket === 'payable' || ['payable', 'loan', 'credit'].includes(asset.type), []);

    const formatWithSeparator = (value: string): string => {
        const cleanValue = value.replace(/[^\d.]/g, '');
        const parts = cleanValue.split('.');
        parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        return parts.join('.');
    };

    const parseFormattedNumber = (value: string): number => {
        return parseFloat(value.replace(/,/g, '')) || 0;
    };

    // Initialization
    useEffect(() => {
        const data = initialData || prefillData;
        if (data) {
            if (data.type) setType(data.type);
            if (data.amount !== undefined) setAmount(formatWithSeparator(data.amount.toString()));
            if (data.category) setCategory(data.category);
            if (data.description) setDescription(data.description);
            if (data.date) setDate(data.date);
            if (data.note) setNote(data.note || '');

            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            if ((data as any).targetWalletId) setTargetWalletId((data as any).targetWalletId);
            if (data.sourceWalletId) setSourceWalletId(data.sourceWalletId);
            if (data.destinationWalletId) setDestinationWalletId(data.destinationWalletId);
            if (data.tags) setTags(data.tags);
        }

        if (!initialData && !prefillData) {
            const defaultCategories = spaceCategories.expense || [];
            if (defaultCategories.length > 0 && !category) {
                setCategory(defaultCategories[0]);
            }
            if (spaceAssetAutomation?.enabled && spaceAssetAutomation.targetWalletId) {
                setTargetWalletId(spaceAssetAutomation.targetWalletId);
            }
        }
    }, [initialData, prefillData, spaceAssetAutomation, spaceCategories]);

    // Handlers
    const handleWalletChange = (walletId: string) => {
        setTargetWalletId(walletId);
        setSourceWalletId('');
        setDestinationWalletId('');

        if (!walletId) {
            if (category === SYSTEM_CATEGORIES.LENDING) {
                const list = spaceCategories.expense || [];
                setCategory(list.length > 0 ? list[0] : '');
            } else if (category === SYSTEM_CATEGORIES.DEBT) {
                const list = spaceCategories.income || [];
                setCategory(list.length > 0 ? list[0] : '');
            }
            return;
        }

        const selectedAsset = assets.find(a => a.id === walletId);
        if (!selectedAsset) return;

        if (isReceivableAsset(selectedAsset)) {
            setType('expense');
            setCategory(SYSTEM_CATEGORIES.LENDING);
        } else if (isPayableAsset(selectedAsset)) {
            setType('income');
            setCategory(SYSTEM_CATEGORIES.DEBT);
        } else {
            if (category === SYSTEM_CATEGORIES.LENDING) {
                const list = spaceCategories.expense || [];
                setCategory(list.length > 0 ? list[0] : '');
            } else if (category === SYSTEM_CATEGORIES.DEBT) {
                const list = spaceCategories.income || [];
                setCategory(list.length > 0 ? list[0] : '');
            }
        }
    };

    const handleCategoryChange = (newCategory: string) => {
        setCategory(newCategory);
        if (newCategory !== SYSTEM_CATEGORIES.LENDING && newCategory !== SYSTEM_CATEGORIES.DEBT) {
            const selectedWallet = assets.find(a => a.id === targetWalletId);
            if (selectedWallet && isSmartWallet(selectedWallet)) {
                setTargetWalletId('');
                setSourceWalletId('');
                setDestinationWalletId('');
            }
        }
    };

    const handleTypeChange = (newType: TransactionType) => {
        setType(newType);
        const selectedWallet = assets.find(a => a.id === targetWalletId);
        if (selectedWallet && isSmartWallet(selectedWallet)) {
            setTargetWalletId('');
            setSourceWalletId('');
            setDestinationWalletId('');
        }

        const list = newType === 'expense' ? (spaceCategories.expense || []) : (spaceCategories.income || []);
        if (list.length > 0) {
            setCategory(list[0]);
        } else {
            setCategory('');
        }
    };

    const handleAmountChange = (val: string) => {
        const rawValue = val.replace(/,/g, '');
        // Allow only numbers and single decimal point
        if (/^\d*\.?\d*$/.test(rawValue)) {
            setAmount(formatWithSeparator(rawValue));
        }
    };

    const handleSubmit = (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        const numericAmount = parseFormattedNumber(amount);
        if (!numericAmount || !category) return;

        const transactionData = {
            id: initialData ? initialData.id : crypto.randomUUID(),
            date,
            amount: numericAmount,
            type,
            category,
            description,
            note,
            spaceId: targetSpaceId,
            targetWalletId: targetWalletId || undefined,
            sourceWalletId: sourceWalletId || undefined,
            destinationWalletId: destinationWalletId || undefined,
            tags: tags.length > 0 ? tags : undefined,
        };

        if (initialData) {
            updateTransaction(transactionData);
        } else {
            addTransaction(transactionData);
        }
        if (onSuccess) {
            onSuccess(transactionData as Transaction);
        }
        onClose();
    };

    const selectedTargetWallet = assets.find(a => a.id === targetWalletId);
    const isLending = selectedTargetWallet ? isReceivableAsset(selectedTargetWallet) : false;
    const isDebt = selectedTargetWallet ? isPayableAsset(selectedTargetWallet) : false;

    return {
        // State
        type, amount, category, description, date, note, tags,
        targetWalletId, sourceWalletId, destinationWalletId,

        // Data
        spaceCategories, spaceCurrency, allTags,
        cashWallets, receivableWallets, payableWallets, allWallets,
        isLending, isDebt,

        // Setters
        setDate, setDescription, setNote, setTags,
        setSourceWalletId, setDestinationWalletId,

        // Handlers
        handleTypeChange,
        handleAmountChange,
        handleCategoryChange,
        handleWalletChange,
        handleSubmit,
    };
}
