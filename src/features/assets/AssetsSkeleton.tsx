import { Skeleton } from '../../components/ui/Skeleton';

export function AssetsSkeleton() {
    return (
        <div className="p-4 md:p-6 space-y-4" role="status" aria-label="Loading assets">
            {/* Header */}
            <div className="flex justify-between items-center">
                <Skeleton className="h-8 w-40" />
                <Skeleton className="h-10 w-28 rounded-lg" />
            </div>

            {/* Net worth summary card */}
            <div className="bg-card rounded-lg border p-6 space-y-3">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-8 w-48" />
                <div className="flex gap-4 mt-2">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-4 w-32" />
                </div>
            </div>

            {/* Asset cards grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="bg-card rounded-lg border p-4 space-y-3">
                        <div className="flex items-center gap-3">
                            <Skeleton className="h-10 w-10 rounded-lg" />
                            <div className="flex-1">
                                <Skeleton className="h-4 w-24" />
                                <Skeleton className="h-3 w-16 mt-1" />
                            </div>
                        </div>
                        <Skeleton className="h-6 w-28" />
                    </div>
                ))}
            </div>

            <span className="sr-only">Loading assets...</span>
        </div>
    );
}
