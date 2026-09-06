import apiClient from '../lib/api-client';
import type { Folder, FileMetadata } from '../types';

export const folderService = {
  async listFolders(parentFolderId: string | null = null): Promise<Folder[]> {
    console.log('[FolderService] Listing folders:', { parentFolderId: parentFolderId || 'root' });
    const params = parentFolderId ? { parentFolderId } : {};
    const response = await apiClient.get('/api/folders', { params });
    console.log('[FolderService] Folders loaded:', { count: response.data.length });
    return response.data;
  },

  async getFolder(folderId: string): Promise<Folder> {
    console.log('[FolderService] Getting folder:', { folderId });
    const response = await apiClient.get(`/api/folders/${folderId}`);
    console.log('[FolderService] Folder retrieved:', response.data);
    return response.data;
  },

  async createFolder(name: string, parentFolderId: string | null = null): Promise<Folder> {
    console.log('[FolderService] Creating folder:', { name, parentFolderId: parentFolderId || 'root' });
    const response = await apiClient.post('/api/folders', {
      name,
      parentFolderId,
    });
    console.log('[FolderService] Folder created:', response.data);
    return response.data;
  },

  async deleteFolder(folderId: string): Promise<void> {
    console.log('[FolderService] Deleting folder:', { folderId });
    await apiClient.delete(`/api/folders/${folderId}`);
    console.log('[FolderService] Folder deleted successfully');
  },

  async listFilesInFolder(folderId: string): Promise<FileMetadata[]> {
    console.log('[FolderService] Listing files in folder:', { folderId });
    const response = await apiClient.get(`/api/folders/${folderId}/files`);
    console.log('[FolderService] Files in folder loaded:', { count: response.data.length });
    return response.data;
  },
};
