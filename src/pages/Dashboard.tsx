import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Home, FileText, Upload, Cloud, Database, Share2, Trash2,
  Activity, Settings, HelpCircle, Bell, ChevronRight,
  Shield, ArrowRight, MoreVertical
} from 'lucide-react';
import { fileService } from '../services/file.service';
import { storageService, type StorageStatsResponse } from '../services/storage.service';
import { UserMenu } from '../components/UserMenu';
import type { FileMetadata } from '../types';
import toast from 'react-hot-toast';
import dashboardIllustration from '../assets/dashboard-illustration.png';
import './Dashboard.css';

export function Dashboard() {
  const navigate = useNavigate();
  const [files, setFiles] = useState<FileMetadata[]>([]);
  const [storageStats, setStorageStats] = useState<StorageStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      const [filesData, storageData] = await Promise.all([
        fileService.listFiles(),
        storageService.getStats().catch(() => null)
      ]);
      setFiles(filesData);
      setStorageStats(storageData);
    } catch (error) {
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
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
    return '📄';
  }

  function getProviderColor(providerType: string): string {
    const colors: Record<string, string> = {
      GOOGLE_DRIVE: '#34A853',
      ONEDRIVE: '#0078D4',
      CLOUDFLARE_R2: '#F38020',
      BACKBLAZE_B2: '#E00000'
    };
    return colors[providerType] || '#667eea';
  }

  function getProviderName(providerType: string): string {
    const names: Record<string, string> = {
      GOOGLE_DRIVE: 'Google Drive',
      ONEDRIVE: 'OneDrive',
      CLOUDFLARE_R2: 'Cloudflare R2',
      BACKBLAZE_B2: 'Backblaze B2'
    };
    return names[providerType] || providerType;
  }

  const totalFiles = files.length;
  const sharedFiles = 18;
  const uploadsInProgress = files.filter(f => f.status === 'UPLOADING').length;
  const recentActivities = 12;
  const recentFiles = files.slice(0, 6);

  const usedStorageBytes = storageStats ? storageStats.usedQuotaBytes : 0;
  const totalStorageBytes = storageStats ? storageStats.totalQuotaBytes : 0;
  const storagePercentage = totalStorageBytes > 0 ? (usedStorageBytes / totalStorageBytes) * 100 : 0;

  return (
    <div className="dashboard-layout">
      {/* Sidebar */}
      <aside className="dashboard-sidebar">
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
          <Link to="/dashboard" className="nav-item active">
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
        </div>

        {/* Connected Accounts */}
        <div className="connected-accounts">
          <div className="connected-header">
            <Cloud size={18} />
            <h4>Connected Accounts</h4>
          </div>
          <p className="connected-count">{storageStats?.accounts.length || 0}</p>
          <Link to="/providers" className="manage-link">
            Manage providers <ChevronRight size={16} />
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <main className="dashboard-main">
        {/* Top Bar */}
        <header className="dashboard-topbar">
          <div className="topbar-left">
            <h2>Dashboard</h2>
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

        {/* Welcome Section */}
        <section className="welcome-section">
          <div>
            <h1>Welcome back! 👋</h1>
            <p>Here's what's happening with your UniVault</p>
          </div>
          <button className="btn-primary" onClick={() => navigate('/files')}>
            <Upload size={20} />
            Upload Files
          </button>
        </section>

        {/* Stats Grid */}
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon blue">
              <FileText size={24} />
            </div>
            <h3>{totalFiles}</h3>
            <p>Total Files</p>
            <button className="stat-link">
              View all files <ArrowRight size={14} />
            </button>
          </div>

          <div className="stat-card">
            <div className="stat-icon green">
              <Share2 size={24} />
            </div>
            <h3>{sharedFiles}</h3>
            <p>Shared with you</p>
            <button className="stat-link">
              View all <ArrowRight size={14} />
            </button>
          </div>

          <div className="stat-card">
            <div className="stat-icon orange">
              <Cloud size={24} />
            </div>
            <h3>{uploadsInProgress}</h3>
            <p>Uploads in progress</p>
            <button className="stat-link">
              View uploads <ArrowRight size={14} />
            </button>
          </div>

          <div className="stat-card">
            <div className="stat-icon purple">
              <Activity size={24} />
            </div>
            <h3>{recentActivities}</h3>
            <p>Recent activities</p>
            <button className="stat-link">
              View all <ArrowRight size={14} />
            </button>
          </div>
        </div>

        {/* Content Grid */}
        <div className="content-grid">
          {/* Left Column */}
          <div className="content-left">
            {/* One Vault Card */}
            <div className="vault-card">
              <div className="vault-content">
                <h3>
                  <span className="highlight">One vault</span> for all your clouds
                </h3>
                <p>UniVault intelligently stores your files in chunks across multiple cloud providers.</p>
              </div>
              <div className="vault-illustration">
                <img src={dashboardIllustration} alt="Cloud Vault" />
              </div>
            </div>

            {/* Recent Files */}
            <div className="recent-files-card">
              <div className="card-header">
                <h3>Recent Files</h3>
                <Link to="/files" className="view-link">
                  View all files <ArrowRight size={14} />
                </Link>
              </div>

              <div className="files-table">
                <div className="table-header">
                  <span>Name</span>
                  <span>Size</span>
                  <span>Modified</span>
                  <span></span>
                </div>
                {loading ? (
                  <p className="loading-text">Loading...</p>
                ) : recentFiles.length === 0 ? (
                  <div className="empty-state">
                    <FileText size={48} color="#CBD5E0" />
                    <p>No files yet</p>
                  </div>
                ) : (
                  recentFiles.map((file) => (
                    <div key={file.id} className="table-row">
                      <div className="file-name">
                        <span className="file-icon">{getFileIcon(file.name)}</span>
                        <span>{file.name}</span>
                      </div>
                      <span className="file-size">{formatBytes(file.size)}</span>
                      <span className="file-date">{formatTimeAgo(file.createdAt)}</span>
                      <button className="file-menu">
                        <MoreVertical size={16} />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <Link to="/files" className="go-to-files-btn">
                Go to My Files <ArrowRight size={16} />
              </Link>
            </div>
          </div>

          {/* Right Column */}
          <div className="content-right">
            {/* Storage by Provider */}
            <div className="card">
              <div className="card-header">
                <h3>Storage by Provider</h3>
                <Link to="/providers" className="manage-link-sm">
                  Manage providers <ArrowRight size={14} />
                </Link>
              </div>
              <div className="provider-list">
                {storageStats && storageStats.accounts.length > 0 ? (
                  storageStats.accounts.map((account) => {
                    const usagePercent = account.totalQuotaBytes > 0 
                      ? (account.usedQuotaBytes / account.totalQuotaBytes) * 100 
                      : 0;
                    const availablePercent = 100 - usagePercent;
                    const providerColor = getProviderColor(account.providerType);
                    const providerName = getProviderName(account.providerType);
                    
                    return (
                      <div key={account.accountId} className="provider-item">
                        <div className="provider-info">
                          <div className="provider-icon" style={{ background: `${providerColor}20` }}>
                            <Cloud size={20} color={providerColor} />
                          </div>
                          <span>{providerName}</span>
                        </div>
                        <div className="provider-stats">
                          <div className="progress-bar">
                            <div className="progress-fill" style={{ width: `${usagePercent}%`, background: providerColor }} />
                          </div>
                          <div className="provider-text">
                            <span>{formatBytes(account.usedQuotaBytes)} / {formatBytes(account.totalQuotaBytes)}</span>
                            <span className="available">{Math.round(availablePercent)}% available</span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="empty-state">
                    <Cloud size={48} color="#CBD5E0" />
                    <p>No storage providers connected</p>
                    <Link to="/providers" className="btn-primary" style={{ marginTop: '12px' }}>
                      Connect Provider
                    </Link>
                  </div>
                )}
              </div>
            </div>

            {/* Recent Activity */}
            <div className="card">
              <div className="card-header">
                <h3>Recent Activity</h3>
                <button className="view-link">
                  View all <ArrowRight size={14} />
                </button>
              </div>
              <div className="activity-list">
                {recentFiles.slice(0, 5).map((file) => (
                  <div key={file.id} className="activity-item">
                    <div className="activity-icon">{getFileIcon(file.name)}</div>
                    <div className="activity-info">
                      <p><strong>{file.name}</strong> uploaded</p>
                      <span>{formatTimeAgo(file.createdAt)}</span>
                    </div>
                    <div className="activity-status">✓</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Backup Center */}
            <div className="card backup-card">
              <Shield size={32} color="#667eea" />
              <h3>Backup Center</h3>
              <p>Protect your important data with automated backups</p>
              <button className="btn-secondary">
                Open Backup Center <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
