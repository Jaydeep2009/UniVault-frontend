import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Home, FileText, Cloud, Database, Trash2,
  Activity as ActivityIcon, Settings, Shield, ChevronDown, HelpCircle, Bell,
  Upload, Download, Share2, Trash, RotateCcw, LogIn, Link as LinkIcon,
  FileIcon, FolderIcon, MoreVertical, ArrowRight, Filter
} from 'lucide-react';
import { storageService, type AccountStorageStats } from '../services/storage.service';
import { activityService, type ActivityLog, type ActivityStats } from '../services/activity.service';
import { UserMenu } from '../components/UserMenu';
import googleDriveIcon from '../assets/google-drive-icon.png';
import toast from 'react-hot-toast';
import './Activity.css';

export function Activity() {
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [filteredActivities, setFilteredActivities] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [storageAccounts, setStorageAccounts] = useState<AccountStorageStats[]>([]);
  const [usedStorageBytes, setUsedStorageBytes] = useState(0);
  const [totalStorageBytes, setTotalStorageBytes] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  
  const [filterType, setFilterType] = useState<string>('all');
  const [filterDateRange, setFilterDateRange] = useState('last_30_days');
  const [filterProvider, setFilterProvider] = useState('all');
  
  // Activity stats
  const [stats, setStats] = useState<ActivityStats>({
    uploads: 0,
    downloads: 0,
    shares: 0,
    deletes: 0,
    restores: 0,
    logins: 0
  });

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    loadActivities();
  }, [filterType, filterProvider, currentPage]);

  async function loadData() {
    setLoading(true);
    try {
      const [storageData, statsData] = await Promise.all([
        storageService.getStats().catch(() => ({ 
          totalQuotaBytes: 0,
          usedQuotaBytes: 0, 
          availableQuotaBytes: 0,
          accounts: [] as AccountStorageStats[] 
        })),
        activityService.getStats().catch(() => ({
          uploads: 0,
          downloads: 0,
          shares: 0,
          deletes: 0,
          restores: 0,
          logins: 0
        }))
      ]);

      setStorageAccounts(storageData.accounts || []);
      setUsedStorageBytes(storageData.usedQuotaBytes || 0);
      setTotalStorageBytes(storageData.totalQuotaBytes || 0);
      setStats(statsData);

      await loadActivities();
    } catch (error) {
      console.error('Failed to load data:', error);
      toast.error('Failed to load activity data');
    } finally {
      setLoading(false);
    }
  }

  async function loadActivities() {
    try {
      const response = await activityService.getActivities(
        filterType === 'all' ? undefined : filterType,
        filterProvider === 'all' ? undefined : filterProvider,
        currentPage,
        20
      );

      setActivities(response.content);
      setFilteredActivities(response.content);
      setTotalPages(response.totalPages);
      setTotalElements(response.totalElements);
    } catch (error) {
      console.error('Failed to load activities:', error);
      toast.error('Failed to load activities');
    }
  }

  function applyFilters() {
    // Filtering is now done on backend
    loadActivities();
  }

  function getActivityIcon(type: string) {
    const lowerType = type.toLowerCase();
    switch (lowerType) {
      case 'upload': return <Upload size={18} />;
      case 'download': return <Download size={18} />;
      case 'share': return <Share2 size={18} />;
      case 'delete': return <Trash size={18} />;
      case 'restore': return <RotateCcw size={18} />;
      case 'login': case 'logout': return <LogIn size={18} />;
      case 'provider_connect': case 'provider_disconnect': return <LinkIcon size={18} />;
      case 'folder_create': case 'folder_delete': return <FolderIcon size={18} />;
      default: return <ActivityIcon size={18} />;
    }
  }

  function getActivityColor(type: string) {
    const lowerType = type.toLowerCase();
    switch (lowerType) {
      case 'upload': return 'activity-upload';
      case 'download': return 'activity-download';
      case 'share': return 'activity-share';
      case 'delete': return 'activity-delete';
      case 'restore': return 'activity-restore';
      case 'login': case 'logout': return 'activity-login';
      case 'provider_connect': case 'provider_disconnect': return 'activity-provider';
      default: return 'activity-default';
    }
  }

  function getProviderIcon(provider: string) {
    if (provider === 'GOOGLE_DRIVE') {
      return <img src={googleDriveIcon} alt="Google Drive" style={{ width: '20px', height: '20px' }} />;
    }
    return <Cloud size={20} />;
  }

  function formatTimeAgo(dateString: string): string {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `Today, ${date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}`;
    if (hours < 24) return `Today, ${date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}`;
    if (days === 1) return `Yesterday, ${date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
  }

  function formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return (bytes / Math.pow(k, i)).toFixed(1) + ' ' + sizes[i];
  }

  const storagePercentage = totalStorageBytes > 0 ? (usedStorageBytes / totalStorageBytes) * 100 : 0;

  return (
    <div className="activity-layout">
      {/* Sidebar */}
      <aside className="activity-sidebar">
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
          <Link to="/trash" className="nav-item">
            <Trash2 size={20} />
            <span>Trash</span>
          </Link>
          <Link to="/activity" className="nav-item active">
            <ActivityIcon size={20} />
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
            Manage providers <ArrowRight size={16} />
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <main className="activity-main">
        {/* Top Bar */}
        <header className="activity-topbar">
          <div className="topbar-left">
            <h2>Activity</h2>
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
            <h1>Activity</h1>
            <p>A timeline of your recent actions across UniVault</p>
          </div>
          <div className="page-actions">
            <button className="btn-secondary">
              Export Activity
            </button>
            <button className="btn-secondary">
              Last 30 days <ChevronDown size={16} />
            </button>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="filter-tabs">
          <button 
            className={filterType === 'all' ? 'filter-tab active' : 'filter-tab'}
            onClick={() => setFilterType('all')}
          >
            All Activities
          </button>
          <button 
            className={filterType === 'upload' ? 'filter-tab active' : 'filter-tab'}
            onClick={() => setFilterType('upload')}
          >
            Uploads
          </button>
          <button 
            className={filterType === 'download' ? 'filter-tab active' : 'filter-tab'}
            onClick={() => setFilterType('download')}
          >
            Downloads
          </button>
          <button 
            className={filterType === 'share' ? 'filter-tab active' : 'filter-tab'}
            onClick={() => setFilterType('share')}
          >
            Shares
          </button>
          <button 
            className={filterType === 'delete' ? 'filter-tab active' : 'filter-tab'}
            onClick={() => setFilterType('delete')}
          >
            Deletes
          </button>
          <button 
            className={filterType === 'restore' ? 'filter-tab active' : 'filter-tab'}
            onClick={() => setFilterType('restore')}
          >
            Restores
          </button>
          <button 
            className={filterType === 'login' ? 'filter-tab active' : 'filter-tab'}
            onClick={() => setFilterType('login')}
          >
            Logins
          </button>
          <button 
            className={filterType === 'provider_connect' ? 'filter-tab active' : 'filter-tab'}
            onClick={() => setFilterType('provider_connect')}
          >
            Provider Actions
          </button>
        </div>

        <div className="activity-content">
          {/* Activity List */}
          <div className="activity-list-container">
            {loading ? (
              <p className="loading-text">Loading activities...</p>
            ) : filteredActivities.length === 0 ? (
              <div className="empty-state">
                <ActivityIcon size={64} color="#CBD5E0" />
                <p>No activities found</p>
              </div>
            ) : (
              <div className="activity-table">
                <div className="activity-table-header">
                  <span>Activity</span>
                  <span>Item</span>
                  <span>Location / Provider</span>
                  <span>Time</span>
                  <span></span>
                </div>
                {filteredActivities.map((activity) => (
                  <div key={activity.id} className="activity-table-row">
                    <div className="activity-cell">
                      <div className={`activity-icon-wrapper ${getActivityColor(activity.type)}`}>
                        {getActivityIcon(activity.type)}
                      </div>
                      <div>
                        <p className="activity-title">{activity.description}</p>
                        <p className="activity-meta">{activity.metadata}</p>
                      </div>
                    </div>
                    <div className="activity-cell">
                      <div className="activity-item">
                        {activity.itemType === 'folder' ? <FolderIcon size={16} /> : activity.itemType === 'file' ? <FileIcon size={16} /> : null}
                        <span>{activity.itemName || '-'}</span>
                      </div>
                    </div>
                    <div className="activity-cell">
                      <div className="activity-provider">
                        {activity.provider && getProviderIcon(activity.provider)}
                        <span>{activity.location || '-'}</span>
                      </div>
                    </div>
                    <div className="activity-cell">
                      <span className="activity-time">{formatTimeAgo(activity.timestamp)}</span>
                    </div>
                    <div className="activity-cell">
                      <button className="activity-menu-btn">
                        <MoreVertical size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="pagination">
              <span>Showing {currentPage * 20 + 1} to {Math.min((currentPage + 1) * 20, totalElements)} of {totalElements} activities</span>
              <div className="pagination-buttons">
                {currentPage > 0 && (
                  <button onClick={() => setCurrentPage(currentPage - 1)}>Previous</button>
                )}
                {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => (
                  <button
                    key={i}
                    className={currentPage === i ? 'active' : ''}
                    onClick={() => setCurrentPage(i)}
                  >
                    {i + 1}
                  </button>
                ))}
                {totalPages > 5 && <span>...</span>}
                {currentPage < totalPages - 1 && (
                  <button onClick={() => setCurrentPage(currentPage + 1)}>Next</button>
                )}
              </div>
            </div>
          </div>

          {/* Sidebar Widgets */}
          <div className="activity-sidebar-widgets">
            {/* Activity Summary */}
            <div className="widget">
              <h3>Activity Summary</h3>
              <p className="widget-subtitle">Overview of your activities</p>
              <div className="stats-grid">
                <div className="stat-item">
                  <div className="stat-icon activity-upload">
                    <Upload size={18} />
                  </div>
                  <div>
                    <p className="stat-label">Uploads</p>
                    <p className="stat-value">{stats.uploads}</p>
                  </div>
                </div>
                <div className="stat-item">
                  <div className="stat-icon activity-download">
                    <Download size={18} />
                  </div>
                  <div>
                    <p className="stat-label">Downloads</p>
                    <p className="stat-value">{stats.downloads}</p>
                  </div>
                </div>
                <div className="stat-item">
                  <div className="stat-icon activity-share">
                    <Share2 size={18} />
                  </div>
                  <div>
                    <p className="stat-label">Shares</p>
                    <p className="stat-value">{stats.shares}</p>
                  </div>
                </div>
                <div className="stat-item">
                  <div className="stat-icon activity-delete">
                    <Trash size={18} />
                  </div>
                  <div>
                    <p className="stat-label">Deletes</p>
                    <p className="stat-value">{stats.deletes}</p>
                  </div>
                </div>
                <div className="stat-item">
                  <div className="stat-icon activity-restore">
                    <RotateCcw size={18} />
                  </div>
                  <div>
                    <p className="stat-label">Restores</p>
                    <p className="stat-value">{stats.restores}</p>
                  </div>
                </div>
                <div className="stat-item">
                  <div className="stat-icon activity-login">
                    <LogIn size={18} />
                  </div>
                  <div>
                    <p className="stat-label">Logins</p>
                    <p className="stat-value">{stats.logins}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Filters */}
            <div className="widget">
              <h3>Filters</h3>
              <div className="filter-group">
                <label>Date Range</label>
                <select 
                  value={filterDateRange} 
                  onChange={(e) => setFilterDateRange(e.target.value)}
                  className="filter-select"
                >
                  <option value="last_30_days">Last 30 days</option>
                  <option value="last_7_days">Last 7 days</option>
                  <option value="last_24_hours">Last 24 hours</option>
                  <option value="custom">Custom range</option>
                </select>
              </div>
              <div className="filter-group">
                <label>Activity Type</label>
                <select 
                  value={filterType} 
                  onChange={(e) => setFilterType(e.target.value)}
                  className="filter-select"
                >
                  <option value="all">All Activities</option>
                  <option value="upload">Uploads</option>
                  <option value="download">Downloads</option>
                  <option value="share">Shares</option>
                  <option value="delete">Deletes</option>
                  <option value="restore">Restores</option>
                  <option value="login">Logins</option>
                </select>
              </div>
              <div className="filter-group">
                <label>Provider</label>
                <select 
                  value={filterProvider} 
                  onChange={(e) => setFilterProvider(e.target.value)}
                  className="filter-select"
                >
                  <option value="all">All Providers</option>
                  <option value="GOOGLE_DRIVE">Google Drive</option>
                  <option value="ONEDRIVE">OneDrive</option>
                  <option value="CLOUDFLARE_R2">Cloudflare R2</option>
                  <option value="BACKBLAZE_B2">Backblaze B2</option>
                </select>
              </div>
              <button className="clear-filters-btn">
                <Filter size={16} />
                Clear Filters
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
