import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Home, FileText, Cloud, Database, Trash2,
  Activity, Settings, Shield, ChevronDown, HelpCircle, Bell,
  Plus, CheckCircle, AlertCircle, Trash
} from 'lucide-react';
import { storageService, type AccountStorageStats } from '../services/storage.service';
import { UserMenu } from '../components/UserMenu';
import toast from 'react-hot-toast';
import googleDriveIcon from '../assets/google-drive-icon.png';
import './Providers.css';

export function Providers() {
  const [accounts, setAccounts] = useState<AccountStorageStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalStorage, setTotalStorage] = useState(0);
  const [usedStorage, setUsedStorage] = useState(0);

  useEffect(() => {
    loadProviders();
    
    // Check if we just returned from OAuth
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('success') === 'true') {
      console.log('[Providers] Returned from successful OAuth connection');
      toast.success('Google Drive connected successfully!');
      
      // Clean up URL
      window.history.replaceState({}, '', '/providers');
    }
  }, []);

  async function loadProviders() {
    console.log('[Providers] Loading providers...');
    setLoading(true);
    
    try {
      const stats = await storageService.getStats();
      console.log('[Providers] Providers loaded:', {
        accounts: stats.accounts.length,
        totalStorageGB: (stats.totalQuotaBytes / 1024 / 1024 / 1024).toFixed(2) + ' GB',
        usedStorageGB: (stats.usedQuotaBytes / 1024 / 1024 / 1024).toFixed(2) + ' GB'
      });
      
      setAccounts(stats.accounts);
      setTotalStorage(stats.totalQuotaBytes);
      setUsedStorage(stats.usedQuotaBytes);
    } catch (error) {
      console.error('[Providers] Failed to load providers:', error);
      toast.error('Failed to load providers');
    } finally {
      setLoading(false);
    }
  }

  async function handleConnectGoogleDrive() {
    console.log('[Providers] Connecting Google Drive...');
    
    try {
      const token = localStorage.getItem('jwt_token');
      console.log('[Providers] Token found:', !!token);
      
      if (!token) {
        console.error('[Providers] No JWT token found in localStorage');
        toast.error('Please login first');
        return;
      }

      // Open OAuth flow in current window
      const backendUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';
      const authUrl = `${backendUrl}/providers/google/authorize?token=${token}`;
      
      console.log('[Providers] Redirecting to OAuth URL:', authUrl);
      window.location.href = authUrl;
    } catch (error) {
      console.error('[Providers] Failed to connect Google Drive:', error);
      toast.error('Failed to connect Google Drive');
    }
  }

  async function handleDisconnect(accountId: string, accountLabel: string) {
    console.log('[Providers] Disconnecting account:', { accountId, accountLabel });
    
    if (!confirm(
      `⚠️ Disconnect ${accountLabel}?\n\n` +
      `Warning: Some files stored on this provider may become inaccessible until you reconnect. ` +
      `Files stored across multiple providers will remain accessible.\n\n` +
      `Do you want to continue?`
    )) {
      console.log('[Providers] Disconnect cancelled by user');
      return;
    }

    console.log('[Providers] User confirmed disconnect, proceeding...');

    try {
      const token = localStorage.getItem('jwt_token');
      console.log('[Providers] Token found for disconnect:', !!token);
      
      if (!token) {
        toast.error('Please login first');
        return;
      }
      
      const backendUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';
      
      console.log('[Providers] Sending DELETE request:', `${backendUrl}/providers/google/${accountId}`);
      
      const response = await fetch(`${backendUrl}/providers/google/${accountId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      console.log('[Providers] DELETE response status:', response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('[Providers] Disconnect failed:', errorText);
        throw new Error(`Failed to disconnect: ${response.status}`);
      }

      console.log('[Providers] Account disconnected successfully');
      toast.success('Provider disconnected successfully');
      
      // Reload providers to reflect changes
      await loadProviders();
    } catch (error) {
      console.error('[Providers] Failed to disconnect account:', error);
      toast.error('Failed to disconnect provider');
    }
  }

  function formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return (bytes / Math.pow(k, i)).toFixed(1) + ' ' + sizes[i];
  }

  function getProviderIcon(type: string) {
    switch (type) {
      case 'GOOGLE_DRIVE':
        return <img src={googleDriveIcon} alt="Google Drive" style={{ width: '24px', height: '24px' }} />;
      case 'ONEDRIVE':
        return '☁️';
      case 'CLOUDFLARE_R2':
        return '🔶';
      case 'BACKBLAZE_B2':
        return '🔥';
      default:
        return '☁️';
    }
  }

  function getProviderName(type: string) {
    switch (type) {
      case 'GOOGLE_DRIVE':
        return 'Google Drive';
      case 'ONEDRIVE':
        return 'OneDrive';
      case 'CLOUDFLARE_R2':
        return 'Cloudflare R2';
      case 'BACKBLAZE_B2':
        return 'Backblaze B2';
      default:
        return type;
    }
  }

  function getStatusColor(status: string) {
    switch (status) {
      case 'ACTIVE':
        return '#10b981';
      case 'ERROR':
        return '#ef4444';
      case 'DISCONNECTED':
        return '#6b7280';
      default:
        return '#6b7280';
    }
  }

  const storagePercentage = totalStorage > 0 ? (usedStorage / totalStorage) * 100 : 0;

  return (
    <div className="providers-layout">
      {/* Sidebar */}
      <aside className="providers-sidebar">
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
          <Link to="/providers" className="nav-item active">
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

        {/* Total Storage */}
        <div className="sidebar-storage">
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
                <linearGradient id="gradient-providers" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#667eea" />
                  <stop offset="100%" stopColor="#764ba2" />
                </linearGradient>
              </defs>
            </svg>
            <div className="storage-text-circle">
              <strong>{Math.round(storagePercentage)}%</strong>
              <span>Used</span>
            </div>
          </div>
          <div className="storage-info-text">
            <p><strong>{formatBytes(usedStorage)}</strong> used of {formatBytes(totalStorage)}</p>
            <p className="storage-available-text">{formatBytes(totalStorage - usedStorage)} available</p>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="providers-main">
        {/* Top Bar */}
        <header className="providers-topbar">
          <div className="topbar-left">
            <h2>Providers</h2>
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

        {/* Page Content */}
        <div className="providers-content">
          <div className="page-header">
            <div>
              <h1>Storage Providers</h1>
              <p>Connect and manage your cloud storage providers</p>
            </div>
            <button className="btn-primary" onClick={handleConnectGoogleDrive}>
              <Plus size={20} />
              Connect Provider
            </button>
          </div>

          {/* Connected Providers */}
          <section className="providers-section">
            <h3>Connected Providers ({accounts.length})</h3>
            
            {loading ? (
              <p className="loading-text">Loading providers...</p>
            ) : accounts.length === 0 ? (
              <div className="empty-state">
                <Cloud size={64} color="#CBD5E0" />
                <h4>No providers connected</h4>
                <p>Connect your first cloud storage provider to get started</p>
                <button className="btn-primary" onClick={handleConnectGoogleDrive}>
                  <Plus size={20} />
                  Connect Google Drive
                </button>
              </div>
            ) : (
              <div className="providers-grid">
                {accounts.map((account) => {
                  const usagePercent = account.totalQuotaBytes > 0 
                    ? (account.usedQuotaBytes / account.totalQuotaBytes) * 100 
                    : 0;

                  return (
                    <div key={account.accountId} className="provider-card">
                      <div className="provider-header">
                        <div className="provider-info">
                          <div className="provider-icon">
                            {getProviderIcon(account.providerType)}
                          </div>
                          <div>
                            <h4>{getProviderName(account.providerType)}</h4>
                            <p className="provider-label">{account.accountLabel}</p>
                          </div>
                        </div>
                        <div className="provider-status">
                          {account.status === 'ACTIVE' ? (
                            <CheckCircle size={20} color={getStatusColor(account.status)} />
                          ) : (
                            <AlertCircle size={20} color={getStatusColor(account.status)} />
                          )}
                          <span style={{ color: getStatusColor(account.status) }}>
                            {account.status}
                          </span>
                        </div>
                      </div>

                      <div className="provider-storage">
                        <div className="storage-info">
                          <span className="storage-used">{formatBytes(account.usedQuotaBytes)}</span>
                          <span className="storage-total">of {formatBytes(account.totalQuotaBytes)}</span>
                        </div>
                        <div className="storage-bar">
                          <div 
                            className="storage-fill" 
                            style={{ 
                              width: `${Math.min(usagePercent, 100)}%`,
                              backgroundColor: usagePercent > 90 ? '#ef4444' : '#667eea'
                            }}
                          />
                        </div>
                        <span className="storage-percentage">{usagePercent.toFixed(1)}% used</span>
                      </div>

                      <div className="provider-actions">
                        <button 
                          className="btn-danger-outline"
                          onClick={() => handleDisconnect(account.accountId, account.accountLabel)}
                        >
                          <Trash size={16} />
                          Disconnect
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Available Providers */}
          <section className="providers-section">
            <h3>Available Providers</h3>
            <div className="available-providers">
              <div className="available-provider-card">
                <div className="available-provider-icon">
                  <img src={googleDriveIcon} alt="Google Drive" style={{ width: '32px', height: '32px' }} />
                </div>
                <h4>Google Drive</h4>
                <p>Secure file storage and sharing with Google</p>
                <ul className="provider-features">
                  <li>15 GB free storage</li>
                  <li>Easy file sharing</li>
                  <li>Automatic sync</li>
                </ul>
                <button className="btn-primary-outline" onClick={handleConnectGoogleDrive}>
                  Connect
                </button>
              </div>

              <div className="available-provider-card disabled">
                <div className="available-provider-icon">☁️</div>
                <h4>OneDrive</h4>
                <p>Microsoft cloud storage solution</p>
                <ul className="provider-features">
                  <li>5 GB free storage</li>
                  <li>Office integration</li>
                  <li>File versioning</li>
                </ul>
                <button className="btn-disabled" disabled>
                  Coming Soon
                </button>
              </div>

              <div className="available-provider-card disabled">
                <div className="available-provider-icon">🔶</div>
                <h4>Cloudflare R2</h4>
                <p>Zero egress fees cloud storage</p>
                <ul className="provider-features">
                  <li>10 GB free storage</li>
                  <li>No egress fees</li>
                  <li>S3 compatible</li>
                </ul>
                <button className="btn-disabled" disabled>
                  Coming Soon
                </button>
              </div>

              <div className="available-provider-card disabled">
                <div className="available-provider-icon">🔥</div>
                <h4>Backblaze B2</h4>
                <p>Affordable cloud storage</p>
                <ul className="provider-features">
                  <li>10 GB free storage</li>
                  <li>Low cost</li>
                  <li>S3 compatible</li>
                </ul>
                <button className="btn-disabled" disabled>
                  Coming Soon
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
