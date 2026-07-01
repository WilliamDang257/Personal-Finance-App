const BASE_URL = 'https://openapi.dnse.com.vn';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDateHeader(date: Date): string {
    const pad = (v: number) => String(v).padStart(2, '0');
    return `${DAY_NAMES[date.getUTCDay()]}, ${pad(date.getUTCDate())} ${MONTH_NAMES[date.getUTCMonth()]} ${date.getUTCFullYear()} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())} +0000`;
}

function randomNonce(): string {
    return crypto.randomUUID().replace(/-/g, '');
}

async function buildHmacSignature(secret: string, method: string, path: string, dateValue: string, nonce: string): Promise<string> {
    const signingString = `(request-target): ${method.toLowerCase()} ${path}\ndate: ${dateValue}\nnonce: ${nonce}`;
    const keyBytes = new TextEncoder().encode(secret);
    const msgBytes = new TextEncoder().encode(signingString);

    const cryptoKey = await crypto.subtle.importKey(
        'raw', keyBytes,
        { name: 'HMAC', hash: 'SHA-256' },
        false, ['sign']
    );
    const signatureBytes = await crypto.subtle.sign('HMAC', cryptoKey, msgBytes);
    const base64 = btoa(String.fromCharCode(...new Uint8Array(signatureBytes)));
    return encodeURIComponent(base64);
}

async function makeAuthHeaders(apiKey: string, apiSecret: string, method: string, path: string): Promise<Record<string, string>> {
    const dateValue = formatDateHeader(new Date());
    const nonce = randomNonce();
    const signature = await buildHmacSignature(apiSecret, method, path, dateValue, nonce);

    const signatureHeader = `Signature keyId="${apiKey}",algorithm="hmac-sha256",headers="(request-target) date",signature="${signature}",nonce="${nonce}"`;

    return {
        'Date': dateValue,
        'X-Signature': signatureHeader,
        'x-api-key': apiKey,
        'Accept': 'application/json',
    };
}

export interface DnseSecdef {
    marketId: string;
    boardId: string;
    symbol: string;
    basicPrice: number;   // reference price (giá tham chiếu)
    ceilingPrice: number; // ceiling (giá trần)
    floorPrice: number;   // floor (giá sàn)
    securityStatus: string;
    securityGroupId: string; // ST=stock, FU=futures, EF=ETF, etc.
}

class DnseService {
    /** Fetch reference/ceiling/floor price for a symbol using API key + secret */
    async getSecurityDefinition(symbol: string, apiKey: string, apiSecret: string): Promise<DnseSecdef[]> {
        const path = `/price/${symbol.toUpperCase()}/secdef`;
        const headers = await makeAuthHeaders(apiKey, apiSecret, 'GET', path);

        const response = await fetch(`${BASE_URL}${path}`, { headers });

        if (!response.ok) {
            const text = await response.text().catch(() => '');
            throw new Error(`DNSE API error ${response.status}: ${text}`);
        }

        return response.json();
    }

    /** Returns the basicPrice (reference price) for the given symbol, or null on failure */
    async getPrice(symbol: string, apiKey: string, apiSecret: string): Promise<number | null> {
        const results = await this.getSecurityDefinition(symbol, apiKey, apiSecret);
        // G1 (lot board) entry is the standard one
        const lotBoard = results.find(r => r.boardId === 'G1') ?? results[0];
        return lotBoard?.basicPrice ?? null;
    }
}

export const dnseService = new DnseService();
