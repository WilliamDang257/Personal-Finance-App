/**
 * CafeF Service - Helper for verifying stock URLs
 * 
 * Scans standard CafeF URL patterns to find the correct link for a symbol.
 * Works client-side assuming CafeF supports CORS (verified via curl).
 */

export const cafeFService = {
    /**
     * Find the valid CafeF URL for a stock symbol
     * Probes HOSE, HNX, and UPCOM endpoints.
     * @param symbol Stock symbol (e.g., HPG, SHB)
     * @returns The valid URL or null if not found
     */
    async findStockUrl(symbol: string): Promise<string | null> {
        if (!symbol) return null;

        const cleanSymbol = symbol.trim().toUpperCase();

        // CafeF URL patterns to try
        // Note: s.cafef.vn usually redirects to the correct cafef.vn/du-lieu/... URL
        // We use s.cafef.vn sites because they are stable entry points
        const patterns = [
            `https://s.cafef.vn/hose/${cleanSymbol}.chn`,
            `https://s.cafef.vn/hastc/${cleanSymbol}.chn`,
            `https://s.cafef.vn/upcom/${cleanSymbol}.chn`
        ];

        try {
            // Try to fetch HEAD for all patterns in parallel
            // We use no-cors mode initially if we just want to trigger a redirect check, 
            // but to be sure we get a 200/404 we need standard fetch.
            // Earlier verification showed Access-Control-Allow-Origin: * is present on cafef.vn

            // We'll use a race-like approach but we need to wait for success, not just first result (which could be 404)
            // So we use Promise.any (if available) or manual loop

            for (const url of patterns) {
                try {
                    const response = await fetch(url, { method: 'HEAD' });
                    if (response.ok) {
                        return response.url; // Return the final URL (after redirect)
                    }
                } catch (e) {
                    // Ignore network errors/cors errors for a specific URL and try next
                    console.warn(`[CafeFService] Failed to probe ${url}`, e);
                }
            }

            return null;
        } catch (error) {
            console.error('[CafeFService] Error finding stock URL:', error);
            return null;
        }
    }
};
