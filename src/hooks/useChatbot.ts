import { useState, useCallback } from 'react';
import { useStore } from './useStore';
import type { ChatMessage, Transaction, Asset, Reminder } from '../types';
import { GeminiService } from '../services/ai/geminiService';
import { buildSystemPrompt, WELCOME_MESSAGE, ERROR_MESSAGE, NO_API_KEY_MESSAGE, GEMINI_TOOLS } from '../services/ai/promptTemplates';
import { GEMINI_API_KEYS } from '../config/aiConfig';
import { getAssetStats } from '../features/investments/InvestmentsPage';

async function executeLocalAction(name: string, args: any, spaceId: string): Promise<any> {
    const state = useStore.getState();

    switch (name) {
        case 'addTransaction': {
            const newTx: Transaction = {
                id: crypto.randomUUID(),
                date: args.date || new Date().toISOString().split('T')[0],
                amount: Number(args.amount),
                category: args.category,
                description: args.description,
                type: args.type as 'income' | 'expense',
                spaceId
            };
            state.addTransaction(newTx);
            return {
                status: 'success',
                message: `Added transaction: ${args.type} of ${args.amount} VND for "${args.description}"`
            };
        }

        case 'removeTransaction': {
            state.removeTransaction(args.id);
            return {
                status: 'success',
                message: `Removed transaction with ID ${args.id}`
            };
        }

        case 'addAsset': {
            const newAsset: Asset = {
                id: crypto.randomUUID(),
                name: args.name,
                type: args.type,
                value: Number(args.value),
                spaceId,
                bucket: args.bucket as any,
                lastUpdated: new Date().toISOString()
            };
            state.addAsset(newAsset);
            return {
                status: 'success',
                message: `Added asset "${args.name}" with balance ${args.value} VND`
            };
        }

        case 'logStockTrade': {
            const { assetName, assetType, tradeType, quantity, pricePerUnit, date } = args;
            const tradeDate = date || new Date().toISOString().split('T')[0];

            let asset = state.assets.find(
                a => a.spaceId === spaceId && 
                a.name.toUpperCase() === assetName.toUpperCase() && 
                a.type === assetType
            );

            const newPurchase = {
                id: crypto.randomUUID(),
                date: tradeDate,
                quantity: Number(quantity),
                pricePerUnit: Number(pricePerUnit),
                type: tradeType as 'buy' | 'sell'
            };

            if (!asset) {
                if (tradeType === 'sell') {
                    throw new Error(`Cannot sell stock ${assetName} because you do not own it yet.`);
                }
                asset = {
                    id: crypto.randomUUID(),
                    name: assetName.toUpperCase(),
                    type: assetType,
                    value: Number(quantity) * Number(pricePerUnit),
                    quantity: Number(quantity),
                    pricePerUnit: Number(pricePerUnit),
                    spaceId,
                    bucket: 'investment',
                    lastUpdated: new Date().toISOString(),
                    purchases: [newPurchase]
                };
                state.addAsset(asset);
            } else {
                const updatedPurchases = [...(asset.purchases || []), newPurchase];
                const tempAsset = { ...asset, purchases: updatedPurchases };
                const newStats = getAssetStats(tempAsset);

                state.updateAsset({
                    ...asset,
                    quantity: newStats.quantity > 0 ? newStats.quantity : undefined,
                    value: newStats.currentValue,
                    pricePerUnit: newStats.currentPrice || pricePerUnit,
                    lastUpdated: new Date().toISOString(),
                    purchases: updatedPurchases
                });
            }

            return {
                status: 'success',
                message: `Successfully logged trade: ${tradeType} ${quantity} units of ${assetName} at ${pricePerUnit} VND`
            };
        }

        case 'removeAsset': {
            state.removeAsset(args.id);
            return {
                status: 'success',
                message: `Removed asset with ID ${args.id}`
            };
        }

        case 'addBudget': {
            const newBudget = {
                id: crypto.randomUUID(),
                category: args.category,
                amount: Number(args.amount),
                period: args.period as 'month' | 'year',
                year: Number(args.year),
                spaceId
            };
            state.addBudget(newBudget);
            return {
                status: 'success',
                message: `Added budget limit of ${args.amount} VND for category "${args.category}"`
            };
        }

        case 'addReminder': {
            const newReminder: Reminder = {
                id: crypto.randomUUID(),
                title: args.title,
                description: args.description || '',
                amount: args.amount ? Number(args.amount) : undefined,
                date: args.date,
                time: args.time,
                isRecurring: !!args.isRecurring,
                frequency: args.frequency as any,
                type: args.amount ? ('payment' as const) : ('note' as const),
                spaceId,
                isCompleted: false
            };
            state.addReminder(newReminder);
            return {
                status: 'success',
                message: `Added reminder: "${args.title}" at ${args.time} on ${args.date}`
            };
        }

        case 'completeReminder': {
            state.completeReminder(args.id);
            return {
                status: 'success',
                message: `Marked reminder ${args.id} as completed`
            };
        }

        case 'addCapitalDeposit': {
            const newLog = {
                id: crypto.randomUUID(),
                date: args.date || new Date().toISOString().split('T')[0],
                amount: Number(args.amount),
                note: args.note?.trim() || 'Capital deposit',
                spaceId
            };
            state.addInvestmentLog(newLog);
            return {
                status: 'success',
                message: `Logged capital deposit of ${args.amount} VND`
            };
        }

        case 'addGathering': {
            const newGathering = {
                id: crypto.randomUUID(),
                name: args.name,
                date: new Date().toISOString().split('T')[0],
                currency: state.settings.currency || 'VND',
                members: args.members.map((name: string) => ({ name })),
                transactions: [],
                status: 'open' as const,
                spaceId
            };
            state.addGathering(newGathering);
            return {
                status: 'success',
                message: `Created split group "${args.name}" with members: ${args.members.join(', ')}`
            };
        }

        case 'addGatheringTransaction': {
            const newGtx = {
                id: crypto.randomUUID(),
                title: args.title,
                amount: Number(args.amount),
                currency: state.settings.currency || 'VND',
                paidBy: args.paidBy,
                sharedBy: args.sharedBy,
                splitMode: args.splitMode as any,
                date: new Date().toISOString().split('T')[0]
            };
            state.addGatheringTransaction(args.gatheringId, newGtx);
            return {
                status: 'success',
                message: `Added expense "${args.title}" of ${args.amount} VND paid by ${args.paidBy} inside gathering`
            };
        }

        case 'settleGathering': {
            const gathering = state.gatherings.find(g => g.id === args.gatheringId);
            if (!gathering) {
                throw new Error(`Gathering with ID ${args.gatheringId} not found`);
            }

            const memberBalances: Record<string, number> = {};
            gathering.members.forEach(m => memberBalances[m.name] = 0);
            gathering.transactions.forEach(t => {
                const paidAmt = t.amount;
                const splitAmt = paidAmt / t.sharedBy.length;
                memberBalances[t.paidBy] += paidAmt;
                t.sharedBy.forEach(name => {
                    memberBalances[name] -= splitAmt;
                });
            });

            const debtors = Object.entries(memberBalances)
                .filter(([, bal]) => bal < -0.01)
                .sort((a, b) => a[1] - b[1]);
            const creditors = Object.entries(memberBalances)
                .filter(([, bal]) => bal > 0.01)
                .sort((a, b) => b[1] - a[1]);
            
            const settlements = [];
            let dIdx = 0;
            let cIdx = 0;
            while (dIdx < debtors.length && cIdx < creditors.length) {
                const d = debtors[dIdx];
                const c = creditors[cIdx];
                const amountToPay = Math.min(-d[1], c[1]);
                settlements.push({
                    from: d[0],
                    to: c[0],
                    amount: Math.round(amountToPay)
                });
                d[1] += amountToPay;
                c[1] -= amountToPay;
                if (Math.abs(d[1]) < 0.01) dIdx++;
                if (Math.abs(c[1]) < 0.01) cIdx++;
            }

            state.setGatheringStatus(args.gatheringId, 'settled', settlements);
            return {
                status: 'success',
                message: `Settled gathering "${gathering.name}". Calculations: ${JSON.stringify(settlements)}`
            };
        }

        case 'updateAppSettings': {
            const updates: any = {};
            if (args.theme) updates.theme = args.theme;
            if (args.language) updates.language = args.language;
            if (args.currency) updates.currency = args.currency;
            state.updateSettings(updates);
            return {
                status: 'success',
                message: `Updated settings: ${JSON.stringify(args)}`
            };
        }

        default:
            throw new Error(`Unknown function: ${name}`);
    }
}

