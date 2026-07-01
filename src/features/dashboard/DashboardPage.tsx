import { NetWorthCard } from './NetWorthCard';
import { CashFlowChart } from './CashFlowChart';
import { CategoryBreakdown } from './CategoryBreakdown';
import { AssetAllocationChart } from '../assets/AssetAllocationChart';
import { BudgetProgressCard } from './BudgetProgressCard';
import { PeriodCashFlowCard } from './PeriodCashFlowCard';
import { RecentTransactions } from './RecentTransactions';

import { useState } from 'react';
import { useTranslation } from '../../hooks/useTranslation';
import { ReportExportModal } from './ReportExportModal';
import { Download, ArrowLeft, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const containerVariants = {
    hidden: {},
    visible: { transition: { staggerChildren: 0.08 } },
};

const itemVariants = {
    hidden: { opacity: 0, y: 18 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] as [number, number, number, number] } },
};

export function DashboardPage() {
    const { t } = useTranslation();
    const now = new Date();
    const [selectedYear, setSelectedYear] = useState(now.getFullYear());
    const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
    const [viewMode, setViewMode] = useState<'year' | 'month'>('year');
    const [isReportModalOpen, setIsReportModalOpen] = useState(false);

    const selectedDate = new Date(selectedYear, selectedMonth, 1);
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    return (
        <div id="dashboard-overview" className="p-4 md:p-6 space-y-6">
            {/* Header */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div id="dashboard-header">
                    <h2 className="text-3xl font-bold tracking-tight">{t.dashboard.title}</h2>
                    <p className="text-muted-foreground mt-1">{t.dashboard.subtitle}</p>
                </div>

                <div className="flex flex-wrap gap-2 items-center">
                    <button
                        onClick={() => setIsReportModalOpen(true)}
                        className="flex items-center gap-2 px-3 py-2 bg-secondary text-secondary-foreground rounded-lg hover:bg-secondary/80 transition-colors text-sm font-medium"
                    >
                        <Download className="w-4 h-4" />
                        <span className="hidden sm:inline">Export</span>
                    </button>

                    {/* Year / Month toggle */}
                    <div className="flex items-center gap-0.5 bg-muted rounded-lg p-1 text-sm">
                        <button
                            onClick={() => setViewMode('year')}
                            className={`px-3 py-1.5 rounded-md font-medium transition-all duration-200 ${
                                viewMode === 'year'
                                    ? 'bg-card shadow-sm text-foreground'
                                    : 'text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            Year
                        </button>
                        <button
                            onClick={() => setViewMode('month')}
                            className={`px-3 py-1.5 rounded-md font-medium transition-all duration-200 ${
                                viewMode === 'month'
                                    ? 'bg-card shadow-sm text-foreground'
                                    : 'text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            Month
                        </button>
                    </div>

                    {/* Year navigator */}
                    <div className="flex items-center gap-0.5 bg-card border rounded-lg p-1 shadow-sm">
                        <button
                            onClick={() => setSelectedYear(y => y - 1)}
                            className="p-1.5 hover:bg-muted rounded-md transition-colors"
                            title="Previous Year"
                        >
                            <ArrowLeft className="h-4 w-4" />
                        </button>
                        <span className="min-w-[48px] text-center text-sm font-semibold">
                            {selectedYear}
                        </span>
                        <button
                            onClick={() => setSelectedYear(y => Math.min(y + 1, currentYear))}
                            disabled={selectedYear >= currentYear}
                            className="p-1.5 hover:bg-muted rounded-md transition-colors disabled:opacity-30 disabled:hover:bg-transparent"
                            title="Next Year"
                        >
                            <ArrowRight className="h-4 w-4" />
                        </button>
                    </div>
                </div>
            </div>

            {/* Month picker */}
            <AnimatePresence>
                {viewMode === 'month' && (
                    <motion.div
                        key="month-picker"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                    >
                        <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5 pt-1">
                            {MONTHS.map((m, i) => {
                                const isFuture = selectedYear === currentYear && i > currentMonth;
                                const isSelected = selectedMonth === i;
                                return (
                                    <button
                                        key={m}
                                        disabled={isFuture}
                                        onClick={() => setSelectedMonth(i)}
                                        className={`py-1.5 rounded-lg text-xs font-medium transition-all duration-200 border ${
                                            isSelected
                                                ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                                                : isFuture
                                                ? 'opacity-30 cursor-not-allowed bg-transparent border-transparent text-muted-foreground'
                                                : 'bg-card border-border text-muted-foreground hover:bg-muted hover:text-foreground'
                                        }`}
                                    >
                                        {m}
                                    </button>
                                );
                            })}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Dashboard sections — staggered entrance */}
            <motion.div
                variants={containerVariants}
                initial="hidden"
                animate="visible"
                className="space-y-6"
            >
                {/* Row 1: Net Worth (2/3) | Cash Flow card (1/3) */}
                <motion.div variants={itemVariants} className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    <div className="lg:col-span-2">
                        <NetWorthCard selectedDate={selectedDate} />
                    </div>
                    <div className="lg:col-span-1">
                        <PeriodCashFlowCard selectedDate={selectedDate} viewMode={viewMode} />
                    </div>
                </motion.div>

                {/* Row 2: Budget (2/3) | Recent Transactions (1/3) */}
                <motion.div variants={itemVariants} className="grid gap-6 lg:grid-cols-3">
                    <div className="lg:col-span-2">
                        <BudgetProgressCard selectedDate={selectedDate} viewMode={viewMode} />
                    </div>
                    <div className="lg:col-span-1">
                        <RecentTransactions selectedDate={selectedDate} viewMode={viewMode} />
                    </div>
                </motion.div>

                {/* Row 3: Category Spending | Asset Allocation */}
                <motion.div variants={itemVariants} className="grid gap-6 md:grid-cols-2">
                    <div className="rounded-xl border bg-card shadow-sm p-4 md:p-6">
                        <h3 className="font-semibold leading-none tracking-tight mb-4">
                            {viewMode === 'year'
                                ? `Category Spending (${selectedYear})`
                                : `Category Spending — ${MONTHS[selectedMonth]}`}
                        </h3>
                        <CategoryBreakdown selectedDate={selectedDate} viewMode={viewMode} />
                    </div>
                    <div className="rounded-xl border bg-card shadow-sm p-4 md:p-6">
                        <h3 className="font-semibold leading-none tracking-tight mb-4">Overall Allocation</h3>
                        <div className="h-[300px] md:h-[350px]">
                            <AssetAllocationChart mode="summary" includeLiabilities={true} />
                        </div>
                    </div>
                </motion.div>

                {/* Row 4: Cash Flow Chart */}
                <motion.div variants={itemVariants} className="rounded-xl border bg-card shadow-sm p-4 md:p-6">
                    <h3 className="font-semibold mb-4">
                        {viewMode === 'year'
                            ? `Cash Flow (${selectedYear})`
                            : `Cash Flow — ${MONTHS[selectedMonth]} ${selectedYear}`}
                    </h3>
                    <div className="h-[300px] md:h-[350px]">
                        <CashFlowChart selectedDate={selectedDate} viewMode={viewMode} />
                    </div>
                </motion.div>
            </motion.div>

            {isReportModalOpen && <ReportExportModal onClose={() => setIsReportModalOpen(false)} />}
        </div>
    );
}
