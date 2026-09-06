import { useState, useEffect, useRef } from 'react';
import { ChevronDown, LogOut, User as UserIcon, Settings } from 'lucide-react';
import { useAuthStore } from '../store/auth.store';
import './UserMenu.css';

export function UserMenu() {
  const [showUserMenu, setShowUserMenu] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const logout = useAuthStore((state) => state.logout);

  // Close user menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="user-menu-container" ref={userMenuRef}>
      <div className="user-menu" onClick={() => setShowUserMenu(!showUserMenu)}>
        <img 
          src={`https://ui-avatars.com/api/?name=${encodeURIComponent(localStorage.getItem('user_email') || 'User')}&background=667eea&color=fff`} 
          alt="User" 
        />
        <span>{localStorage.getItem('user_email') || 'User'}</span>
        <ChevronDown size={16} />
      </div>
      {showUserMenu && (
        <div className="user-menu-dropdown">
          <div className="user-menu-item">
            <UserIcon size={16} />
            <span>Profile</span>
          </div>
          <div className="user-menu-item">
            <Settings size={16} />
            <span>Settings</span>
          </div>
          <div className="user-menu-divider"></div>
          <div className="user-menu-item logout" onClick={logout}>
            <LogOut size={16} />
            <span>Logout</span>
          </div>
        </div>
      )}
    </div>
  );
}
