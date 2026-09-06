import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Home, FileText, Cloud, Database, Trash2,
  Activity, Settings, Shield, ChevronDown, HelpCircle, Bell,
  RotateCcw, Trash as TrashIcon, Clock, AlertCircle, ChevronRight
} from 'lucide-react';
import { trashService } from '../services/trash.service';
import { storageService, type AccountStorageStats } from '../services/storage.service';
import { UserMenu } from '../components/UserMenu';
import type { FileMetadata } from '../types';
import toast from 'react-hot-toast';
import './Trash.css';

export function Trash() {
  const [files, setFiles] = useState<FileMetadata[]>([]);
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [storageAccounts, setStorageAccounts] = useState<AccountStorageStats[]>([]);
  const [usedStorageBytes, setUsedStorageBytes] = useState(0);
  const [totalStorageBytes, setTotalStorageBytes] = useState(0);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    console.log('[Trash] Loading trash data...');
    setLoading(true);
    
    try {
      const [trashFiles, storageData] = await Promise.all([
        trashService.listTrash(),
        storageService.getStats().catch(() => ({
          totalQuotaBytes: 0,
          usedQuotaBytes: 0,
          availableQuotaBytes: 0,
          accounts: [] as AccountStorageStats[]
        }))
      ]);
      
      console.log('[Trash] Data loaded:', {
        filesInTrash: trashFiles.length,
        storageAccounts: storageData.accounts?.length || 0
      });
      
      setFiles(trashFiles);
      setStorageAccounts(storageData.accounts || []);
      setUsedStorageBytes(storageData.usedQuotaBytes || 0);
      setTotalStorageBytes(storageData.totalQuotaBytes || 0);
    } catch (error) {
      console.error('[Trash] Failed to load data:', error);
      toast.error('Failed to load trash');
    } finally {
      setLoading(false);
    }
  }

  async function handleRestore(fileId: string, fileName: string) {
    console.log('[Trash] Restoring file:', { fileId, fileName });
    
    try {
      await trashService.restoreFile(fileId);
      console.log('[Trash] File restored successfully');
      toast.success(`"${fileName}" restored`);
      setFiles(files.filter(f => f.id !== fileId));
      setSelectedFiles(prev => {
        const next = new Set(prev);
        next.delete(fileId);
        return next;
      });
    } catch (error) {
      console.error('[Trash] Failed to restore file:', error);
      toast.error('Failed to restore file');
    }
  }

  async function handlePermanentDelete(fileId: string, fileName: string) {
    console.log('[Trash] Permanent delete requested:', { fileId, fileName });
    
    if (!confirm(`Permanently delete "${fileName}"?\n\nThis action cannot be undone!`)) {
      console.log('[Trash] Permanent delete cancelled');
      return;
    }

    try {
      await trashService.permanentlyDeleteFile(fileId);
      console.log('[Trash] File permanently deleted');
      toast.success('File permanently deleted');
      setFiles(files.filter(f => f.id !== fileId));
      setSelectedFiles(prev => {
        const next = new Set(prev);
        next.delete(fileId);
        return next;
      });
    } catch (error) {
      console.error('[Trash] Failed to delete file:', error);
      toast.error('Failed to delete file');
    }
  }

  async function handleEmptyTrash() {
    console.log('[Trash] Empty trash requested');
    
    if (!confirm(
      `Empty trash? This will permanently delete all ${files.length} items.\n\n` +
      `This action cannot be undone!`
    )) {
      console.log('[Trash] Empty trash cancelled');
      return;
    }

    try {
      const fileIds = files.map(f => f.id);
      await trashService.emptyTrash(fileIds);
      console.log('[Trash] Trash emptied');
      toast.success('Trash emptied');
      setFiles([]);
      setSelectedFiles(new Set());
    } catch (error) {
      console.error('[Trash] Failed to empty trash:', error);
      toast.error('Failed to empty trash');
    }
  }

  async function handleRestoreAll() {
    console.log('[Trash] Restore all requested');
    
    try {
      const fileIds = Array.from(selectedFiles.size > 0 ? selectedFiles : files.map(f => f.id));
      await trashService.restoreAll(fileIds);
      console.log('[Trash] All files restored');
      toast.success(`${fileIds.length} items restored`);
      setFiles(files.filter(f => !fileIds.includes(f.id)));
      setSelectedFiles(new Set());
    } catch (error) {
      console.error('[Trash] Failed to restore all:', error);
      toast.error('Failed to restore files');
    }
  }

  function toggleFileSelection(fileId: string) {
    setSelectedFiles(prev => {
      const next = new Set(prev);
      if (next.has(fileId)) {
        next.delete(fileId);
      } else {
        next.add(fileId);
      }
      return next;
    });
  }

  function toggleSelectAll() {
    if (selectedFiles.size === files.length) {
      setSelectedFiles(new Set());
    } else {
      setSelectedFiles(new Set(files.map(f => f.id)));
    }
  }

  function formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return (bytes / Math.pow(k, i)).toFixed(1) + ' ' + sizes[i];
  }

  function formatDate(dateString: string): string {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function getFileIcon(fileName: string) {
    const ext = fileName.split('.').pop()?.toLowerCase();
    if (['pdf'].includes(ext || '')) return '📄';
    if (['jpg', 'jpeg', 'png', 'gif'].includes(ext || '')) return '🖼️';
    if (['mp4', 'avi', 'mov'].includes(ext || '')) return '🎬';
    if (['zip', 'rar', '7z'].includes(ext || '')) return '📦';
    if (['doc', 'docx'].includes(ext || '')) return '📝';
    if (['xls', 'xlsx'].includes(ext || '')) return '📊';
    return '📄';
  }

  const storagePercentage = totalStorageBytes > 0 ? (usedStorageBytes / totalStorageBytes) * 100 : 0;
  const totalSize = files.reduce((sum, file) => sum + file.size, 0);
  const itemsOlderThan30Days = files.filter(f => trashService.getDaysUntilDeletion(f.updatedAt) === 0).length;

  return (
    <div className="trash-layout">
      {/* Sidebar */}
      <aside className="trash-sidebar">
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
          <Link to="/files" className="nav-item">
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
          <Link to="/trash" className="nav-item active">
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
      <main className="trash-main">
        {/* Top Bar */}
        <header className="trash-topbar">
          <div className="topbar-left">
            <h2>Trash</h2>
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
          <div>
            <h1>🗑️ Trash</h1>
            <p>Files and folders in trash will be permanently deleted after 30 days</p>
          </div>
          <div className="header-actions">
            {files.length > 0 && (
              <>
                <button className="btn-secondary" onClick={handleRestoreAll}>
                  <RotateCcw size={20} />
                  Restore {selectedFiles.size > 0 ? `Selected (${selectedFiles.size})` : 'All'}
                </button>
                <button className="btn-danger" onClick={handleEmptyTrash}>
                  <TrashIcon size={20} />
                  Empty Trash
                </button>
              </>
            )}
          </div>
        </div>

        {/* Trash Info */}
        <div className="trash-info">
          <div className="info-card">
            <Clock size={20} className="info-icon" />
            <div>
              <h3>Items in trash</h3>
              <p>Items will be permanently deleted after 30 days</p>
            </div>
            <div className="info-stat">
              <strong>{files.length}</strong>
              <span>items</span>
            </div>
          </div>

          {itemsOlderThan30Days > 0 && (
            <div className="info-card warning">
              <AlertCircle size={20} className="info-icon" />
              <div>
                <h3>Items older than 30 days</h3>
                <p>These items will be automatically deleted</p>
              </div>
              <div className="info-stat">
                <strong>{itemsOlderThan30Days}</strong>
                <span>items</span>
              </div>
            </div>
          )}
        </div>

        {/* Trash Summary */}
        <div className="trash-summary">
          <div className="summary-card">
            <div className="summary-icon">
              <Trash2 size={32} />
            </div>
            <div className="summary-content">
              <h3>{files.length}</h3>
              <p>Total items</p>
            </div>
          </div>

          <div className="summary-card">
            <div className="summary-icon">
              <Database size={32} />
            </div>
            <div className="summary-content">
              <h3>{formatBytes(totalSize)}</h3>
              <p>Total size</p>
            </div>
          </div>
        </div>

        {/* Trash Content */}
        <div className="trash-content">
          {loading ? (
            <p className="loading-text">Loading trash...</p>
          ) : files.length === 0 ? (
            <div className="empty-state">
              <Trash2 size={64} color="#CBD5E0" />
              <h4>Trash is empty</h4>
              <p>Deleted files will appear here</p>
            </div>
          ) : (
            <div className="trash-table">
              <div className="table-header">
                <input
                  type="checkbox"
                  checked={selectedFiles.size === files.length}
                  onChange={toggleSelectAll}
                />
                <span>Name</span>
                <span>Size</span>
                <span>Deleted On</span>
                <span>Expires In</span>
                <span>Actions</span>
              </div>

              {files.map((file) => {
                const daysLeft = trashService.getDaysUntilDeletion(file.updatedAt);
                const isExpiring = trashService.isExpiringSoon(file.updatedAt);

                return (
                  <div key={file.id} className="table-row">
                    <input
                      type="checkbox"
                      checked={selectedFiles.has(file.id)}
                      onChange={() => toggleFileSelection(file.id)}
                    />
                    <div className="file-name">
                      <span className="file-icon">{getFileIcon(file.name)}</span>
                      <span className="file-name-text">{file.name}</span>
                    </div>
                    <span className="file-size">{formatBytes(file.size)}</span>
                    <span className="file-date">{formatDate(file.updatedAt)}</span>
                    <span className={`expires-in ${isExpiring ? 'expiring' : ''}`}>
                      {daysLeft === 0 ? 'Today' : `${daysLeft} days`}
                    </span>
                    <div className="file-actions">
                      <button
                        className="action-btn restore"
                        onClick={() => handleRestore(file.id, file.name)}
                        title="Restore"
                      >
                        <RotateCcw size={16} />
                      </button>
                      <button
                        className="action-btn delete"
                        onClick={() => handlePermanentDelete(file.id, file.name)}
                        title="Delete permanently"
                      >
                        <TrashIcon size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Tips */}
        <div className="trash-tips">
          <h3>💡 Tips</h3>
          <ul>
            <li>✓ Deleted items are moved to trash</li>
            <li>✓ You can restore items within 30 days</li>
            <li>✓ After 30 days, items are deleted permanently</li>
            <li>✓ Empty trash to free up space immediately</li>
          </ul>
        </div>
      </main>
    </div>
  );
}
