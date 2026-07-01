
import React, { useEffect, useState } from 'react';
import { ActivityLogService } from '../../services/space/ActivityLogService';
import type { ActivityLogEntry } from '../../types';

interface ActivityLogListProps {
    spaceId: string;
}

export const ActivityLogList: React.FC<ActivityLogListProps> = ({ spaceId }) => {
    const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const activityLogService = ActivityLogService.getInstance();

    const fetchLogs = async () => {
        setLoading(true);
        try {
            const data = await activityLogService.getActivityLog(spaceId);
            setLogs(data);
        } catch (error) {
            console.error('Failed to fetch activity logs:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchLogs();
    }, [spaceId]);

    const formatTime = (isoString: string) => {
        try {
            return new Date(isoString).toLocaleString();
        } catch {
            return 'Unknown time';
        }
    };

    if (loading) {
        return <div className="text-center p-4 text-gray-500">Loading activity log...</div>;
    }

    if (logs.length === 0) {
        return <div className="text-center p-4 text-gray-500">No activity recorded for this space yet.</div>;
    }

    return (
        <div className="space-y-4">
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200">Activity Log</h3>
                <button
                    onClick={fetchLogs}
                    className="text-sm text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 transition-colors"
                >
                    Refresh
                </button>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow overflow-hidden border border-gray-100 dark:border-gray-700">
                <ul className="divide-y divide-gray-100 dark:divide-gray-700">
                    {logs.map((log) => (
                        <li key={log.id} className="p-4 hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors">
                            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-1">
                                <div className="text-sm text-gray-900 dark:text-gray-100 font-medium">
                                    {activityLogService.getActivityDescription(log)}
                                </div>
                                <div className="text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">
                                    {formatTime(log.timestamp)}
                                </div>
                            </div>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
};
