import { Skeleton } from '../../components/ui/Skeleton';

export function SettingsSkeleton() {
    return (
        <div className="p-4 md:p-6 space-y-6" role="status" aria-label="Loading settings">
            {/* Page title */}
            <Skeleton className="h-8 w-32" />

            {/* Settings sections */}
            {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="bg-card rounded-lg border p-6 space-y-4">
                    <Skeleton className="h-5 w-40" />
                    <div className="space-y-3">
                        <div className="flex justify-between items-center">
                            <Skeleton className="h-4 w-32" />
                            <Skeleton className="h-6 w-12 rounded-full" />
                        </div>
                        <div className="flex justify-between items-center">
                            <Skeleton className="h-4 w-44" />
                            <Skeleton className="h-8 w-28 rounded-md" />
                        </div>
                        <div className="flex justify-between items-center">
                            <Skeleton className="h-4 w-36" />
                            <Skeleton className="h-8 w-20 rounded-md" />
                        </div>
                    </div>
                </div>
            ))}

            <span className="sr-only">Loading settings...</span>
        </div>
    );
}
