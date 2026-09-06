/**
 * Service to persist upload state across page refreshes
 * Uses localStorage to store active upload information
 */

export interface UploadState {
  fileId: string;
  fileName: string;
  fileSize: number;
  folderId: string | null;
  uploadedChunks: number[];
  totalChunks: number;
  chunkSize: number;
  startedAt: string;
}

const STORAGE_KEY = 'univault_active_uploads';

export const uploadPersistenceService = {
  /**
   * Save upload state
   */
  saveUploadState(state: UploadState): void {
    try {
      const uploads = this.getAllUploads();
      uploads[state.fileId] = state;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(uploads));
      console.log('[UploadPersistence] Upload state saved:', state.fileId);
    } catch (error) {
      console.error('[UploadPersistence] Failed to save upload state:', error);
    }
  },

  /**
   * Get upload state by fileId
   */
  getUploadState(fileId: string): UploadState | null {
    try {
      const uploads = this.getAllUploads();
      return uploads[fileId] || null;
    } catch (error) {
      console.error('[UploadPersistence] Failed to get upload state:', error);
      return null;
    }
  },

  /**
   * Get all active uploads
   */
  getAllUploads(): Record<string, UploadState> {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      return data ? JSON.parse(data) : {};
    } catch (error) {
      console.error('[UploadPersistence] Failed to get all uploads:', error);
      return {};
    }
  },

  /**
   * Update uploaded chunks for a file
   */
  updateUploadedChunks(fileId: string, chunkNumber: number): void {
    try {
      const state = this.getUploadState(fileId);
      if (state) {
        if (!state.uploadedChunks.includes(chunkNumber)) {
          state.uploadedChunks.push(chunkNumber);
          state.uploadedChunks.sort((a, b) => a - b);
          this.saveUploadState(state);
        }
      }
    } catch (error) {
      console.error('[UploadPersistence] Failed to update chunks:', error);
    }
  },

  /**
   * Remove upload state (completed or cancelled)
   */
  removeUploadState(fileId: string): void {
    try {
      const uploads = this.getAllUploads();
      delete uploads[fileId];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(uploads));
      console.log('[UploadPersistence] Upload state removed:', fileId);
    } catch (error) {
      console.error('[UploadPersistence] Failed to remove upload state:', error);
    }
  },

  /**
   * Clear all upload states
   */
  clearAllUploads(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
      console.log('[UploadPersistence] All upload states cleared');
    } catch (error) {
      console.error('[UploadPersistence] Failed to clear uploads:', error);
    }
  },

  /**
   * Clean up old/stale uploads (older than 24 hours)
   */
  cleanupStaleUploads(): void {
    try {
      const uploads = this.getAllUploads();
      const now = new Date().getTime();
      const dayInMs = 24 * 60 * 60 * 1000;

      Object.keys(uploads).forEach(fileId => {
        const upload = uploads[fileId];
        const uploadAge = now - new Date(upload.startedAt).getTime();
        
        if (uploadAge > dayInMs) {
          console.log('[UploadPersistence] Removing stale upload:', fileId);
          delete uploads[fileId];
        }
      });

      localStorage.setItem(STORAGE_KEY, JSON.stringify(uploads));
    } catch (error) {
      console.error('[UploadPersistence] Failed to cleanup stale uploads:', error);
    }
  },

  /**
   * Get upload progress (percentage)
   */
  getUploadProgress(fileId: string): number {
    const state = this.getUploadState(fileId);
    if (!state) return 0;
    
    return Math.round((state.uploadedChunks.length / state.totalChunks) * 100);
  },

  /**
   * Get remaining chunks to upload
   */
  getRemainingChunks(fileId: string): number[] {
    const state = this.getUploadState(fileId);
    if (!state) return [];
    
    const allChunks = Array.from({ length: state.totalChunks }, (_, i) => i);
    return allChunks.filter(chunk => !state.uploadedChunks.includes(chunk));
  }
};
