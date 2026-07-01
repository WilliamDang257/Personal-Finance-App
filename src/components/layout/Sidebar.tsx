import { useState, useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { LayoutDashboard, Wallet, PieChart, Target, Settings, Sliders, DollarSign, TrendingUp, ChevronDown, ChevronRight, Briefcase, Bell, HelpCircle, History, Calculator, Users } from 'lucide-react';
import { useStore } from '../../hooks/useStore';
import { useTranslation } from '../../hooks/useTranslation';
import { cn } from '../../lib/utils';
import { SpaceSelector } from '../space';
import { HUH_CAT_GIF } from '../../assets/images';

interface SidebarProps {
    className?: string;
    onClose?: () => void;
    idPrefix?: string;
}

export function Sidebar({ className, onClose, idPrefix = '' }: SidebarProps) {
    const { settings, activeGuide, currentStep } = useStore();
    const { t } = useTranslation();
    const location = useLocation();
    const [expandedItems, setExpandedItems] = useState<string[]>(['my-assets']);

    const toggleExpand = (id: string, e: React.MouseEvent) => {
        e.preventDefault();
        setExpandedItems(prev =>
            prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
        );
    };

    const handleLinkClick = () => {
        if (onClose) {
            onClose();
        }
    };

    // Auto-expand for Guide Tour
    useEffect(() => {
        if (activeGuide === 'main-tour') {
            // Steps 3, 4, 5 are sub-items under 'my-assets' (Investments, Assets, Liabilities)
            if (currentStep >= 3 && currentStep <= 5) {
                if (!expandedItems.includes('my-assets')) {
                    // eslint-disable-next-line react-hooks/set-state-in-effect
                    setExpandedItems(prev => [...prev, 'my-assets']);
                }
            }
        }
    }, [activeGuide, currentStep, expandedItems]);

    const navItems = [
        { id: 'nav-dashboard', icon: LayoutDashboard, label: t.dashboard.title, path: '/', color: 'text-blue-500' },
        { id: 'nav-transactions', icon: Wallet, label: t.transactions.title, path: '/transactions', color: 'text-emerald-500' },
        {
            id: 'my-assets',
            icon: Briefcase,
            label: t.nav.myAsset,
            path: '#',
            color: 'text-indigo-500',
            children: [
                { id: 'nav-assets-cash', icon: PieChart, label: t.assets.myCash, path: '/assets/cash', color: 'text-teal-500' },
                { id: 'nav-assets-receivable', icon: DollarSign, label: t.assets.moneyOwed, path: '/assets/receivable', color: 'text-cyan-500' },
                { id: 'nav-assets-debt', icon: DollarSign, label: t.assets.debt, path: '/assets/debt', color: 'text-rose-500' },
                { id: 'nav-investments', icon: TrendingUp, label: t.investments.title, path: '/investments', color: 'text-violet-500' },
                { id: 'nav-assets-other', icon: Briefcase, label: t.assets.otherAsset, path: '/assets/other', color: 'text-slate-500' },
            ]
        },
        { id: 'nav-budgets', icon: Target, label: t.budgets.title, path: '/budgets', color: 'text-amber-500' },
        { id: 'nav-simulator', icon: Calculator, label: 'Simulator', path: '/simulator', color: 'text-indigo-500' },
        { id: 'nav-gatherings', icon: Users, label: 'Gatherings', path: '/gatherings', color: 'text-pink-500' },
        { id: 'nav-reminders', icon: Bell, label: t.nav.reminders, path: '/reminders', color: 'text-orange-500' },
        { id: 'nav-activity', icon: History, label: t.nav.activityLog, path: '/activity', color: 'text-cyan-500' },
        { id: 'nav-space-settings', icon: Sliders, label: t.nav.spaceSettings, path: '/settings/space', color: 'text-slate-500' },
    ];

    const isChildActive = (children: { path: string }[]) => {
        return children.some(child => location.pathname === child.path);
    };

    return (
        <aside
            id={`${idPrefix}main-sidebar`}
            className={cn("hidden h-screen w-64 flex-col border-r bg-card text-card-foreground md:flex", className)}
            style={{ paddingTop: 'env(safe-area-inset-top)' }}
        >
            <div className="flex h-16 items-center gap-2 border-b px-6">
                <img src={HUH_CAT_GIF} alt="Logo" className="h-7 w-7 object-contain rounded-md" />
                <span className="text-lg font-bold text-primary">{settings.appName || t.app.title}</span>
            </div>

            {/* Space Selector */}
            <div className="p-2 border-b">
                <SpaceSelector />
            </div>

            <nav className="flex-1 space-y-1 p-2 overflow-y-auto">
                {navItems.map((item) => {
                    if (item.children) {
                        const isExpanded = expandedItems.includes(item.id!);
                        const hasActiveChild = isChildActive(item.children);

                        return (
                            <div key={item.id} className="space-y-1">
                                <button
                                    id={`${idPrefix}${item.id}`}
                                    onClick={(e) => toggleExpand(item.id!, e)}
                                    className={cn(
                                        "w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all hover:bg-accent hover:text-accent-foreground",
                                        hasActiveChild ? "text-foreground" : "text-muted-foreground"
                                    )}
                                >
                                    <div className="flex items-center gap-3">
                                        <item.icon className={cn("h-4 w-4", item.color)} />
                                        {item.label}
                                    </div>
                                    {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                                </button>
                                {isExpanded && (
                                    <div className="pl-4 space-y-1">
                                        {item.children.map((child) => (
                                            <NavLink
                                                key={child.path}
                                                id={`${idPrefix}${child.id}`}
                                                to={child.path}
                                                onClick={handleLinkClick}
                                                className={({ isActive }) =>
                                                    cn(
                                                        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all hover:bg-accent hover:text-accent-foreground",
                                                        isActive ? "bg-primary/10 text-primary border-r-2 border-primary rounded-r-none" : "text-muted-foreground"
                                                    )
                                                }
                                            >
                                                <child.icon className={cn("h-4 w-4", child.color)} />
                                                {child.label}
                                            </NavLink>
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    }

                    return (
                        <NavLink
                            key={item.path}
                            id={`${idPrefix}${item.id}`}
                            to={item.path}
                            onClick={handleLinkClick}
                            className={({ isActive }) =>
                                cn(
                                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all hover:bg-accent hover:text-accent-foreground",
                                    isActive ? "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground" : "text-muted-foreground"
                                )
                            }
                        >
                            <item.icon className={cn("h-4 w-4 transition-colors", item.color)} />
                            {item.label}
                        </NavLink>
                    );
                })}
            </nav>
            <div className="p-4 border-t space-y-2">

                <NavLink
                    to="/settings"
                    end
                    onClick={() => {
                        if (onClose) onClose();
                    }}
                    className={({ isActive }) =>
                        cn(
                            "w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all hover:bg-accent hover:text-accent-foreground",
                            isActive ? "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground" : "text-muted-foreground"
                        )
                    }
                >
                    <Settings className="h-4 w-4 text-slate-500" />
                    {t.settings.title}
                </NavLink>
                <NavLink
                    to="/user-guide"
                    onClick={() => {
                        if (onClose) onClose();
                    }}
                    className={({ isActive }) =>
                        cn(
                            "w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all hover:bg-accent hover:text-accent-foreground",
                            isActive ? "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground" : "text-muted-foreground"
                        )
                    }
                >
                    <HelpCircle className="h-4 w-4" />
                    {t.userGuide.title}
                </NavLink>
                <p id={`${idPrefix}app-version`} className="text-xs text-muted-foreground text-center pt-2 border-t">v1.0.0</p>
            </div>
        </aside>
    );
}
