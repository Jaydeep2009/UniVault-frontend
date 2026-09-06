import { useState, useEffect, useRef } from 'react';
import React from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Home, FileText, Upload, Cloud, Database, Trash2,
  Activity, Settings, Search, HelpCircle, Bell, ChevronRight, ChevronDown,
  Shield, FolderPlus, Folder as FolderIcon, Grid3x3, List,
  SlidersHorizontal, MoreVertical, Download, Trash, ArrowRight
} from 'lucide-react';
import { fileService } from '../services/file.service';
import { folderService } from '../services/folder.service';
import { storageService, type AccountStorageStats } from '../services/storage.service';
import { FileUploader } from '../services/upload.service';
import { uploadPersistenceService } from '../services/upload-persistence.service';
import { UserMenu } from '../components/UserMenu';
import apiClient from '../lib/api-client';
import type { FileMetadata, Folder } from '../types';
import toast from 'react-hot-toast';
import './Files.css';

export function Files() {
  const [searchParams] = useSearchParams();
  const currentFolderId = searchParams.get('folder');
  
  const [files, setFiles] = useState<FileMetadata[]>([]);
  const [allFiles, setAllFiles] = useState<FileMetadata[]>([]); // All files for search
  const [folders, setFolders] = useState<Folder[]>([]);
  const [breadcrumbs, setBreadcrumbs] = useState<Folder[]>([]);
  const [folderItemCounts, setFolderItemCounts] = useState<Record<string, number>>({});
  const [storageAccounts, setStorageAccounts] = useState<AccountStorageStats[]>([]);
  const [usedStorageBytes, setUsedStorageBytes] = useState(0);
  const [totalStorageBytes, setTotalStorageBytes] = useState(0);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadingFileName, setUploadingFileName] = useState('');
  const [currentUploader, setCurrentUploader] = useState<FileUploader | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('list');
  const [showNewFolderModal, setShowNewFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadCurrentFolder();
    loadData();
    checkOngoingUploads();
  }, [currentFolderId]);

  // Prevent page refresh/close during upload and cleanup on unmount
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (uploading && currentUploader) {
        e.preventDefault();
        e.returnValue = 'Upload in progress. Are you sure you want to leave?';
        return e.returnValue;
      }
    };
    
    window.addEventListener('beforeunload', handleBeforeUnload);
    
    // Cleanup incomplete uploads on component unmount (page close/refresh)
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      
      // If component unmounts while uploading, cleanup
      if (uploading && currentUploader) {
        console.log('[Files] Page unloading during upload, cleaning up...');
        cleanupIncompleteUploads();
      }
    };
  }, [uploading, currentUploader]);

  async function loadCurrentFolder() {
    console.log('[Files] Loading current folder:', { currentFolderId });
    if (currentFolderId) {
      try {
        const folder = await folderService.getFolder(currentFolderId);
        console.log('[Files] Current folder loaded:', folder);
        await buildBreadcrumbs(folder);
      } catch (error) {
        console.error('[Files] Failed to load folder:', error);
        toast.error('Failed to load folder');
        setBreadcrumbs([]);
      }
    } else {
      console.log('[Files] At root level, no folder to load');
      setBreadcrumbs([]);
    }
  }

  async function checkOngoingUploads() {
    console.log('[Files] Checking for ongoing uploads...');
    uploadPersistenceService.cleanupStaleUploads();
    
    const allUploads = uploadPersistenceService.getAllUploads();
    const uploadIds = Object.keys(allUploads);
    
    if (uploadIds.length > 0) {
      console.log('[Files] Found incomplete uploads from previous session:', uploadIds.length);
      
      // Clean up all incomplete uploads from backend
      for (const fileId of uploadIds) {
        const uploadState = allUploads[fileId];
        console.log('[Files] Cleaning up incomplete upload:', {
          fileId,
          fileName: uploadState.fileName,
          progress: uploadPersistenceService.getUploadProgress(fileId)
        });
        
        try {
          await fileService.deleteFile(fileId);
          console.log('[Files] Incomplete upload cleaned up from backend:', fileId);
        } catch (error) {
          console.error('[Files] Failed to cleanup incomplete upload:', error);
        }
        
        uploadPersistenceService.removeUploadState(fileId);
      }
      
      toast.error('Previous incomplete uploads were cleaned up');
    } else {
      console.log('[Files] No incomplete uploads found');
    }
  }

  function cleanupIncompleteUploads() {
    const allUploads = uploadPersistenceService.getAllUploads();
    const uploadIds = Object.keys(allUploads);
    
    // Mark uploads for cleanup (actual cleanup happens on next page load)
    console.log('[Files] Marking incomplete uploads for cleanup:', uploadIds.length);
  }

  async function buildBreadcrumbs(folder: Folder) {
    console.log('[Files] Building breadcrumbs for folder:', folder.name);
    const crumbs: Folder[] = [folder];
    let current = folder;
    
    while (current.parentFolderId) {
      try {
        const parent = await folderService.getFolder(current.parentFolderId);
        crumbs.unshift(parent);
        current = parent;
      } catch {
        break;
      }
    }
    
    console.log('[Files] Breadcrumbs built:', crumbs.map(c => c.name));
    setBreadcrumbs(crumbs);
  }

  async function loadData() {
    console.log('[Files] Loading data:', { currentFolderId });
    setLoading(true);
    const startTime = Date.now();
    
    try {
      const [filesData, allFilesData, foldersData, storageData] = await Promise.all([
        currentFolderId 
          ? folderService.listFilesInFolder(currentFolderId)
          : fileService.listFiles().then(f => f.filter(file => !file.folderId)),
        fileService.listFiles(), // Load all files for search
        folderService.listFolders(currentFolderId),
        storageService.getStats().catch(() => ({ 
          totalQuotaBytes: 0,
          usedQuotaBytes: 0, 
          availableQuotaBytes: 0,
          accounts: [] as AccountStorageStats[] 
        }))
      ]);
      
      console.log('[Files] Data loaded:', {
        filesInCurrentFolder: filesData.length,
        totalFilesForSearch: allFilesData.length,
        folders: foldersData.length,
        storageAccounts: storageData.accounts?.length || 0,
        loadTime: `${Date.now() - startTime}ms`
      });
      
      setFiles(filesData);
      setAllFiles(allFilesData);
      setFolders(foldersData);
      setStorageAccounts(storageData.accounts || []);
      setUsedStorageBytes(storageData.usedQuotaBytes || 0);
      setTotalStorageBytes(storageData.totalQuotaBytes || 0);

      console.log('[Files] Storage stats:', {
        usedStorageGB: ((storageData.usedQuotaBytes || 0) / 1024 / 1024 / 1024).toFixed(2) + ' GB',
        totalStorageGB: ((storageData.totalQuotaBytes || 0) / 1024 / 1024 / 1024).toFixed(2) + ' GB',
        percentage: storageData.totalQuotaBytes 
          ? ((storageData.usedQuotaBytes / storageData.totalQuotaBytes) * 100).toFixed(1) + '%'
          : '0%'
      });

      // Load item counts (files + subfolders) for each folder
      console.log('[Files] Loading item counts for folders...');
      const counts: Record<string, number> = {};
      for (const folder of foldersData) {
        try {
          const [folderFiles, subfolders] = await Promise.all([
            folderService.listFilesInFolder(folder.id),
            folderService.listFolders(folder.id)
          ]);
          const totalItems = folderFiles.length + subfolders.length;
          counts[folder.id] = totalItems;
          console.log(`[Files] Folder "${folder.name}" contains ${totalItems} items (${folderFiles.length} files + ${subfolders.length} folders)`);
        } catch {
          counts[folder.id] = 0;
        }
      }
      setFolderItemCounts(counts);
      console.log('[Files] All folder counts loaded');
    } catch (error) {
      console.error('[Files] Failed to load data:', error);
      toast.error('Failed to load files');
    } finally {
      setLoading(false);
      console.log('[Files] Data loading complete');
    }
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) {
      console.log('[Files] No file selected');
      return;
    }

    console.log('[Files] File selected for upload:', {
      name: selectedFile.name,
      size: selectedFile.size,
      sizeMB: (selectedFile.size / 1024 / 1024).toFixed(2) + ' MB',
      type: selectedFile.type,
      folderId: currentFolderId || 'root'
    });

    setUploading(true);
    setUploadProgress(0);
    setUploadingFileName(selectedFile.name);

    // Show warning toast
    toast('Upload started! Please do not refresh or close the page.', {
      icon: '⚠️',
      duration: 5000,
    });

    const uploader = new FileUploader((progress) => {
      setUploadProgress(Math.round(progress));
    });
    setCurrentUploader(uploader);

    try {
      console.log('[Files] Starting upload...');
      const fileId = await uploader.upload(selectedFile, currentFolderId || undefined);
      console.log('[Files] Upload completed successfully, fileId:', fileId);
      toast.success('File uploaded successfully!');
      
      // Small delay to show 100% before reload
      await new Promise(resolve => setTimeout(resolve, 500));
      
      console.log('[Files] Reloading data...');
      await loadData();
    } catch (error: any) {
      const wasCancelled = error.name === 'CanceledError' || 
                          error.code === 'ERR_CANCELED' ||
                          error.message?.includes('cancel');
      
      if (wasCancelled) {
        console.warn('[Files] Upload was cancelled by user');
        // Don't show error toast for cancelled uploads
      } else {
        console.error('[Files] Upload failed:', error);
        toast.error(error.message || 'Upload failed');
      }
    } finally {
      setUploading(false);
      setUploadProgress(0);
      setUploadingFileName('');
      setCurrentUploader(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      console.log('[Files] Upload process finished');
    }
  }

  async function handleCancelUpload() {
    console.log('[Files] Cancel upload requested');
    
    // Prevent duplicate cancel calls using ref to avoid React state timing issues
    if (isCancelling) {
      console.warn('[Files] Cancel already in progress, ignoring duplicate request');
      return;
    }
    
    if (!currentUploader) {
      console.warn('[Files] No active uploader to cancel');
      return;
    }

    // Set flag immediately to block duplicate calls
    setIsCancelling(true);

    // Cancel the upload (this stops axios requests)
    currentUploader.cancel();
    
    // Get the current upload state to find fileId
    const allUploads = uploadPersistenceService.getAllUploads();
    const fileId = Object.keys(allUploads).find(id => {
      const state = allUploads[id];
      return state.fileName === uploadingFileName;
    });
    
    if (fileId) {
      console.log('[Files] Hard deleting cancelled upload from backend:', fileId);
      try {
        // Use hard delete endpoint for incomplete uploads
        await apiClient.delete(`/api/files/${fileId}/hard`);
        uploadPersistenceService.removeUploadState(fileId);
        console.log('[Files] Cancelled upload permanently deleted successfully');
        toast.success('Upload cancelled');
      } catch (error: any) {
        // Check if it's already deleted (404 or optimistic locking error means another request succeeded)
        const alreadyDeleted = error?.response?.status === 404 || 
                              error?.message?.includes('OptimisticLocking') ||
                              error?.response?.data?.message?.includes('not found');
        
        if (alreadyDeleted) {
          console.warn('[Files] File already deleted (possible duplicate request, but handled)');
          uploadPersistenceService.removeUploadState(fileId);
          toast.success('Upload cancelled');
        } else {
          console.error('[Files] Failed to delete cancelled upload:', error);
          toast.error('Failed to cleanup cancelled upload');
        }
      }
    }
    
    // Reset upload state
    setUploading(false);
    setUploadProgress(0);
    setUploadingFileName('');
    setCurrentUploader(null);
    setIsCancelling(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  async function handleCreateFolder() {
    if (!newFolderName.trim()) {
      console.warn('[Files] Empty folder name provided');
      toast.error('Folder name cannot be empty');
      return;
    }

    console.log('[Files] Creating folder:', {
      name: newFolderName.trim(),
      parentFolderId: currentFolderId || 'root'
    });

    try {
      await folderService.createFolder(newFolderName.trim(), currentFolderId);
      console.log('[Files] Folder created successfully');
      toast.success('Folder created!');
      setNewFolderName('');
      setShowNewFolderModal(false);
      console.log('[Files] Reloading data...');
      loadData();
    } catch (error) {
      console.error('[Files] Failed to create folder:', error);
      toast.error('Failed to create folder');
    }
  }

  async function handleDelete(fileId: string, fileName: string) {
    console.log('[Files] Delete requested:', { fileId, fileName });
    if (!confirm(`Move "${fileName}" to trash?`)) {
      console.log('[Files] Delete cancelled by user');
      return;
    }

    try {
      console.log('[Files] Deleting file...');
      await fileService.deleteFile(fileId);
      console.log('[Files] File deleted successfully');
      toast.success('Moved to trash');
      setFiles(files.filter(f => f.id !== fileId));
    } catch (error) {
      console.error('[Files] Failed to delete file:', error);
      toast.error('Failed to delete file');
    }
  }

  async function handleDownload(fileId: string, fileName: string) {
    console.log('[Files] Download requested:', { fileId, fileName });
    try {
      await fileService.downloadFile(fileId, fileName);
      console.log('[Files] Download started');
      toast.success('Download started');
    } catch (error) {
      console.error('[Files] Download failed:', error);
      toast.error('Download failed');
    }
  }

  function formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return (bytes / Math.pow(k, i)).toFixed(1) + ' ' + sizes[i];
  }

  function formatTimeAgo(dateString: string): string {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    
    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes} min ago`;
    if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    return `${days} day${days > 1 ? 's' : ''} ago`;
  }

  function getFileIcon(fileName: string) {
    const ext = fileName.split('.').pop()?.toLowerCase();
    if (['pdf'].includes(ext || '')) return '📄';
    if (['jpg', 'jpeg', 'png', 'gif'].includes(ext || '')) return '🖼️';
    if (['mp4', 'avi', 'mov'].includes(ext || '')) return '🎬';
    if (['zip', 'rar', '7z'].includes(ext || '')) return '📦';
    if (['doc', 'docx'].includes(ext || '')) return '📝';
    if (['xls', 'xlsx'].includes(ext || '')) return '📊';
    if (['ppt', 'pptx'].includes(ext || '')) return '📊';
    return '📄';
  }

  function getFileType(fileName: string): string {
    const ext = fileName.split('.').pop()?.toUpperCase();
    return ext || 'FILE';
  }

  function truncateFileName(fileName: string, maxLength: number = 40): string {
    if (fileName.length <= maxLength) return fileName;
    
    const extension = fileName.split('.').pop() || '';
    const nameWithoutExt = fileName.substring(0, fileName.lastIndexOf('.'));
    const truncateLength = maxLength - extension.length - 4; // -4 for "..." and "."
    
    if (nameWithoutExt.length > truncateLength) {
      return `${nameWithoutExt.substring(0, truncateLength)}...${extension}`;
    }
    
    return fileName;
  }

  function getStatusBadge(status: string) {
    const badges: Record<string, { text: string; className: string }> = {
      READY: { text: 'Synced', className: 'status-synced' },
      UPLOADING: { text: 'Uploading', className: 'status-uploading' },
      FAILED: { text: 'Sync failed', className: 'status-failed' },
      DELETED: { text: 'Deleted', className: 'status-deleted' },
    };
    return badges[status] || { text: status, className: 'status-default' };
  }

  // Filter files - if searching, search all files; otherwise show current folder files
  const filteredFiles = searchQuery.trim() 
    ? allFiles.filter(file => file.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : files;

  const totalFiles = files.length + folders.length;
  const storagePercentage = totalStorageBytes > 0 ? (usedStorageBytes / totalStorageBytes) * 100 : 0;

  return (
    <div className="files-layout">
      {/* Sidebar */}
      <aside className="files-sidebar">
        <div className="sidebar-header">
          <div className="logo">
            <Shield size={24} className="logo-icon" />
            <div>
              <h2>UniVault</h2>
              <p>One Vault. Every Cloud.</p>
            </div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <Link to="/dashboard" className="nav-item">
            <Home size={20} />
            <span>Home</span>
          </Link>
          <Link to="/files" className="nav-item active">
            <FileText size={20} />
            <span>My Files</span>
          </Link>
          <Link to="/providers" className="nav-item">
            <Cloud size={20} />
            <span>Providers</span>
          </Link>
          <Link to="/backup" className="nav-item">
            <Database size={20} />
            <span>Backup Center</span>
          </Link>
          <Link to="/trash" className="nav-item">
            <Trash2 size={20} />
            <span>Trash</span>
          </Link>
          <Link to="/activity" className="nav-item">
            <Activity size={20} />
            <span>Activity</span>
          </Link>
          <Link to="/settings" className="nav-item">
            <Settings size={20} />
            <span>Settings</span>
          </Link>
        </nav>

        {/* Storage Pool */}
        <div className="storage-pool">
          <h4>Unified Storage Pool</h4>
          <div className="storage-circle">
            <svg viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="40" fill="none" stroke="#e2e8f0" strokeWidth="8" />
              <circle
                cx="50"
                cy="50"
                r="40"
                fill="none"
                stroke="url(#gradient)"
                strokeWidth="8"
                strokeDasharray={`${storagePercentage * 2.51} 251`}
                strokeLinecap="round"
                transform="rotate(-90 50 50)"
              />
              <defs>
                <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#667eea" />
                  <stop offset="100%" stopColor="#764ba2" />
                </linearGradient>
              </defs>
            </svg>
            <div className="storage-text">
              <strong>{Math.round(storagePercentage)}%</strong>
              <span>Used</span>
            </div>
          </div>
          <div className="storage-info">
            <p><strong>{formatBytes(usedStorageBytes)}</strong> used of {formatBytes(totalStorageBytes)}</p>
            <p className="storage-available">{formatBytes(totalStorageBytes - usedStorageBytes)} available</p>
          </div>
          <button className="view-details-btn">
            View details <ArrowRight size={14} />
          </button>
        </div>

        {/* Connected Accounts */}
        <div className="connected-accounts">
          <div className="connected-header">
            <Cloud size={18} />
            <h4>Connected Accounts</h4>
          </div>
          <p className="connected-count">{storageAccounts.length}</p>
          <Link to="/providers" className="manage-link">
            Manage providers <ChevronRight size={16} />
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <main className="files-main">
        {/* Top Bar */}
        <header className="files-topbar">
          <div className="topbar-left">
            <h2>My Files</h2>
          </div>
          <div className="topbar-actions">
            <button className="icon-btn">
              <HelpCircle size={20} />
            </button>
            <button className="icon-btn">
              <Bell size={20} />
              <span className="badge">2</span>
            </button>
            <UserMenu />
          </div>
        </header>

        {/* Page Header */}
        <div className="page-header">
          <div className="page-title">
            <h1>My Files</h1>
            <div className="breadcrumb">
              <Link to="/dashboard">Home</Link>
              <ChevronRight size={16} />
              <Link to="/files">My Files</Link>
              {breadcrumbs.map((crumb) => (
                <React.Fragment key={crumb.id}>
                  <ChevronRight size={16} />
                  <Link to={`/files?folder=${crumb.id}`}>{crumb.name}</Link>
                </React.Fragment>
              ))}
            </div>
          </div>
          <div className="page-actions">
            <button className="btn-secondary" onClick={() => setShowNewFolderModal(true)}>
              <FolderPlus size={20} />
              New Folder
            </button>
            <button className="btn-primary" onClick={() => fileInputRef.current?.click()}>
              <Upload size={20} />
              Upload Files
            </button>
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileSelect}
              style={{ display: 'none' }}
            />
          </div>
        </div>

        {/* Toolbar */}
        <div className="toolbar">
          <div className="search-input">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search in My Files..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="toolbar-actions">
            <div className="view-toggle">
              <button
                className={viewMode === 'grid' ? 'active' : ''}
                onClick={() => setViewMode('grid')}
              >
                <Grid3x3 size={18} />
              </button>
              <button
                className={viewMode === 'list' ? 'active' : ''}
                onClick={() => setViewMode('list')}
              >
                <List size={18} />
              </button>
            </div>
            <button className="toolbar-btn">
              <span>Sort by: Name (A-Z)</span>
              <ChevronDown size={16} />
            </button>
            <button className="toolbar-btn">
              <SlidersHorizontal size={18} />
              <span>Filter</span>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="files-content">
          {/* Folders Section */}
          {!searchQuery && folders.length > 0 && (
            <div className="section">
              <h3>Folders</h3>
              <div className="folders-grid">
                {folders.map((folder) => (
                  <Link
                    key={folder.id}
                    to={`/files?folder=${folder.id}`}
                    className="folder-card"
                  >
                    <div className="folder-icon">
                      <FolderIcon size={24} />
                    </div>
                    <div className="folder-info">
                      <h4>{folder.name}</h4>
                      <p>{folderItemCounts[folder.id] || 0} items</p>
                    </div>
                    <button className="folder-menu">
                      <MoreVertical size={16} />
                    </button>
                  </Link>
                ))}
              </div>
            </div>
          )}

            {/* Files Section */}
            <div className="section">
              <h3>Files</h3>
              {loading ? (
                <p className="loading-text">Loading files...</p>
              ) : filteredFiles.length === 0 && !uploading ? (
                <div className="empty-state">
                  <FileText size={64} color="#CBD5E0" />
                  <p>No files yet</p>
                  <button onClick={() => fileInputRef.current?.click()} className="btn-primary">
                    Upload Your First File
                  </button>
                </div>
              ) : (
                <div className="files-table">
                  <div className="table-header">
                    <span>Name</span>
                    <span>Size</span>
                    <span>Type</span>
                    <span>Modified</span>
                    <span>Status</span>
                    <span>Actions</span>
                  </div>
                  
                  {/* Show uploading file at top */}
                  {uploading && (
                    <div className="table-row uploading-row">
                      <div className="file-name" title={uploadingFileName}>
                        <span className="file-icon">{getFileIcon(uploadingFileName)}</span>
                        <span className="file-name-text">{uploadingFileName || 'Uploading...'}</span>
                      </div>
                      <span className="file-size">-</span>
                      <span className="file-type">{getFileType(uploadingFileName)}</span>
                      <span className="file-date">just now</span>
                      <span className="status-badge status-uploading">
                        {isCancelling ? 'Cancelling...' : `Uploading ${uploadProgress}%`}
                      </span>
                      <div className="file-actions">
                        <button 
                          className="action-btn" 
                          onClick={handleCancelUpload} 
                          disabled={isCancelling}
                          title={isCancelling ? 'Cancelling...' : 'Cancel upload'}
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  )}
                  
                  {filteredFiles.map((file) => (
                    <div key={file.id} className="table-row">
                      <div className="file-name" title={file.name}>
                        <span className="file-icon">{getFileIcon(file.name)}</span>
                        <span className="file-name-text">{file.name || 'Unnamed File'}</span>
                      </div>
                      <span className="file-size">{formatBytes(file.size)}</span>
                      <span className="file-type">{getFileType(file.name)}</span>
                      <span className="file-date">{formatTimeAgo(file.createdAt)}</span>
                      <span className={`status-badge ${getStatusBadge(file.status).className}`}>
                        {getStatusBadge(file.status).text}
                      </span>
                      <div className="file-actions">
                        <button className="action-btn" onClick={() => handleDownload(file.id, file.name)}>
                          <Download size={16} />
                        </button>
                        <button className="action-btn" onClick={() => handleDelete(file.id, file.name)}>
                          <Trash size={16} />
                        </button>
                        <button className="action-btn">
                          <MoreVertical size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <div className="pagination">
                <span>Showing 1 to 10 of {totalFiles} files</span>
                <div className="pagination-buttons">
                  <button>1</button>
                  <button>2</button>
                  <button>3</button>
                  <span>...</span>
                  <button>13</button>
                  <button className="next-btn">
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </div>
        </div>
      </main>

      {/* New Folder Modal */}
      {showNewFolderModal && (
        <div className="modal-overlay" onClick={() => setShowNewFolderModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Create New Folder</h2>
            <input
              type="text"
              placeholder="Folder name"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleCreateFolder()}
              autoFocus
            />
            <div className="modal-actions">
              <button onClick={() => setShowNewFolderModal(false)} className="btn-secondary">
                Cancel
              </button>
              <button onClick={handleCreateFolder} className="btn-primary">
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upload Progress */}
      {uploading && (
        <div className="upload-toast">
          <div className="upload-info">
            <Upload size={20} />
            <div>
              <p>{isCancelling ? 'Cancelling...' : `Uploading ${uploadingFileName}...`}</p>
              <span>{isCancelling ? '' : `${uploadProgress}%`}</span>
            </div>
            <button 
              className="cancel-upload-btn" 
              onClick={handleCancelUpload}
              disabled={isCancelling}
            >
              ✕
            </button>
          </div>
          {!isCancelling && (
            <div className="upload-progress-bar">
              <div className="upload-progress-fill" style={{ width: `${uploadProgress}%` }} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
