import { Settings, Trash2, Flower2, Umbrella, Leaf, Snowflake, Moon, Heart, Anchor, Rocket } from 'lucide-react';
import type { AppSettings } from '../../../types';

interface SettingsProps {
    settings: AppSettings;
    updateSettings: (settings: Partial<AppSettings>) => void;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    t: any;
}

export function GeneralSettings({ settings, updateSettings, t }: SettingsProps) {
    const handleThemeChange = (theme: 'light' | 'dark' | 'system' | 'pink' | 'red' | 'spring' | 'summer' | 'sea' | 'space' | 'fall') => {
        updateSettings({ theme });
    };

    return (
        <div className="rounded-xl border bg-card p-6 shadow-sm h-fit">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
                <Settings className="h-4 w-4" />
                {t.settings.general}
            </h3>
            <div className="space-y-4">
                <div className="space-y-2">
                    <label className="text-sm font-medium">App Name</label>
                    <div className="flex gap-2">
                        <input
                            type="text"
                            value={settings.appName || ''}
                            onChange={(e) => updateSettings({ appName: e.target.value })}
                            placeholder="Personal Wealth"
                            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                        />
                        <button
                            onClick={() => updateSettings({ appName: 'Personal Wealth' })}
                            className="p-2 rounded-md border hover:bg-muted text-muted-foreground"
                            title="Reset to Default"
                        >
                            <Trash2 className="h-4 w-4" />
                        </button>
                    </div>
                </div>



                <div className="space-y-2">
                    <label className="text-sm font-medium">{t.settings.language}</label>
                    <select
                        value={settings.language || 'en'}
                        onChange={(e) => updateSettings({ language: e.target.value as 'en' | 'vi' | 'ko' })}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                        <option value="en">English</option>
                        <option value="vi">Tiếng Việt</option>
                        <option value="ko">한국어</option>
                    </select>
                </div>

                <div className="space-y-2">
                    <label className="text-sm font-medium block">{t.settings.theme}</label>
                    <div className="flex gap-2 p-1 bg-muted rounded-lg inline-flex flex-wrap">
                        <button
                            onClick={() => handleThemeChange('spring')}
                            className={`flex items-center gap-2 px-3 py-2 rounded-md transition-all ${settings.theme === 'spring' ? 'bg-pink-50 text-pink-400 shadow-sm border border-pink-200' : 'text-muted-foreground hover:text-pink-400 hover:bg-pink-50'}`}
                            title="Spring Theme"
                        >
                            <Flower2 className={`h-4 w-4 ${settings.theme === 'spring' ? 'text-pink-400' : ''}`} />
                            <span className="text-xs font-medium">Spring</span>
                        </button>
                        <button
                            onClick={() => handleThemeChange('summer')}
                            className={`flex items-center gap-2 px-3 py-2 rounded-md transition-all ${settings.theme === 'summer' ? 'bg-teal-50 text-teal-600 shadow-sm border border-teal-200' : 'text-muted-foreground hover:text-teal-500 hover:bg-teal-50'}`}
                            title="Summer Theme"
                        >
                            <Umbrella className={`h-4 w-4 ${settings.theme === 'summer' ? 'text-teal-500' : ''}`} />
                            <span className="text-xs font-medium">Summer</span>
                        </button>
                        <button
                            onClick={() => handleThemeChange('fall')}
                            className={`flex items-center gap-2 px-3 py-2 rounded-md transition-all ${settings.theme === 'fall' ? 'bg-orange-50 text-orange-700 shadow-sm border border-orange-200' : 'text-muted-foreground hover:text-orange-600 hover:bg-orange-50'}`}
                            title="Fall Theme"
                        >
                            <Leaf className={`h-4 w-4 ${settings.theme === 'fall' ? 'text-orange-600' : ''}`} />
                            <span className="text-xs font-medium">Fall</span>
                        </button>
                        <button
                            onClick={() => handleThemeChange('light')}
                            className={`flex items-center gap-2 px-3 py-2 rounded-md transition-all ${settings.theme === 'light' ? 'bg-blue-50 text-blue-600 shadow-sm border border-blue-100' : 'text-muted-foreground hover:text-blue-500 hover:bg-blue-50/50'}`}
                            title="Winter Theme"
                        >
                            <Snowflake className={`h-4 w-4 ${settings.theme === 'light' ? 'text-blue-500' : ''}`} />
                            <span className="text-xs font-medium">Winter</span>
                        </button>

                        <div className="w-[1px] h-4 bg-border mx-1 self-center" />

                        <button
                            onClick={() => handleThemeChange('dark')}
                            className={`p-2 rounded-md transition-all ${settings.theme === 'dark' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                            title="Dark Mode"
                        >
                            <Moon className="h-4 w-4" />
                        </button>
                        <button
                            onClick={() => handleThemeChange('pink')}
                            className={`flex items-center gap-2 px-3 py-2 rounded-md transition-all ${settings.theme === 'pink' ? 'bg-pink-100 text-pink-600 shadow-sm border border-pink-200' : 'text-muted-foreground hover:text-pink-500 hover:bg-pink-50'}`}
                            title="Girlfriend Mode"
                        >
                            <Heart className={`h-4 w-4 ${settings.theme === 'pink' ? 'fill-current' : ''}`} />
                            <span className="text-xs font-medium">Pink</span>
                        </button>
                        <button
                            onClick={() => handleThemeChange('red')}
                            className={`flex items-center gap-2 px-3 py-2 rounded-md transition-all ${settings.theme === 'red' ? 'bg-red-100 text-red-600 shadow-sm border border-red-200' : 'text-muted-foreground hover:text-red-500 hover:bg-red-50'}`}
                            title="Red Theme"
                        >
                            <div className="h-3 w-3 rounded-full bg-red-500" />
                            <span className="text-xs font-medium">Red</span>
                        </button>
                        <button
                            onClick={() => handleThemeChange('sea')}
                            className={`flex items-center gap-2 px-3 py-2 rounded-md transition-all ${settings.theme === 'sea' ? 'bg-blue-50 text-blue-800 shadow-sm border border-blue-200' : 'text-muted-foreground hover:text-blue-700 hover:bg-blue-50'}`}
                            title="Sea Theme"
                        >
                            <Anchor className={`h-4 w-4 ${settings.theme === 'sea' ? 'text-blue-800' : ''}`} />
                            <span className="text-xs font-medium">Sea</span>
                        </button>
                        <button
                            onClick={() => handleThemeChange('space')}
                            className={`flex items-center gap-2 px-3 py-2 rounded-md transition-all ${settings.theme === 'space' ? 'bg-blue-950 text-red-500 shadow-sm border border-red-900' : 'text-muted-foreground hover:text-red-500 hover:bg-blue-950/20'}`}
                            title="Space Theme"
                        >
                            <Rocket className={`h-4 w-4 ${settings.theme === 'space' ? 'text-red-500' : ''}`} />
                            <span className="text-xs font-medium">Space</span>
                        </button>
                    </div>
                </div>
            </div >
        </div >
    );
}
