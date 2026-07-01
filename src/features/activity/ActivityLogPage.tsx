/**
 * Activity Log Page
 * 
 * Displays the activity log for the current space as a standalone page.
 */

import { useStore } from '../../hooks/useStore';
import { ActivityLogList } from '../../components/space/ActivityLogList';
import { Cloud, HardDrive } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export function ActivityLogPage() {
    const { settings, activeSpace } = useStore();
    const navigate = useNavigate();
    const currentSpace = activeSpace();
    const isCloudSync = currentSpace.storageMode === 'cloud' || settings.storageMode === 'cloud';
    const activeSpaceId = currentSpace.id;

    if (!isCloudSync) {
        return (
            <div className="p-6 max-w-4xl mx-auto">
                <h1 className="text-2xl font-bold mb-4">Activity Log</h1>
                <div className="bg-card border rounded-lg p-8 text-center">
                    <HardDrive className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-50" />
                    <h2 className="text-lg font-semibold mb-2">Cloud Sync Required</h2>
                    <p className="text-muted-foreground mb-4">
                        Activity logging requires cloud sync to be enabled. Enable cloud sync in Settings to track and view activities.
                    </p>
                    <button
                        onClick={() => navigate('/settings')}
                        className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors flex items-center gap-2 mx-auto"
                    >
                        <Cloud className="w-4 h-4" />
                        Go to Settings
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="p-6 max-w-4xl mx-auto">
            <div className="mb-6">
                <h1 className="text-2xl font-bold">Activity Log</h1>
                <p className="text-muted-foreground">Track all activities in your current space</p>
            </div>

            <div className="bg-card border rounded-lg p-6">
                <ActivityLogList spaceId={activeSpaceId} />
            </div>
        </div>
    );
}

export default ActivityLogPage;
