import type { Asset } from '../types';

export type AssetCategory = 'cash' | 'investment' | 'receivable' | 'lending' | 'liabilities' | 'other';

export function classifyAsset(asset: Asset): AssetCategory {
    const t = asset.type;
    const bucket = asset.bucket;

    // Explicit type checks first — handles all known string variants including localized
    if (t === 'lending' || t === 'Cho vay') return 'lending';
    if (t === 'receivable' || t === 'Phải thu') return 'receivable';
    if (t === 'other' || t === 'Other Asset' || t === 'Tài sản khác') return 'other';
    if (['payable', 'loan', 'credit'].includes(t)) return 'liabilities';
    if (['Cash', 'Bank Deposit', 'saving', 'cash', 'Tiền mặt', 'Tiền gửi ngân hàng', 'Tiết kiệm'].includes(t)) return 'cash';
    if (['Stock', 'Bond', 'Fund certificate', 'Gold', 'Crypto', 'Business', 'investment',
         'Cổ phiếu', 'Trái phiếu', 'Chứng chỉ quỹ', 'Vàng', 'Tiền điện tử', 'Kinh doanh'].includes(t)) return 'investment';

    // Bucket-based fallback for saved assets with custom types
    if (bucket === 'payable') return 'liabilities';
    if (bucket === 'receivable') return t === 'lending' ? 'lending' : 'receivable';
    if (bucket === 'investment') return 'investment';
    if (bucket === 'other') return 'other';
    if (bucket === 'cash' && ['Cash', 'Bank Deposit', 'saving', 'cash'].includes(t)) return 'cash';

    return 'other';
}
