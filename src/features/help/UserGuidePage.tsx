import { useState } from 'react';
import { useTranslation } from '../../hooks/useTranslation';
import { useStore } from '../../hooks/useStore';
import { BookOpen, ChevronDown, ChevronUp, HelpCircle, Plus, Wallet, PieChart, Target, Database, Cloud, MessageCircle, Play } from 'lucide-react';

export function UserGuidePage() {
    const { t } = useTranslation();
    const { startGuide } = useStore();

    return (
        <div className="p-6 space-y-8 max-w-5xl mx-auto">
            <div className="space-y-2">
                <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
                    <HelpCircle className="h-8 w-8 text-primary" />
                    {t.userGuide.title}
                </h1>
                <p className="text-muted-foreground text-lg">
                    {t.userGuide.subtitle}
                </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 mb-10">
                {/* Interactive Tour Card */}
                <div className="rounded-xl border bg-gradient-to-br from-primary/10 to-primary/5 p-6 shadow-sm">
                    <div className="flex items-center gap-4 mb-3">
                        <div className="p-3 rounded-full bg-primary text-primary-foreground">
                            <Play className="h-6 w-6" />
                        </div>
                        <h2 className="text-xl font-semibold">Interactive Tour</h2>
                    </div>
                    <p className="text-muted-foreground mb-4">
                        New to the app? Take a quick tour to learn the basics.
                    </p>
                    <button
                        onClick={() => startGuide('main-tour')}
                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors font-medium"
                    >
                        <Play className="h-4 w-4" />
                        Start Tour
                    </button>
                </div>

                {/* Documentation Card (Visual only, leads to section below) */}
                <div className="rounded-xl border bg-card p-6 shadow-sm">
                    <div className="flex items-center gap-4 mb-3">
                        <div className="p-3 rounded-full bg-blue-100 text-blue-600">
                            <BookOpen className="h-6 w-6" />
                        </div>
                        <h2 className="text-xl font-semibold">{t.userGuide.howTo}</h2>
                    </div>
                    <p className="text-muted-foreground mb-4">
                        {t.userGuide.howToDesc}
                    </p>
                </div>
            </div>

            <div className="space-y-6">
                <h2 className="text-2xl font-bold border-b pb-2">{t.userGuide.commonTasks}</h2>
                <div className="grid gap-4">
                    <GuideItem
                        icon={<Plus className="h-5 w-5 text-green-500" />}
                        title={t.userGuide.addTransaction.title}
                    >
                        <div className="space-y-4 text-muted-foreground">
                            <p>{t.userGuide.addTransaction.desc}</p>
                            <ol className="list-decimal list-inside space-y-2 ml-2">
                                <li>{t.userGuide.addTransaction.step1}</li>
                                <li>{t.userGuide.addTransaction.step2}</li>
                                <li>{t.userGuide.addTransaction.step3}</li>
                                <li>{t.userGuide.addTransaction.step4}</li>
                                <li>{t.userGuide.addTransaction.step5}</li>
                            </ol>
                            <div className="bg-muted/30 p-3 rounded-md text-sm">
                                <strong>{t.userGuide.addTransaction.tip}</strong>
                            </div>
                        </div>
                    </GuideItem>

                    <GuideItem
                        icon={<Wallet className="h-5 w-5 text-blue-500" />}
                        title={t.userGuide.manageBudgets.title}
                    >
                        <div className="space-y-4 text-muted-foreground">
                            <p>{t.userGuide.manageBudgets.desc}</p>
                            <ol className="list-decimal list-inside space-y-2 ml-2">
                                <li>{t.userGuide.manageBudgets.step1}</li>
                                <li>{t.userGuide.manageBudgets.step2}</li>
                                <li>{t.userGuide.manageBudgets.step3}</li>
                                <li>{t.userGuide.manageBudgets.step4}</li>
                                <li>{t.userGuide.manageBudgets.step5}</li>
                            </ol>
                        </div>
                    </GuideItem>

                    <GuideItem
                        icon={<PieChart className="h-5 w-5 text-purple-500" />}
                        title={t.userGuide.trackAssets.title}
                    >
                        <div className="space-y-4 text-muted-foreground">
                            <ul className="list-disc list-inside space-y-2 ml-2">
                                <li>{t.userGuide.trackAssets.equity}</li>
                                <li>{t.userGuide.trackAssets.investments}</li>
                                <li>{t.userGuide.trackAssets.liabilities}</li>
                            </ul>
                            <div className="bg-muted/30 p-3 rounded-md text-sm">
                                <strong>{t.userGuide.trackAssets.note}</strong>
                            </div>
                        </div>
                    </GuideItem>

                    <GuideItem
                        icon={<Target className="h-5 w-5 text-orange-500" />}
                        title={t.userGuide.usingSpaces.title}
                    >
                        <div className="space-y-4 text-muted-foreground">
                            <p>{t.userGuide.usingSpaces.desc}</p>
                            <ul className="list-disc list-inside space-y-2 ml-2">
                                <li>{t.userGuide.usingSpaces.isolation}</li>
                                <li>{t.userGuide.usingSpaces.switching}</li>
                                <li>{t.userGuide.usingSpaces.management}</li>
                            </ul>
                        </div>
                    </GuideItem>

                    <GuideItem
                        icon={<Database className="h-5 w-5 text-indigo-500" />}
                        title={t.userGuide.googleSheets.title}
                    >
                        <div className="space-y-4 text-muted-foreground">
                            <p>{t.userGuide.googleSheets.desc}</p>
                            <ol className="list-decimal list-inside space-y-2 ml-2">
                                <li>{t.userGuide.googleSheets.step1}</li>
                                <li>{t.userGuide.googleSheets.step2}</li>
                                <li>{t.userGuide.googleSheets.step3}</li>
                            </ol>
                            <div className="bg-amber-50 dark:bg-amber-900/20 p-3 rounded-lg border border-amber-100 dark:border-amber-900/30 text-sm text-amber-800 dark:text-amber-200">
                                <strong>{t.userGuide.googleSheets.status}</strong>
                            </div>
                        </div>
                    </GuideItem>

                    <GuideItem
                        icon={<Cloud className="h-5 w-5 text-sky-500" />}
                        title={t.userGuide.cloudSync.title}
                    >
                        <div className="space-y-4 text-muted-foreground">
                            <p>{t.userGuide.cloudSync.desc}</p>
                            <ul className="list-disc list-inside space-y-2 ml-2">
                                <li>{t.userGuide.cloudSync.works}</li>
                                <li>{t.userGuide.cloudSync.multiDevice}</li>
                                <li>{t.userGuide.cloudSync.conflict}</li>
                                <li>{t.userGuide.cloudSync.manual}</li>
                            </ul>
                        </div>
                    </GuideItem>
                </div>
            </div>

            {/* FAQ Section */}
            <div className="mb-10">
                <h2 className="text-2xl font-bold tracking-tight mb-6">{t.userGuide.faq.title}</h2>
                <div className="grid gap-4 md:grid-cols-2">
                    <div className="p-6 rounded-xl border bg-card/50">
                        <h3 className="font-semibold text-lg mb-2 flex items-center gap-2">
                            <MessageCircle className="h-4 w-4 text-primary" /> {t.userGuide.faq.safeQ}
                        </h3>
                        <p className="text-muted-foreground">
                            {t.userGuide.faq.safeA}
                        </p>
                    </div>
                    <div className="p-6 rounded-xl border bg-card/50">
                        <h3 className="font-semibold text-lg mb-2 flex items-center gap-2">
                            <MessageCircle className="h-4 w-4 text-primary" /> {t.userGuide.faq.offlineQ}
                        </h3>
                        <p className="text-muted-foreground">
                            {t.userGuide.faq.offlineA}
                        </p>
                    </div>
                    <div className="p-6 rounded-xl border bg-card/50">
                        <h3 className="font-semibold text-lg mb-2 flex items-center gap-2">
                            <MessageCircle className="h-4 w-4 text-primary" /> {t.userGuide.faq.resetQ}
                        </h3>
                        <p className="text-muted-foreground">
                            {t.userGuide.faq.resetA}
                        </p>
                    </div>
                    <div className="p-6 rounded-xl border bg-card/50">
                        <h3 className="font-semibold text-lg mb-2 flex items-center gap-2">
                            <MessageCircle className="h-4 w-4 text-primary" /> {t.userGuide.faq.syncQ}
                        </h3>
                        <p className="text-muted-foreground">
                            {t.userGuide.faq.syncA}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}

function GuideItem({ icon, title, children }: { icon: React.ReactNode, title: string, children: React.ReactNode }) {
    const [isOpen, setIsOpen] = useState(false);

    return (
        <div className="border rounded-lg bg-card overflow-hidden">
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="w-full flex items-center justify-between p-4 hover:bg-muted/50 transition-colors text-left"
            >
                <div className="flex items-center gap-3">
                    {icon}
                    <span className="font-medium text-lg">{title}</span>
                </div>
                {isOpen ? <ChevronUp className="h-5 w-5 text-muted-foreground" /> : <ChevronDown className="h-5 w-5 text-muted-foreground" />}
            </button>
            {isOpen && (
                <div className="p-4 pt-0 border-t bg-muted/20">
                    <div className="pt-4">
                        {children}
                    </div>
                </div>
            )}
        </div>
    );
}
