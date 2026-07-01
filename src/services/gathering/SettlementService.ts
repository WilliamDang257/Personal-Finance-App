import type { Gathering, GatheringTransaction, GatheringSettlement } from '../../types';

export class SettlementService {
    /**
     * Calculates the net balance for each member in a gathering.
     * Positive balance means they are owed money.
     * Negative balance means they owe money.
     */
    static calculateBalances(gathering: Gathering): Record<string, number> {
        const balances: Record<string, number> = {};

        // Initialize balances
        gathering.members.forEach(member => {
            balances[member.name] = 0;
        });

        // Process each transaction
        gathering.transactions.forEach(tx => {
            // Payer gets the full amount credited
            balances[tx.paidBy] = (balances[tx.paidBy] || 0) + tx.amount;

            // Calculate share for each person in sharedBy
            const shares = this.calculateShares(tx);
            
            Object.entries(shares).forEach(([memberName, shareAmount]) => {
                balances[memberName] = (balances[memberName] || 0) - shareAmount;
            });
        });

        // Round to 2 decimal places to avoid floating point issues
        Object.keys(balances).forEach(name => {
            balances[name] = Math.round(balances[name] * 100) / 100;
        });

        return balances;
    }

    /**
     * Calculates individual shares for a transaction based on its split mode.
     */
    static calculateShares(tx: GatheringTransaction): Record<string, number> {
        const shares: Record<string, number> = {};
        const { amount, sharedBy, splitMode, customShares = {} } = tx;

        if (sharedBy.length === 0) return {};

        switch (splitMode) {
            case 'equal': {
                const share = amount / sharedBy.length;
                let sum = 0;
                sharedBy.forEach((name, index) => {
                    // For the last person, use the remainder to ensure exact sum
                    if (index === sharedBy.length - 1) {
                        shares[name] = Math.round((amount - sum) * 100) / 100;
                    } else {
                        const roundedShare = Math.round(share * 100) / 100;
                        shares[name] = roundedShare;
                        sum += roundedShare;
                    }
                });
                break;
            }
            case 'custom_amount': {
                sharedBy.forEach(name => {
                    shares[name] = customShares[name] || 0;
                });
                break;
            }
            case 'custom_percentage': {
                let sum = 0;
                sharedBy.forEach((name, index) => {
                    const percentage = customShares[name] || 0;
                    const share = (percentage / 100) * amount;
                    
                    if (index === sharedBy.length - 1) {
                        shares[name] = Math.round((amount - sum) * 100) / 100;
                    } else {
                        const roundedShare = Math.round(share * 100) / 100;
                        shares[name] = roundedShare;
                        sum += roundedShare;
                    }
                });
                break;
            }
        }

        return shares;
    }

    /**
     * Implementation of the Greedy Debt Simplification algorithm.
     */
    static simplifyDebts(gathering: Gathering): GatheringSettlement[] {
        const balances = this.calculateBalances(gathering);
        const settlements: GatheringSettlement[] = [];

        // Separate debtors and creditors
        let debtors = Object.entries(balances)
            .filter(([_, balance]) => balance < -0.009) // Use small epsilon for rounding
            .map(([name, balance]) => ({ name, balance: Math.abs(balance) }))
            .sort((a, b) => b.balance - a.balance); // Largest debtor first

        let creditors = Object.entries(balances)
            .filter(([_, balance]) => balance > 0.009)
            .map(([name, balance]) => ({ name, balance }))
            .sort((a, b) => b.balance - a.balance); // Largest creditor first

        while (debtors.length > 0 && creditors.length > 0) {
            const debtor = debtors[0];
            const creditor = creditors[0];

            const settlementAmount = Math.min(debtor.balance, creditor.balance);
            
            if (settlementAmount > 0.009) {
                settlements.push({
                    from: debtor.name,
                    to: creditor.name,
                    amount: Math.round(settlementAmount * 100) / 100
                });
            }

            debtor.balance -= settlementAmount;
            creditor.balance -= settlementAmount;

            // Remove if settled
            if (debtor.balance < 0.009) debtors.shift();
            else debtors.sort((a, b) => b.balance - a.balance);

            if (creditor.balance < 0.009) creditors.shift();
            else creditors.sort((a, b) => b.balance - a.balance);
        }

        return settlements;
    }
}
