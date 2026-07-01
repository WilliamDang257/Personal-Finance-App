
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../../hooks/useStore';
import { useTranslation } from '../../hooks/useTranslation';
import { GeneralSettings } from './components/GeneralSettings';
import { SecuritySettings } from './components/SecuritySettings';
import { AISettings } from './components/AISettings';
import { DnseApiSettings } from './components/DnseApiSettings';
import { Settings, Shield, Sparkles, Users, ChevronRight } from 'lucide-react';

export function SettingsPage() {
    const { t } = useTranslation();
    const { settings, updateSettings } = useStore();
    const [activeTab, setActiveTab] = useState<'appearance' | 'security' | 'ai'>('appearance');

    const tabs = [
        { id: 'appearance', label: 'Appearance', icon: Settings },
        { id: 'security', label: 'Security', icon: Shield },
        { id: 'ai', label: 'AI & Integrations', icon: Sparkles },
    ] as const;

    const activeSpace = settings.spaces.find(s => s.id === settings.activeSpace);

    return (
        <div className="p-6 space-y-6">
            <div>
                <h2 className="text-3xl font-bold tracking-tight">{t.settings.title}</h2>
                <p className="text-muted-foreground mt-2">{t.settings.subtitle}</p>
            </div>

            {/* Space Settings link — always visible */}
            <Link
                to="/settings/space"
                className="flex items-center justify-between p-4 rounded-xl border bg-card shadow-sm hover:bg-accent/50 transition-colors group"
            >
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <Users className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                        <p className="font-medium text-sm">Space Settings</p>
                        <p className="text-xs text-muted-foreground">
                            {activeSpace?.name || 'Personal'} · currency, categories, members, data &amp; sync
                        </p>
                    </div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
            </Link>

            {/* Tab bar */}
            <div className="flex space-x-1 rounded-xl bg-muted p-1">
                {tabs.map((tab) => {
                    const Icon = tab.icon;
                    return (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`flex-1 flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-all ${
                                activeTab === tab.id
                                    ? 'bg-background text-foreground shadow-sm'
                                    : 'text-muted-foreground hover:bg-background/50 hover:text-foreground'
                            }`}
                        >
                            <Icon className="h-4 w-4" />
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            <div className="space-y-6">
                {activeTab === 'appearance' && (
                    <div className="max-w-lg">
                        <GeneralSettings settings={settings} updateSettings={updateSettings} t={t} />
                    </div>
                )}

                {activeTab === 'security' && (
                    <div className="max-w-lg">
                        <SecuritySettings settings={settings} updateSettings={updateSettings} t={t} />
                    </div>
                )}

                {activeTab === 'ai' && (
                    <div className="max-w-2xl space-y-6">
                        <AISettings />
                        <DnseApiSettings settings={settings} updateSettings={updateSettings} />
                    </div>
                )}
            </div>
        </div>
    );
}

