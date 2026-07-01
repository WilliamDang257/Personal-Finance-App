import { describe, it, expect } from 'vitest';
import { formatCurrency, formatNumber, formatPercent, formatDate, formatRelativeTime } from '../intlFormat';

describe('intlFormat', () => {
    describe('formatCurrency', () => {
        it('formats VND without decimals', () => {
            const result = formatCurrency(1500000, 'VND', 'vi');
            // Vietnamese uses '.' as thousands separator, so just verify amount and currency symbol
            expect(result).toContain('1.500.000');
            expect(result).toContain('₫');
        });

        it('formats USD with 2 decimals', () => {
            const result = formatCurrency(1500.50, 'USD', 'en');
            expect(result).toContain('1,500.50');
        });

        it('formats KRW without decimals', () => {
            const result = formatCurrency(1500000, 'KRW', 'ko');
            expect(result).toContain('1,500,000');
        });

        it('handles zero', () => {
            const result = formatCurrency(0, 'VND', 'vi');
            expect(result).toContain('0');
        });

        it('handles negative amounts', () => {
            const result = formatCurrency(-500, 'USD', 'en');
            expect(result).toContain('500');
        });
    });

    describe('formatNumber', () => {
        it('formats with locale grouping', () => {
            const result = formatNumber(1234567.89, 'en');
            expect(result).toBe('1,234,567.89');
        });

        it('respects custom options', () => {
            const result = formatNumber(0.567, 'en', { style: 'percent' });
            expect(result).toContain('57');
        });
    });

    describe('formatPercent', () => {
        it('formats percentage', () => {
            const result = formatPercent(75.5, 'en', 1);
            expect(result).toContain('75.5');
            expect(result).toContain('%');
        });

        it('handles zero decimals', () => {
            const result = formatPercent(50, 'en', 0);
            expect(result).toContain('50');
        });
    });

    describe('formatDate', () => {
        it('formats date with locale', () => {
            const result = formatDate('2025-06-15', 'en');
            expect(result).toContain('Jun');
            expect(result).toContain('15');
            expect(result).toContain('2025');
        });

        it('accepts Date object', () => {
            const result = formatDate(new Date(2025, 0, 1), 'en');
            expect(result).toContain('Jan');
        });

        it('accepts timestamp', () => {
            const result = formatDate(1700000000000, 'en');
            expect(result).toContain('2023');
        });
    });

    describe('formatRelativeTime', () => {
        it('returns relative string for past dates', () => {
            const pastDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
            const result = formatRelativeTime(pastDate, 'en');
            expect(result).toContain('2');
            expect(result.toLowerCase()).toContain('day');
        });

        it('returns relative string for recent past', () => {
            const recentPast = new Date(Date.now() - 3 * 60 * 60 * 1000);
            const result = formatRelativeTime(recentPast, 'en');
            expect(result).toContain('3');
            expect(result.toLowerCase()).toContain('hour');
        });
    });
});
