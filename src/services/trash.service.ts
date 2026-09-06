import apiClient from '../lib/api-client';
import type { FileMetadata } from '../types';

export const trashService = {
  async listTrash(): Promise<FileMetadata[]> {
    console.log('[TrashService] Fetching trash files...');
    const response = await apiClient.get('/api/files/trash');
    console.log('[TrashService] Trash files retrieved:', response.data.length);
    return response.data;
  },

  async restoreFile(fileId: string): Promise<FileMetadata> {
    console.log('[TrashService] Restoring file:', fileId);
    const response = await apiClient.post(`/api/files/${fileId}/restore`);
    console.log('[TrashService] File restored successfully');
    return response.data;
  },

  async permanentlyDeleteFile(fileId: string): Promise<void> {
    console.log('[TrashService] Permanently deleting file:', fileId);
    await apiClient.delete(`/api/files/${fileId}/permanent`);
    console.log('[TrashService] File permanently deleted');
  },

  async emptyTrash(fileIds: string[]): Promise<void> {
    console.log('[TrashService] Emptying trash:', fileIds.length, 'files');
    await Promise.all(fileIds.map(id => this.permanentlyDeleteFile(id)));
    console.log('[TrashService] Trash emptied successfully');
  },

  async restoreAll(fileIds: string[]): Promise<void> {
    console.log('[TrashService] Restoring all files:', fileIds.length);
    await Promise.all(fileIds.map(id => this.restoreFile(id)));
    console.log('[TrashService] All files restored successfully');
  },

  getDaysUntilDeletion(deletedAt: string): number {
    const deletedDate = new Date(deletedAt);
    const now = new Date();
    const diffTime = now.getTime() - deletedDate.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    return Math.max(0, 30 - diffDays);
  },

  isExpiringSoon(deletedAt: string): boolean {
    return this.getDaysUntilDeletion(deletedAt) <= 7;
  }
};
