import apiClient from '../lib/api-client';
import type { FileMetadata } from '../types';

export const fileService = {
  async listFiles(): Promise<FileMetadata[]> {
    console.log('[FileService] Listing all files...');
    const startTime = Date.now();
    const response = await apiClient.get('/api/files');
    console.log('[FileService] Files loaded:', {
      count: response.data.length,
      loadTime: `${Date.now() - startTime}ms`
    });
    return response.data;
  },

  async listTrash(): Promise<FileMetadata[]> {
    console.log('[FileService] Listing trash files...');
    const response = await apiClient.get('/api/files/trash');
    console.log('[FileService] Trash files loaded:', { count: response.data.length });
    return response.data;
  },

  async getFile(fileId: string): Promise<FileMetadata> {
    console.log('[FileService] Getting file:', { fileId });
    const response = await apiClient.get(`/api/files/${fileId}`);
    console.log('[FileService] File retrieved:', response.data);
    return response.data;
  },

  async deleteFile(fileId: string): Promise<void> {
    console.log('[FileService] Deleting file (soft delete):', { fileId });
    await apiClient.delete(`/api/files/${fileId}`);
    console.log('[FileService] File deleted successfully');
  },

  async restoreFile(fileId: string): Promise<FileMetadata> {
    console.log('[FileService] Restoring file:', { fileId });
    const response = await apiClient.post(`/api/files/${fileId}/restore`);
    console.log('[FileService] File restored:', response.data);
    return response.data;
  },

  async permanentlyDeleteFile(fileId: string): Promise<void> {
    console.log('[FileService] Permanently deleting file:', { fileId });
    await apiClient.delete(`/api/files/${fileId}/permanent`);
    console.log('[FileService] File permanently deleted');
  },

  async downloadFile(fileId: string, fileName: string): Promise<void> {
    console.log('[FileService] Starting download:', { fileId, fileName });
    const startTime = Date.now();
    
    const response = await apiClient.get(`/api/files/${fileId}/download`, {
      responseType: 'blob',
    });
    
    const fileSize = response.data.size;
    console.log('[FileService] File downloaded:', {
      fileName,
      fileSize,
      fileSizeMB: (fileSize / 1024 / 1024).toFixed(2) + ' MB',
      downloadTime: `${Date.now() - startTime}ms`
    });
    
    const url = window.URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    window.URL.revokeObjectURL(url);
    console.log('[FileService] Download triggered');
  },
};
