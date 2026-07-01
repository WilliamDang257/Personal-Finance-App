import { useState } from 'react';
import { Sparkles, Shield, Plus, Moon, Sun, Trash2 } from 'lucide-react';
import { useStore } from '../../../hooks/useStore';
import { showToast } from '../../../hooks/useToast';

export function AISettings() {
    const { settings, updateSettings } = useStore();
    const [showAdvanced, setShowAdvanced] = useState(false);
    const isEnabled = settings.chat?.enabled ?? false;

    const toggleEnabled = () => {
        updateSettings({
            chat: {
                ...settings.chat,
                enabled: !isEnabled,
                provider: 'gemini',
                enableProactive: settings.chat?.enableProactive ?? false
            }
        });
    };
    const [newKey, setNewKey] = useState('');
    const [showKey, setShowKey] = useState<Record<string, boolean>>({});

    const addKey = () => {
        if (!newKey.trim()) return;
        const currentKeys = settings.geminiApiKeys || [];
        // Basic duplicate check
        if (currentKeys.includes(newKey.trim())) {
            showToast('warning', 'Key already exists');
            return;
        }
        // Use type assertion to handle potential type mismatch if interface isn't updated everywhere yet
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const updatedSettings: any = { geminiApiKeys: [...currentKeys, newKey.trim()] };
        updateSettings(updatedSettings);
        setNewKey('');
    };

    const removeKey = (keyToRemove: string) => {
        if (!confirm('Are you sure you want to remove this API key?')) return;
        const currentKeys = settings.geminiApiKeys || [];
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const updatedSettings: any = { geminiApiKeys: currentKeys.filter(k => k !== keyToRemove) };
        updateSettings(updatedSettings);
    };

    const toggleShowKey = (key: string) => {
        setShowKey(prev => ({ ...prev, [key]: !prev[key] }));
    };

    return (
        <div className="rounded-xl border bg-card p-6 shadow-sm">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
                <Sparkles className="h-4 w-4" />
                AI Assistant Settings
            </h3>

            <div className="space-y-6">
                {/* Main Toggle */}
                <div className="flex items-center justify-between p-4 bg-muted/30 rounded-lg border">
                    <div className="space-y-0.5">
                        <label className="text-sm font-medium">Enable AI Chatbot</label>
                        <p className="text-xs text-muted-foreground">
                            Allow the AI to analyze your financial data and answer questions.
                        </p>
                    </div>
                    <button
                        role="switch"
                        aria-checked={isEnabled}
                        onClick={toggleEnabled}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 ${isEnabled ? 'bg-primary' : 'bg-input/20 border-2 border-input'}`}
                    >
                        <span className={`inline-block h-4 w-4 transform rounded-full bg-background transition-transform shadow-sm ${isEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
                    </button>
                </div>

                {/* Status Indicator */}
                <div className="flex items-center gap-2 text-sm">
                    <div className={`w-2 h-2 rounded-full ${(settings.geminiApiKeys?.length || 0) > 0 ? 'bg-green-500' : 'bg-destructive'}`} />
                    <span className="text-muted-foreground">
                        Status: {(settings.geminiApiKeys?.length || 0) > 0
                            ? 'Finance Assistant is ready'
                            : 'Finance Assistant is not configured'}
                    </span>
                </div>

                {/* Advanced Section Toggle */}
                <div className="pt-4 border-t">
                    <button
                        onClick={() => setShowAdvanced(!showAdvanced)}
                        className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                    >
                        {showAdvanced ? 'Hide' : 'Show'} Advanced Configuration
                    </button>
                </div>

                {/* Advanced Key Management */}
                {showAdvanced && (
                    <div className="space-y-4 pt-2 animate-in fade-in slide-in-from-top-2">
                        <div className="p-3 bg-primary/5 rounded-lg border border-primary/10">
                            <h4 className="font-medium text-xs flex items-center gap-2 text-primary">
                                <Shield className="w-3 h-3" />
                                Secure Key Storage
                            </h4>
                            <p className="text-[10px] text-muted-foreground mt-1">
                                Keys are stored encrypted in your local database.
                                Add multiple keys for automatic failover.
                            </p>
                        </div>

                        <div className="space-y-3">
                            <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">API Keys</label>

                            <div className="flex gap-2">
                                <input
                                    type="password"
                                    value={newKey}
                                    onChange={(e) => setNewKey(e.target.value)}
                                    placeholder="Paste new Gemini API Key..."
                                    className="flex-1 rounded-md border border-input bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                />
                                <button
                                    onClick={addKey}
                                    disabled={!newKey.trim()}
                                    className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                                >
                                    <Plus className="h-3 w-3" />
                                    Add
                                </button>
                            </div>

                            <div className="space-y-2">
                                {(settings.geminiApiKeys || []).map((key, index) => (
                                    <div key={index} className="flex items-center justify-between p-2 rounded-md bg-muted/50 border group">
                                        <div className="flex items-center gap-2 overflow-hidden">
                                            <div className={`w-1.5 h-1.5 rounded-full ${key.startsWith('AI') ? 'bg-green-500' : 'bg-yellow-500'}`} />
                                            <code className="text-[10px] font-mono bg-background px-1.5 py-0.5 rounded border text-muted-foreground">
                                                {showKey[key] ? key : `${key.substring(0, 8)}...${key.substring(key.length - 4)} `}
                                            </code>
                                        </div>
                                        <div className="flex gap-1">
                                            <button
                                                onClick={() => toggleShowKey(key)}
                                                className="p-1 text-muted-foreground hover:text-foreground rounded hover:bg-background"
                                            >
                                                {showKey[key] ? <Moon className="w-3 h-3" /> : <Sun className="w-3 h-3" />}
                                            </button>
                                            <button
                                                onClick={() => removeKey(key)}
                                                className="p-1 text-muted-foreground hover:text-destructive rounded hover:bg-background"
                                            >
                                                <Trash2 className="w-3 h-3" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="text-[10px] text-muted-foreground">
                            <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Get API Key from Google</a>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
