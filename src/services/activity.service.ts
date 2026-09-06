import apiClient from '../lib/api-client';

export interface ActivityLog {
  id: string;
  userId: string;
  type: string;
  description: string;
  itemName: string | null;
  itemType: string | null;
  itemId: string | null;
  location: string | null;
  provider: string | null;
  metadata: string | null;
  ipAddress: string | null;
  timestamp: string;
}

export interface ActivityResponse {
  content: ActivityLog[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
}

export interface ActivityStats {
  uploads: number;
  downloads: number;
  shares: number;
  deletes: number;
  restores: number;
  logins: number;
}

class ActivityService {
  async getActivities(
    type?: string,
    provider?: string,
    page: number = 0,
    size: number = 20
  ): Promise<ActivityResponse> {
    console.log('[ActivityService] Fetching activities:', { type, provider, page, size });
    
    const params = new URLSearchParams();
    if (type && type !== 'all') params.append('type', type);
    if (provider && provider !== 'all') params.append('provider', provider);
    params.append('page', page.toString());
    params.append('size', size.toString());

    const response = await apiClient.get(`/api/activity?${params.toString()}`);
    console.log('[ActivityService] Activities fetched:', response.data.content.length, 'items');
    return response.data;
  }

  async getStats(): Promise<ActivityStats> {
    console.log('[ActivityService] Fetching activity stats');
    const response = await apiClient.get('/api/activity/stats');
    console.log('[ActivityService] Stats fetched:', response.data);
    return response.data;
  }
}

export const activityService = new ActivityService();
