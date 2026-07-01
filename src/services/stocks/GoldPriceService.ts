/**
 * Gold Price Service - vang.today Integration
 * 
 * Fetches real-time Vietnamese gold prices from vang.today API
 * Supports multiple gold types including DOJI, SJC, PNJ, etc.
 * API Endpoint: https://www.vang.today/api/prices
 */

export interface GoldPrice {
    product: string;      // Display name
    brand: string;        // Brand name
    buyPrice: number;     // Mua vào (VND)
    sellPrice: number;    // Bán ra (VND)
    city: string;         // City/Region
    lastUpdated: Date;
    typeCode: string;     // The API type code (e.g. DOHNL)
}

export interface GoldTypeOption {
    code: string;
    name: string;
    brand: string;
}

export const GOLD_TYPES: GoldTypeOption[] = [
    { code: 'XAUUSD', name: 'Vàng Thế Giới (XAU/USD)', brand: 'World' },
    { code: 'SJL1L10', name: 'SJC 1L-10L', brand: 'SJC' },
    { code: 'SJC 9999', name: 'SJC 9999', brand: 'SJC' },
    { code: 'SJ9999', name: 'Nhẫn SJC 9999', brand: 'SJC' },
    { code: 'Nhẫn SJC', name: 'Nhẫn SJC', brand: 'SJC' },
    { code: 'DOHNL', name: 'DOJI Hà Nội', brand: 'DOJI' },
    { code: 'DOHCML', name: 'DOJI HCM', brand: 'DOJI' },
    { code: 'DOJINHTV', name: 'DOJI Nữ Trang (Hưng Thịnh Vượng)', brand: 'DOJI' },
    { code: 'BTSJC', name: 'Bảo Tín SJC', brand: 'Bảo Tín' },
    { code: 'BT9999NTT', name: 'Bảo Tín 9999 (Nhẫn Tròn)', brand: 'Bảo Tín' },
    { code: 'PQHNVM', name: 'PNJ Hà Nội', brand: 'PNJ' },
    { code: 'PQHN24NTT', name: 'PNJ 24K (Nhẫn Trơn)', brand: 'PNJ' },
    { code: 'VNGSJC', name: 'VN Gold SJC', brand: 'VN Gold' },
    { code: 'VIETTINMSJC', name: 'VietinBank SJC', brand: 'VietinBank' }
];

export class GoldPriceService {
    private cache: Map<string, GoldPrice> = new Map();
    private readonly CACHE_DURATION_MS = 10 * 60 * 1000; // 10 minutes

    /**
     * Get valid gold type code from input string
     * Handles both direct codes and name lookups
     */
    resolveCode(input: string): string | undefined {
        const normalizedInput = input.trim();
        const directMatch = GOLD_TYPES.find(t => t.code === normalizedInput);
        if (directMatch) return directMatch.code;

        const nameMatch = GOLD_TYPES.find(t => t.name.toLowerCase() === normalizedInput.toLowerCase());
        return nameMatch?.code;
    }

    /**
     * Fetch gold price from vang.today
     * @param typeCode The gold type code (e.g. DOHNL)
     */
    async fetchPrice(typeCode: string = 'DOHNL'): Promise<GoldPrice> {
        // Resolve code if name was passed
        const resolvedCode = this.resolveCode(typeCode) || typeCode;

        // Check cache first
        const cacheKey = `vang_today_${resolvedCode}`;
        const cached = this.getCachedPrice(cacheKey);
        if (cached) {
            return cached;
        }

        try {
            // Using the new API endpoint
            const url = `https://www.vang.today/api/prices?type=${encodeURIComponent(resolvedCode)}`;

            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const data = await response.json();

            // API Response Handling:
            // 1. Single type query (?type=X): { success: true, buy: 123, sell: 456, ... }
            // 2. All types query (?): { success: true, data: { ... } } (not used here)

            let priceItem: any = data;

            // Check if we have 'data' array (legacy/doc format) or object map
            if (data.data) {
                if (Array.isArray(data.data)) {
                    priceItem = data.data[0];
                } else if (typeof data.data === 'object') {
                    // It's a map map[code] => info
                    priceItem = data.data[resolvedCode];
                }
            }

            // Validate we have price info
            if (!priceItem || typeof priceItem.buy === 'undefined') {
                throw new Error('No price data found in response');
            }

            // Map to our GoldPrice interface
            const typeInfo = GOLD_TYPES.find(t => t.code === resolvedCode) || { name: resolvedCode, brand: 'Unknown' };

            const goldPrice: GoldPrice = {
                product: typeInfo.name,
                brand: typeInfo.brand,

                // API returns pure VND numbers
                buyPrice: priceItem.buy,
                sellPrice: priceItem.sell,
                city: 'Vietnam',
                lastUpdated: new Date(),
                typeCode: resolvedCode
            };

            this.cache.set(cacheKey, goldPrice);
            return goldPrice;

        } catch (error) {
            console.error(`Failed to fetch gold price for ${typeCode}:`, error);
            throw error;
        }
    }

    getGoldTypes() {
        return GOLD_TYPES;
    }

    private getCachedPrice(key: string): GoldPrice | null {
        const cached = this.cache.get(key);
        if (!cached) return null;
        const age = Date.now() - cached.lastUpdated.getTime();
        if (age > this.CACHE_DURATION_MS) {
            this.cache.delete(key);
            return null;
        }
        return cached;
    }

    clearCache(): void {
        this.cache.clear();
    }
}

export const goldPriceService = new GoldPriceService();
