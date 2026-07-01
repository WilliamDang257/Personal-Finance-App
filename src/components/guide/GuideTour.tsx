import { useEffect, useState, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useStore } from '../../hooks/useStore';
import { X, ChevronLeft, ChevronRight, BookOpen } from 'lucide-react';

import { useNavigate, useLocation } from 'react-router-dom';
import { generateDemoData } from '../../data/demoData';

export interface GuideStep {
    target: string;
    title: string;
    content: string;
    position?: 'top' | 'bottom' | 'left' | 'right' | 'center';
    path?: string;
    snapshots?: { desktop: string; mobile: string; };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    coords?: { desktop: any; mobile: any; };
}

interface GuideTourProps {
    steps: GuideStep[];
}

const TARGET_PATHS: Record<string, string> = {
    '#dashboard-overview': '/dashboard',
    '#expenses-tab': '/transactions',
    '#income-tab': '/transactions',
    '#assets-equity-page': '/assets/equity',
    '#investments-portfolio': '/investments',
    '#assets-liability-page': '/assets/liability',
    '#budgets-page': '/budgets',
    '#reminders-page': '/reminders',
    '#workspace-switcher': '/dashboard',
    '#cloud-sync-section': '/settings',
    '#chatbot-trigger': '/dashboard',
};

export function GuideTour({ steps }: GuideTourProps) {
    const { activeGuide, currentStep, nextStep, prevStep, stopGuide, importSpaceData, transactions, settings } = useStore();
    const navigate = useNavigate();
    const location = useLocation();

    const [isVisible, setIsVisible] = useState(false);
    const [isReady, setIsReady] = useState(false);
    const hasImportedData = useRef(false);
    const stepChangeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Inject Demo Data if empty on guide start (only once)
    useEffect(() => {
        if (activeGuide && transactions.length === 0 && !hasImportedData.current) {
            hasImportedData.current = true;
            importSpaceData(settings.activeSpace, generateDemoData(settings.activeSpace));
        }
    }, [activeGuide, transactions.length, importSpaceData, settings.activeSpace]);

    // Reset flag when guide stops
    useEffect(() => {
        if (!activeGuide) {
            hasImportedData.current = false;
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setIsVisible(false);
            setIsReady(false);
        }
    }, [activeGuide]);

    // Handle step changes - navigate if needed, then show tooltip after delay
    const handleStepChange = useCallback(() => {
        if (!activeGuide) return;

        const step = steps[currentStep];
        if (!step) return;

        // Clear any pending timeout
        if (stepChangeTimeoutRef.current) {
            clearTimeout(stepChangeTimeoutRef.current);
        }

        // Hide tooltip immediately
        setIsVisible(false);

        // Get target path for this step
        const targetPath = TARGET_PATHS[step.target];
        const currentPath = location.pathname;

        // Check if we need to navigate
        const needsNavigation = targetPath && currentPath !== targetPath;

        if (needsNavigation) {
            navigate(targetPath);
            // Wait longer after navigation for page to fully load
            stepChangeTimeoutRef.current = setTimeout(() => {
                setIsReady(true);
                setIsVisible(true);
            }, 800);
        } else {
            // No navigation needed, show tooltip faster
            stepChangeTimeoutRef.current = setTimeout(() => {
                setIsReady(true);
                setIsVisible(true);
            }, 300);
        }

        return () => {
            if (stepChangeTimeoutRef.current) {
                clearTimeout(stepChangeTimeoutRef.current);
            }
        };
    }, [activeGuide, currentStep, steps, navigate, location.pathname]);

    // Trigger step change handler
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        handleStepChange();
    }, [currentStep, activeGuide, handleStepChange]);

    // Don't render until guide is active
    if (!activeGuide) return null;

    const step = steps[currentStep];
    if (!step) return null;

    const isLast = currentStep === steps.length - 1;

    const getPositionClasses = () => {
        switch (step.position) {
            case 'center':
                return 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2';
            case 'top':
                return 'top-8 left-1/2 -translate-x-1/2';
            case 'left':
                return 'top-1/2 left-8 -translate-y-1/2';
            case 'right':
                return 'top-1/2 right-8 -translate-y-1/2';
            case 'bottom':
            default:
                return 'bottom-8 left-1/2 -translate-x-1/2';
        }
    };

    return createPortal(
        <div className="fixed inset-0 pointer-events-none z-[100]">
            <div
                className={`
                    fixed bg-card border-2 border-primary shadow-2xl rounded-xl p-5 w-[350px] max-w-[90vw]
                    pointer-events-auto transition-all duration-300 ease-out
                    flex flex-col gap-4
                    ${getPositionClasses()}
                    ${isVisible && isReady ? 'opacity-100 scale-100' : 'opacity-0 scale-95 pointer-events-none'}
                `}
                style={{ willChange: 'transform, opacity' }}
            >
                <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2 text-primary font-bold">
                        <BookOpen className="h-5 w-5" />
                        <span className="text-sm">Product Tour</span>
                    </div>
                    <button
                        onClick={(e) => { e.stopPropagation(); stopGuide(); }}
                        className="text-muted-foreground hover:text-foreground p-1 rounded-full hover:bg-muted transition-colors"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>
                <div>
                    <h3 className="font-bold text-lg mb-1 leading-tight text-foreground">{step.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{step.content}</p>
                </div>
                <div className="flex items-center justify-between mt-2 pt-2 border-t pt-4">
                    <span className="text-xs text-muted-foreground">Step {currentStep + 1} of {steps.length}</span>
                    <div className="flex gap-2">
                        {currentStep > 0 && (
                            <button
                                onClick={prevStep}
                                className="p-1 rounded-full hover:bg-muted text-muted-foreground transition-colors"
                                title="Previous Step"
                            >
                                <ChevronLeft className="h-5 w-5" />
                            </button>
                        )}
                        <button
                            onClick={isLast ? stopGuide : nextStep}
                            className={`
                                flex items-center gap-1 px-3 py-1.5 rounded-md text-sm font-medium transition-colors
                                ${isLast ? 'bg-primary text-primary-foreground hover:bg-primary/90' : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'}
                            `}
                        >
                            {isLast ? 'Finish' : 'Next'}
                            {!isLast && <ChevronRight className="h-4 w-4" />}
                        </button>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
}
