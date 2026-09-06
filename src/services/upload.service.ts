import apiClient from '../lib/api-client';
import { uploadPersistenceService, type UploadState } from './upload-persistence.service';

/**
 * Dynamic chunk size based on file size:
 * - Small files (<10MB): 2MB chunks
 * - Medium files (10-100MB): 4MB chunks  
 * - Large files (100MB-1GB): 8MB chunks
 * - Very large files (>1GB): 16MB chunks
 */
function getOptimalChunkSize(fileSize: number): number {
  const MB = 1024 * 1024;
  const GB = 1024 * MB;

  if (fileSize < 10 * MB) {
    return 2 * MB;  // 2MB for small files
  } else if (fileSize < 100 * MB) {
    return 4 * MB;  // 4MB for medium files
  } else if (fileSize < 1 * GB) {
    return 8 * MB;  // 8MB for large files
  } else {
    return 16 * MB; // 16MB for very large files
  }
}

export class FileUploader {
  private onProgress: (progress: number) => void;
  private abortController: AbortController | null = null;
  private currentFileId: string | null = null;
  private chunkSize: number = 0;

  constructor(onProgress: (progress: number) => void) {
    this.onProgress = onProgress;
    console.log('[FileUploader] Initialized');
  }

  async upload(file: File, folderId?: string): Promise<string> {
    this.chunkSize = getOptimalChunkSize(file.size);
    const totalChunks = Math.ceil(file.size / this.chunkSize);
    
    console.log('[FileUploader] Starting upload:', {
      fileName: file.name,
      fileSize: file.size,
      fileSizeMB: (file.size / 1024 / 1024).toFixed(2) + ' MB',
      folderId: folderId || 'root',
      chunkSize: this.chunkSize,
      chunkSizeMB: (this.chunkSize / 1024 / 1024).toFixed(2) + ' MB',
      totalChunks
    });

    this.abortController = new AbortController();
    
    try {
      // Initialize upload session
      console.log('[FileUploader] Initializing upload session...');
      const sessionResponse = await apiClient.post('/api/upload/init', {
        fileName: file.name,
        fileSize: file.size,
        folderId: folderId || null,
      });
      
      const { fileId } = sessionResponse.data;
      this.currentFileId = fileId;
      console.log('[FileUploader] Upload session initialized:', { fileId });

      // Save initial upload state
      const uploadState: UploadState = {
        fileId,
        fileName: file.name,
        fileSize: file.size,
        folderId: folderId || null,
        uploadedChunks: [],
        totalChunks,
        chunkSize: this.chunkSize,
        startedAt: new Date().toISOString()
      };
      uploadPersistenceService.saveUploadState(uploadState);

      // Upload chunks
      for (let i = 0; i < totalChunks; i++) {
        if (this.abortController.signal.aborted) {
          console.warn('[FileUploader] Upload cancelled by user');
          throw new Error('Upload cancelled');
        }

        const start = i * this.chunkSize;
        const end = Math.min(start + this.chunkSize, file.size);
        const chunk = file.slice(start, end);
        const chunkSizeMB = (chunk.size / 1024 / 1024).toFixed(2);

        console.log(`[FileUploader] Uploading chunk ${i + 1}/${totalChunks}:`, {
          serialNumber: i,
          chunkSize: `${chunkSizeMB} MB`,
          byteRange: `${start}-${end}`
        });

        const formData = new FormData();
        formData.append('file', chunk, `chunk_${i}`);
        formData.append('fileId', fileId);
        formData.append('serialNumber', i.toString());

        const uploadStart = Date.now();
        await apiClient.post('/api/upload/chunk', formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
          signal: this.abortController.signal,
        });
        const uploadTime = Date.now() - uploadStart;

        // Update persisted state
        uploadPersistenceService.updateUploadedChunks(fileId, i);

        const progress = ((i + 1) / totalChunks) * 100;
        this.onProgress(progress);
        console.log(`[FileUploader] Chunk ${i + 1}/${totalChunks} uploaded successfully:`, {
          uploadTime: `${uploadTime}ms`,
          progress: `${progress.toFixed(1)}%`
        });
      }

      // Complete upload
      console.log('[FileUploader] All chunks uploaded. Completing upload...');
      await apiClient.post('/api/upload/complete', null, {
        params: { fileId },
      });

      // Remove from persistence
      uploadPersistenceService.removeUploadState(fileId);

      console.log('[FileUploader] Upload completed successfully:', { fileId });
      return fileId;
    } catch (error: any) {
      // Check if upload was cancelled
      const wasCancelled = this.abortController?.signal.aborted || 
                          error.name === 'CanceledError' || 
                          error.code === 'ERR_CANCELED' ||
                          error.message === 'Upload cancelled';
      
      if (wasCancelled && this.currentFileId) {
        console.log('[FileUploader] Cleaning up cancelled upload:', { fileId: this.currentFileId });
        try {
          await this.cancelUpload(this.currentFileId);
        } catch (cleanupError) {
          console.error('[FileUploader] Failed to cleanup cancelled upload:', cleanupError);
        }
        uploadPersistenceService.removeUploadState(this.currentFileId);
      } else {
        console.error('[FileUploader] Upload failed:', error);
      }
      throw error;
    }
  }

  /**
   * Resume an interrupted upload
   */
  async resumeUpload(fileId: string, file: File): Promise<string> {
    console.log('[FileUploader] Resuming upload:', { fileId });
    
    const uploadState = uploadPersistenceService.getUploadState(fileId);
    if (!uploadState) {
      throw new Error('No saved upload state found');
    }

    this.chunkSize = uploadState.chunkSize;
    this.currentFileId = fileId;
    this.abortController = new AbortController();

    const remainingChunks = uploadPersistenceService.getRemainingChunks(fileId);
    console.log('[FileUploader] Remaining chunks to upload:', remainingChunks.length);

    try {
      // Upload remaining chunks
      for (const chunkIndex of remainingChunks) {
        if (this.abortController.signal.aborted) {
          throw new Error('Upload cancelled');
        }

        const start = chunkIndex * this.chunkSize;
        const end = Math.min(start + this.chunkSize, file.size);
        const chunk = file.slice(start, end);

        console.log(`[FileUploader] Resuming chunk ${chunkIndex + 1}/${uploadState.totalChunks}`);

        const formData = new FormData();
        formData.append('file', chunk, `chunk_${chunkIndex}`);
        formData.append('fileId', fileId);
        formData.append('serialNumber', chunkIndex.toString());

        await apiClient.post('/api/upload/chunk', formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
          signal: this.abortController.signal,
        });

        uploadPersistenceService.updateUploadedChunks(fileId, chunkIndex);

        const progress = ((uploadState.uploadedChunks.length + 1) / uploadState.totalChunks) * 100;
        this.onProgress(progress);
      }

      // Complete upload
      await apiClient.post('/api/upload/complete', null, {
        params: { fileId },
      });

      uploadPersistenceService.removeUploadState(fileId);
      console.log('[FileUploader] Upload resumed and completed:', { fileId });
      
      return fileId;
    } catch (error: any) {
      console.error('[FileUploader] Resume upload failed:', error);
      throw error;
    }
  }

  async cancelUpload(fileId: string): Promise<void> {
    try {
      console.log('[FileUploader] Hard deleting file and chunks:', { fileId });
      await apiClient.delete(`/api/files/${fileId}/hard`);
      uploadPersistenceService.removeUploadState(fileId);
      console.log('[FileUploader] File and chunks permanently deleted successfully');
    } catch (error) {
      console.error('[FileUploader] Failed to hard delete file chunks:', error);
    }
  }

  cancel(): void {
    console.log('[FileUploader] Cancelling upload...');
    if (this.abortController) {
      this.abortController.abort();
    }
  }
}
