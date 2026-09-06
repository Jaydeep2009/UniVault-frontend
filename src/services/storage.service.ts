import apiClient from '../lib/api-client';

export interface AccountStorageStats {
  accountId: string;
  providerType: 'GOOGLE_DRIVE' | 'ONEDRIVE' | 'CLOUDFLARE_R2' | 'BACKBLAZE_B2';
  accountLabel: string;
  status: string;
  totalQuotaBytes: number;
  usedQuotaBytes: number;
  availableQuotaBytes: number;
}

export interface StorageStatsResponse {
  totalQuotaBytes: number;
  usedQuotaBytes: number;
  availableQuotaBytes: number;
  accounts: AccountStorageStats[];
}

export const storageService = {
  async getStats(): Promise<StorageStatsResponse> {
    console.log('[StorageService] Getting storage stats...');
    const response = await apiClient.get('/storage/stats');
    console.log('[StorageService] Storage stats retrieved:', {
      accounts: response.data.accounts.length,
      totalQuotaGB: (response.data.totalQuotaBytes / 1024 / 1024 / 1024).toFixed(2) + ' GB',
      usedQuotaGB: (response.data.usedQuotaBytes / 1024 / 1024 / 1024).toFixed(2) + ' GB',
      availableQuotaGB: (response.data.availableQuotaBytes / 1024 / 1024 / 1024).toFixed(2) + ' GB',
      usagePercentage: ((response.data.usedQuotaBytes / response.data.totalQuotaBytes) * 100).toFixed(1) + '%'
    });
    return response.data;
  },
};