export function useChatbot() {
    const {
        settings,
        chatMessages,
        addChatMessage,
        clearChatHistory
    } = useStore();

    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const activeSpaceId = settings.activeSpace;
    const spaceChatMessages = chatMessages.filter(m => m.spaceId === activeSpaceId);

    const getApiKeys = useCallback((): string[] => {
        const keys: string[] = [];
        if (settings.geminiApiKeys && settings.geminiApiKeys.length > 0) {
            keys.push(...settings.geminiApiKeys);
        }
        if (settings.chat?.apiKey) {
            keys.push(settings.chat.apiKey);
        }
        if (GEMINI_API_KEYS.length > 0) {
            keys.push(...GEMINI_API_KEYS);
        }
        return [...new Set(keys)];
    }, [settings.geminiApiKeys, settings.chat?.apiKey]);

    const apiKeys = getApiKeys();
    const hasApiKey = apiKeys.length > 0;

    const sendMessage = useCallback(async (userMessage: string) => {
        if (!userMessage.trim()) return;

        if (!(settings.chat?.enabled ?? false)) {
            setError('Chat is not enabled. Please enable it in Settings.');
            return;
        }

        if (!hasApiKey) {
            const systemMsg: ChatMessage = {
                id: crypto.randomUUID(),
                role: 'assistant',
                content: NO_API_KEY_MESSAGE,
                timestamp: new Date().toISOString(),
                spaceId: activeSpaceId
            };
            addChatMessage(systemMsg);
            return;
        }

        const userMsg: ChatMessage = {
            id: crypto.randomUUID(),
            role: 'user',
            content: userMessage,
            timestamp: new Date().toISOString(),
            spaceId: activeSpaceId
        };
        addChatMessage(userMsg);

        setIsLoading(true);
        setError(null);

        try {
            const conversationHistory = spaceChatMessages.slice(-15);
            let chatHistory = [...conversationHistory, userMsg];

            const gemini = new GeminiService(apiKeys);
            let runLoop = true;
            let finalTokens = { prompt: 0, response: 0, total: 0 };
            let maxIterations = 5;

            while (runLoop && maxIterations > 0) {
                maxIterations--;

                // Build system prompt with fresh store data (includes updates from prior loop iterations)
                const freshState = useStore.getState();
                const systemPrompt = buildSystemPrompt(
                    freshState.transactions,
                    freshState.assets,
                    freshState.budgets,
                    activeSpaceId
                );

                const response = await gemini.sendMessage(
                    chatHistory,
                    systemPrompt,
                    GEMINI_TOOLS
                );

                if (response.tokens) {
                    finalTokens.prompt += response.tokens.prompt;
                    finalTokens.response += response.tokens.response;
                    finalTokens.total += response.tokens.total;
                }

                if (response.functionCall) {
                    const { name, args } = response.functionCall;

                    const callMsg: ChatMessage = {
                        id: crypto.randomUUID(),
                        role: 'assistant',
                        content: `__FUNCTION_CALL__:${JSON.stringify(response.functionCall)}`,
                        timestamp: new Date().toISOString(),
                        spaceId: activeSpaceId
                    };
                    addChatMessage(callMsg);
                    chatHistory.push(callMsg);

                    let result: any;
                    try {
                        result = await executeLocalAction(name, args, activeSpaceId);
                    } catch (e: any) {
                        result = { status: 'error', error: e.message || 'Unknown error' };
                    }

                    const responseMsg: ChatMessage = {
                        id: crypto.randomUUID(),
                        role: 'assistant',
                        content: `__FUNCTION_RESPONSE__:${JSON.stringify({ name, response: result })}`,
                        timestamp: new Date().toISOString(),
                        spaceId: activeSpaceId
                    };
                    addChatMessage(responseMsg);
                    chatHistory.push(responseMsg);

                    continue;
                }

                if (response.text) {
                    const assistantMsg: ChatMessage = {
                        id: crypto.randomUUID(),
                        role: 'assistant',
                        content: response.text,
                        timestamp: new Date().toISOString(),
                        spaceId: activeSpaceId,
                        tokens: finalTokens
                    };
                    addChatMessage(assistantMsg);
                    runLoop = false;
                }
            }
        } catch (err) {
            console.error('Chat error:', err);
            setError(err instanceof Error ? err.message : 'An error occurred');

            const errorMsg: ChatMessage = {
                id: crypto.randomUUID(),
                role: 'assistant',
                content: ERROR_MESSAGE,
                timestamp: new Date().toISOString(),
                spaceId: activeSpaceId
            };
            addChatMessage(errorMsg);
        } finally {
            setIsLoading(false);
        }
    }, [settings, spaceChatMessages, activeSpaceId, addChatMessage, hasApiKey, apiKeys]);

    const clearHistory = useCallback(() => {
        clearChatHistory(activeSpaceId);
    }, [activeSpaceId, clearChatHistory]);

    const initializeChat = useCallback(() => {
        if (spaceChatMessages.length === 0) {
            const welcomeMsg: ChatMessage = {
                id: crypto.randomUUID(),
                role: 'assistant',
                content: WELCOME_MESSAGE,
                timestamp: new Date().toISOString(),
                spaceId: activeSpaceId
            };
            addChatMessage(welcomeMsg);
        }
    }, [spaceChatMessages.length, activeSpaceId, addChatMessage]);

    return {
        messages: spaceChatMessages,
        isLoading,
        error,
        sendMessage,
        clearHistory,
        initializeChat,
        isEnabled: settings.chat?.enabled ?? false,
        hasApiKey
    };
}
