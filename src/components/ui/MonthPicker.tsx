import { useState, useRef, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react';

interface MonthPickerProps {
    value: string; // Format: "YYYY-MM"
    onChange: (value: string) => void;
    minDate?: string; // Format: "YYYY-MM"
    maxDate?: string; // Format: "YYYY-MM"
    className?: string;
}

export function MonthPicker({ value, onChange, minDate, maxDate, className = '' }: MonthPickerProps) {
    const [isOpen, setIsOpen] = useState(false);

    // Parse initial value
    const [year, month] = value.split('-').map(Number);

    // Local state for navigation (independent of selection)
    const [navYear, setNavYear] = useState(year);

    const containerRef = useRef<HTMLDivElement>(null);

    // Sync navYear when value changes externally
    useEffect(() => {
        const [y] = value.split('-').map(Number);
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setNavYear(y);
    }, [value]);

    // Click outside to close
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const months = [
        'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
    ];

    const handleMonthSelect = (monthIndex: number) => {
        const monthStr = (monthIndex + 1).toString().padStart(2, '0');
        const newValue = `${navYear}-${monthStr}`;

        // Check constraints
        if (minDate && newValue < minDate) return;
        if (maxDate && newValue > maxDate) return;

        onChange(newValue);
        setIsOpen(false);
    };

    const isMonthDisabled = (y: number, m: number) => {
        const dateStr = `${y}-${(m + 1).toString().padStart(2, '0')}`;
        if (minDate && dateStr < minDate) return true;
        if (maxDate && dateStr > maxDate) return true;
        return false;
    };

    const currentMonthName = months[month - 1] || '';

    return (
        <div className={`relative inline-block ${className}`} ref={containerRef}>
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium bg-background border rounded-md shadow-sm hover:bg-muted transition-colors focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
                <CalendarIcon className="w-4 h-4 text-muted-foreground" />
                <span>{currentMonthName} {year}</span>
            </button>

            {isOpen && (
                <div className="absolute z-50 mt-2 right-0 w-64 bg-popover border rounded-lg shadow-lg p-4 animate-in fade-in zoom-in-95 duration-200">
                    {/* Header */}
                    <div className="flex items-center justify-between mb-4">
                        <button
                            onClick={() => setNavYear(prev => prev - 1)}
                            className="p-1 hover:bg-muted rounded-full transition-colors"
                        >
                            <ChevronLeft className="w-4 h-4" />
                        </button>
                        <span className="font-semibold text-lg">{navYear}</span>
                        <button
                            onClick={() => setNavYear(prev => prev + 1)}
                            className="p-1 hover:bg-muted rounded-full transition-colors"
                        >
                            <ChevronRight className="w-4 h-4" />
                        </button>
                    </div>

                    {/* Months Grid */}
                    <div className="grid grid-cols-3 gap-2">
                        {months.map((m, index) => {
                            const isSelected = year === navYear && (month - 1) === index;
                            const disabled = isMonthDisabled(navYear, index);

                            return (
                                <button
                                    key={m}
                                    onClick={() => handleMonthSelect(index)}
                                    disabled={disabled}
                                    className={`
                                        py-2 text-sm rounded-md transition-all
                                        ${isSelected
                                            ? 'bg-primary text-primary-foreground font-medium shadow-sm'
                                            : 'hover:bg-muted text-foreground'
                                        }
                                        ${disabled ? 'opacity-30 cursor-not-allowed hover:bg-transparent' : ''}
                                    `}
                                >
                                    {m}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
