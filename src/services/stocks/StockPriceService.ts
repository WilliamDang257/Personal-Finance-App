/**
 * Stock Price Service - CafeF.vn Integration
 * 
 * Fetches real-time Vietnamese stock prices from CafeF.vn
 * No API key required, works client-side
 */

export interface StockPrice {
    symbol: string;
    price: number;
    change?: number;
    changePercent?: number;
    lastUpdated: Date;
}

export class StockPriceService {
    private cache: Map<string, StockPrice> = new Map();
    private readonly CACHE_DURATION_MS = 5 * 60 * 1000; // 5 minutes

    /**
     * Fetch stock price from CafeF.vn URL
     * @param cafefUrl Full CafeF URL, e.g., "https://cafef.vn/du-lieu/hose/hpg-cong-ty-co-phan-tap-doan-hoa-phat.chn"
     * @param symbol Stock symbol (for cache key)
     */
    async fetchPrice(cafefUrl: string, symbol: string): Promise<StockPrice> {
        // Check cache first
        const cached = this.getCachedPrice(symbol);
        if (cached) {
            return cached;
        }

        try {
            const response = await fetch(cafefUrl);

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const html = await response.text();
            const price = this.parsePrice(html);

            const stockPrice: StockPrice = {
                symbol: symbol.toUpperCase(),
                price,
                lastUpdated: new Date()
            };

            // Cache the result
            this.cache.set(symbol.toUpperCase(), stockPrice);

            return stockPrice;

        } catch (error) {
            console.error(`Failed to fetch price for ${symbol}:`, error);
            throw new Error(`Unable to fetch price for ${symbol}. Please check the CafeF URL.`);
        }
    }

    /**
     * Parse price from CafeF HTML content
     * Looks for pattern: "Giá cổ phiếu ... : 27,100 VNĐ"
     */
    /**
     * Parse price from CafeF HTML content
     * Looks for pattern: "Giá cổ phiếu ... : 27,100 VNĐ" or specific HTML classes
     */
    private parsePrice(html: string): number {
        // 1. Try JSON-LD or meta tags (most reliable if present)
        const metaPriceMatch = html.match(/"price":\s*"?([\d,]+(\.\d+)?)"?/i);
        if (metaPriceMatch && metaPriceMatch[1]) {
            return this.cleanPrice(metaPriceMatch[1]);
        }

        // 2. Try specific HTML elements often used by CafeF
        // <span class="d_price_change ...">27.10</span>
        // The price might be inside a span with class 'd_price_change' or similar
        const dPriceMatch = html.match(/class=["']d_price_change[^"']*["'][^>]*>\s*([\d,]+(\.\d+)?)\s*</i);
        if (dPriceMatch && dPriceMatch[1]) {
            return this.cleanPrice(dPriceMatch[1]);
        }

        // 3. Try broader patterns
        const patterns = [
            /Giá cổ phiếu[^:]*:\s*([\d,]+(\.\d+)?)\s*VN/i,  // Meta description
            /giá:\s*([\d,]+(\.\d+)?)/i,                        // Alternative text
        ];

        for (const pattern of patterns) {
            const match = html.match(pattern);
            if (match && match[1]) {
                return this.cleanPrice(match[1]);
            }
        }

        throw new Error('Price not found in page content');
    }

    private cleanPrice(priceStr: string): number {
        // Remove all non-digit characters except dot (CafeF uses dot or comma depending on context, usually comma for thousands in text, dot in some data)
        // Adjusting for Vietnam locale:
        // Text: 27,100 -> 27100
        // Data: 27.1 -> 27100 (sometimes represented as thousands)

        // Simple heuristic: remove commas, keep dots if it looks like a decimal, but for VN stocks usually it's integer thousands
        // If string contains comma, it's likely a thousand separator in VN text context (e.g., 27,100)

        // CafeF often uses "27.1" to mean 27,100 for visual display, but in meta data it might be different.
        // Let's assume standard number parsing after removing commas.

        const cleanStr = priceStr.replace(/,/g, '');
        let price = parseFloat(cleanStr);

        // Heuristic: If price is small (< 200), it might be in 'thousands' unit (e.g., 27.1 = 27,100)
        // Most VN stocks are > 1000 VND.
        // But some penny stocks are < 1000.
        // CafeF usually displays prices in 'thousands' on the UI (e.g., 27.10).
        // Let's check the raw string. If it was "27,100" -> 27100 (OK).
        // If it was "27.10" -> 27.1 -> likely 27100.

        if (!isNaN(price) && price > 0) {
            // If price is very small, it might be in 'thousands' unit
            if (price < 1000) {
                // Check if it's a very low penny stock or just scaled
                // For safety, let's treat < 500 as potentially scaled x1000 UNLESS it's clearly a small value context
                // This is a bit risky without more context, but standard for CafeF display.
                // However, the meta description usually says "27,100".
                if (price < 200) {
                    // likely in thousands, e.g. 27.1
                    price = price * 1000;
                }
            }
            return price;
        }
        return 0;
    }

    /**
     * Get cached price if still valid
     */
    private getCachedPrice(symbol: string): StockPrice | null {
        const cached = this.cache.get(symbol.toUpperCase());

        if (!cached) {
            return null;
        }

        const age = Date.now() - cached.lastUpdated.getTime();

        if (age > this.CACHE_DURATION_MS) {
            this.cache.delete(symbol.toUpperCase());
            return null;
        }

        return cached;
    }

    /**
     * Batch update multiple stocks
     */
    async fetchMultiplePrices(stocks: Array<{ symbol: string, cafefUrl: string }>): Promise<StockPrice[]> {
        const promises = stocks.map(stock =>
            this.fetchPrice(stock.cafefUrl, stock.symbol)
        );

        return Promise.all(promises);
    }

    /**
     * Clear all cached prices
     */
    clearCache(): void {
        this.cache.clear();
    }
}

// Singleton instance
export const stockPriceService = new StockPriceService();
