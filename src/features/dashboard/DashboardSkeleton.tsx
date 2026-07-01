import { Skeleton } from '../../components/ui/Skeleton';

export function DashboardSkeleton() {
    return (
        <div className="space-y-6 p-6 animate-in fade-in duration-500">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div className="space-y-2">
                    <Skeleton className="h-8 w-[200px]" />
                    <Skeleton className="h-4 w-[300px]" />
                </div>
                <div className="flex gap-2">
                    <Skeleton className="h-10 w-[120px]" />
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="rounded-xl border bg-card text-card-foreground shadow p-6 space-y-2">
                        <div className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <Skeleton className="h-4 w-[100px]" />
                            <Skeleton className="h-4 w-4 rounded-full" />
                        </div>
                        <Skeleton className="h-8 w-[120px]" />
                        <Skeleton className="h-4 w-[80px]" />
                    </div>
                ))}
            </div>

            {/* Charts Area */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
                <div className="col-span-4 rounded-xl border bg-card text-card-foreground shadow">
                    <div className="p-6 space-y-4">
                        <Skeleton className="h-6 w-[150px]" />
                        <Skeleton className="h-[300px] w-full" />
                    </div>
                </div>
                <div className="col-span-3 rounded-xl border bg-card text-card-foreground shadow">
                    <div className="p-6 space-y-4">
                        <Skeleton className="h-6 w-[150px]" />
                        <Skeleton className="h-[300px] w-full" />
                    </div>
                </div>
            </div>

            {/* Recent Transactions */}
            <div className="rounded-xl border bg-card text-card-foreground shadow">
                <div className="p-6 space-y-4">
                    <Skeleton className="h-6 w-[200px]" />
                    <div className="space-y-4">
                        {Array.from({ length: 5 }).map((_, i) => (
                            <div key={i} className="flex items-center justify-between">
                                <div className="flex items-center gap-4">
                                    <Skeleton className="h-10 w-10 rounded-full" />
                                    <div className="space-y-2">
                                        <Skeleton className="h-4 w-[150px]" />
                                        <Skeleton className="h-3 w-[100px]" />
                                    </div>
                                </div>
                                <Skeleton className="h-4 w-[80px]" />
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
