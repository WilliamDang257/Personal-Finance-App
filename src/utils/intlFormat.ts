/**
 * Internationalized formatting utilities using the Intl API.
 * 
 * Provides locale-aware number, currency, and date formatting
 * with proper handling of Vietnamese đồng (no decimals), 
 * Korean won, and standard USD/EUR.
 */

const localeMap: Record<string, string> = {
    en: 'en-US',
    vi: 'vi-VN',
    ko: 'ko-KR',
};

/**
 * Format a number as currency using Intl.NumberFormat.
 * Respects locale-specific conventions:
 * - VND: no decimals (1,000,000 ₫)
 * - USD: 2 decimals ($1,000.00)
 * - KRW: no decimals (₩1,000,000)
 */
export function formatCurrency(
    amount: number,
    currency = 'VND',
    locale = 'vi'
): string {
    const resolvedLocale = localeMap[locale] || locale;
    const noDecimalCurrencies = ['VND', 'KRW', 'JPY'];

    return new Intl.NumberFormat(resolvedLocale, {
        style: 'currency',
        currency,
        minimumFractionDigits: noDecimalCurrencies.includes(currency) ? 0 : 2,
        maximumFractionDigits: noDecimalCurrencies.includes(currency) ? 0 : 2,
    }).format(amount);
}

/**
 * Format a number with locale-appropriate grouping.
 */
export function formatNumber(
    value: number,
    locale = 'vi',
    options?: Intl.NumberFormatOptions
): string {
    const resolvedLocale = localeMap[locale] || locale;
    return new Intl.NumberFormat(resolvedLocale, options).format(value);
}

/**
 * Format a percentage.
 */
export function formatPercent(
    value: number,
    locale = 'vi',
    decimals = 1
): string {
    const resolvedLocale = localeMap[locale] || locale;
    return new Intl.NumberFormat(resolvedLocale, {
        style: 'percent',
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
    }).format(value / 100);
}

/**
 * Format a date using Intl.DateTimeFormat.
 */
export function formatDate(
    date: Date | string | number,
    locale = 'vi',
    options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' }
): string {
    const resolvedLocale = localeMap[locale] || locale;
    const dateObj = date instanceof Date ? date : new Date(date);
    return new Intl.DateTimeFormat(resolvedLocale, options).format(dateObj);
}

/**
 * Format a date using an explicit pattern string (DD/MM/YYYY, MM/DD/YYYY, YYYY-MM-DD).
 * Falls back to locale-aware formatting when no pattern is provided.
 */
export function formatDatePattern(
    date: Date | string | number,
    pattern?: 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD',
    locale = 'vi'
): string {
    const dateObj = date instanceof Date ? date : new Date(date);
    if (isNaN(dateObj.getTime())) return String(date);

    const dd = String(dateObj.getDate()).padStart(2, '0');
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    const yyyy = String(dateObj.getFullYear());

    switch (pattern) {
        case 'DD/MM/YYYY': return `${dd}/${mm}/${yyyy}`;
        case 'MM/DD/YYYY': return `${mm}/${dd}/${yyyy}`;
        case 'YYYY-MM-DD': return `${yyyy}-${mm}-${dd}`;
        default: return formatDate(dateObj, locale);
    }
}

/**
 * Format a number according to an explicit number format preference.
 * 'comma-dot' → 1,000,000.00 (en-US style)
 * 'dot-comma' → 1.000.000,00 (vi-VN / de-DE style)
 */
export function formatNumberWithStyle(
    value: number,
    style: 'comma-dot' | 'dot-comma' | undefined,
    fallbackLocale = 'vi'
): string {
    if (!style) return formatNumber(value, fallbackLocale);
    const locale = style === 'comma-dot' ? 'en-US' : 'de-DE';
    return new Intl.NumberFormat(locale).format(value);
}

/**
 * Format relative time (e.g., "2 hours ago", "in 3 days").
 */
export function formatRelativeTime(
    date: Date | string | number,
    locale = 'vi'
): string {
    const resolvedLocale = localeMap[locale] || locale;
    const dateObj = date instanceof Date ? date : new Date(date);
    const now = new Date();
    const diffMs = dateObj.getTime() - now.getTime();
    const diffSec = Math.round(diffMs / 1000);
    const diffMin = Math.round(diffSec / 60);
    const diffHour = Math.round(diffMin / 60);
    const diffDay = Math.round(diffHour / 24);

    const rtf = new Intl.RelativeTimeFormat(resolvedLocale, { numeric: 'auto' });

    if (Math.abs(diffDay) >= 1) return rtf.format(diffDay, 'day');
    if (Math.abs(diffHour) >= 1) return rtf.format(diffHour, 'hour');
    if (Math.abs(diffMin) >= 1) return rtf.format(diffMin, 'minute');
    return rtf.format(diffSec, 'second');
}
