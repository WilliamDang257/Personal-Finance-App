import { useCallback } from 'react';
import { useStore } from './useStore';
import { formatCurrency as intlFormatCurrency, formatDatePattern } from '../utils/intlFormat';

export function useCurrency() {
    const settings = useStore((state) => state.settings);

    const activeSpaceObj = settings.spaces.find(s => s.id === settings.activeSpace);

    const currency = activeSpaceObj?.currency || settings.currency || 'VND';
    const language = settings.language || 'vi';
    const dateFormat = activeSpaceObj?.dateFormat;
    const numberFormat = activeSpaceObj?.numberFormat;

    const format = useCallback(
        (amount: number) => intlFormatCurrency(amount, currency, language),
        [currency, language]
    );

    const formatDate = useCallback(
        (date: Date | string | number) => formatDatePattern(date, dateFormat, language),
        [dateFormat, language]
    );

    return { format, formatDate, currency, language, dateFormat, numberFormat };
}
