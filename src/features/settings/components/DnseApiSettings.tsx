import { useState } from 'react';
import type { AppSettings } from '../../../types';

interface Props {
    settings: AppSettings;
    updateSettings: (s: Partial<AppSettings>) => void;
}

export function DnseApiSettings({ settings, updateSettings }: Props) {
    const [showSecret, setShowSecret] = useState(false);
    const apiKey = settings.dnse?.apiKey ?? '';
    const apiSecret = settings.dnse?.apiSecret ?? '';

    return (
        <div className="rounded-xl border bg-card p-6 shadow-sm">
            <h3 className="font-semibold mb-1 flex items-center gap-2">
                <TrendingUpIcon className="h-4 w-4" />
                DNSE OpenAPI
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
                Enter your DNSE credentials to enable automatic stock price sync on the Investments page.
            </p>
            <div className="space-y-3">
                <div className="space-y-1">
                    <label className="text-sm font-medium">API Key</label>
                    <input
                        type="text"
                        value={apiKey}
                        onChange={e => updateSettings({ dnse: { ...settings.dnse, apiKey: e.target.value.trim() } })}
                        placeholder="eyJvcmciOiJkbnNlIiwi..."
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                </div>
                <div className="space-y-1">
                    <label className="text-sm font-medium">API Secret</label>
                    <div className="flex gap-2">
                        <input
                            type={showSecret ? 'text' : 'password'}
                            value={apiSecret}
                            onChange={e => updateSettings({ dnse: { ...settings.dnse, apiSecret: e.target.value.trim() } })}
                            placeholder="Your DNSE API secret"
                            className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring"
                        />
                        <button
                            type="button"
                            onClick={() => setShowSecret(s => !s)}
                            className="px-3 py-2 rounded-md border border-input text-xs text-muted-foreground hover:bg-muted"
                        >
                            {showSecret ? 'Hide' : 'Show'}
                        </button>
                    </div>
                </div>
                {apiKey && apiSecret && (
                    <p className="text-xs text-emerald-600 dark:text-emerald-400">
                        ✓ DNSE credentials saved — go to Investments and click "Sync DNSE" to fetch prices.
                    </p>
                )}
            </div>
        </div>
    );
}

function TrendingUpIcon({ className }: { className?: string }) {
    return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
            <polyline points="16 7 22 7 22 13" />
        </svg>
    );
}
