import React, { useState, useEffect } from 'react';
import { Link, useLocation, Outlet, useNavigate } from 'react-router-dom';
import {
  Home,
  ShoppingCart,
  User,
  Menu,
  X,
  LogIn,
  LogOut
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import CurrencySelector from '../UI/CurrencySelector';

const API_BASE = process.env.REACT_APP_API_URL?.replace('/api', '') || 'http://localhost:5000';

const CustomerLayout = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [storeLogo, setStoreLogo] = useState(() => localStorage.getItem('store_logo') || '');
  const [storeName, setStoreName] = useState(() => localStorage.getItem('store_name') || 'Retail ERP');
  const location = useLocation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const userPhotoUrl = user?.photo
    ? (user.photo.startsWith('http') ? user.photo : `${API_BASE}${user.photo}`)
    : null;

  useEffect(() => {
    const sync = () => {
      setStoreLogo(localStorage.getItem('store_logo') || '');
      setStoreName(localStorage.getItem('store_name') || 'Retail ERP');
    };
    // Same-window updates (admin navigates within the same tab)
    window.addEventListener('store-settings-updated', sync);
    // Cross-tab updates (admin changes settings in a different tab)
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('store-settings-updated', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/customer-login');
  };

  const menuItems = [
    { path: '/customer', icon: Home, label: 'Catalog' },
    { path: '/customer/cart', icon: ShoppingCart, label: 'Cart' },
  ];

  if (user) {
    menuItems.push({ path: '/customer/dashboard', icon: User, label: 'My Account' });
  } else {
    menuItems.push({ path: '/customer-login', icon: LogIn, label: 'Login' });
  }

  const isActive = (path) => location.pathname === path;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <Link to="/customer" className="flex items-center gap-3">
              {storeLogo ? (
                <img src={storeLogo} alt="Logo" className="w-8 h-8 object-contain rounded-lg" />
              ) : (
                <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                  <span className="text-white font-bold text-sm">{storeName.charAt(0)}</span>
                </div>
              )}
              <span className="text-xl font-bold text-gray-900">{storeName}</span>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center space-x-8">
              {menuItems.map((item) => {
                const Icon = item.icon;
                const isMyAccount = item.path === '/customer/dashboard' && user;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`flex items-center px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                      isActive(item.path)
                        ? 'bg-blue-50 text-blue-600'
                        : 'text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    {isMyAccount && userPhotoUrl ? (
                      <img src={userPhotoUrl} alt="" className="w-5 h-5 rounded-full object-cover mr-2" />
                    ) : (
                      <Icon className="w-4 h-4 mr-2" />
                    )}
                    {item.label}
                  </Link>
                );
              })}
              <CurrencySelector />
              {user && (
                <button
                  onClick={handleLogout}
                  className="flex items-center px-3 py-2 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  <LogOut className="w-4 h-4 mr-2" />
                  Logout
                </button>
              )}
            </nav>

            {/* Mobile menu button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-md hover:bg-gray-100"
            >
              {mobileMenuOpen ? (
                <X className="w-6 h-6" />
              ) : (
                <Menu className="w-6 h-6" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t">
            <div className="px-2 pt-2 pb-3 space-y-1">
              {menuItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center px-3 py-2 rounded-md text-base font-medium transition-colors ${
                      isActive(item.path)
                        ? 'bg-blue-50 text-blue-600'
                        : 'text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <Icon className="w-5 h-5 mr-3" />
                    {item.label}
                  </Link>
                );
              })}
              {user && (
                <button
                  onClick={() => { setMobileMenuOpen(false); handleLogout(); }}
                  className="flex items-center w-full px-3 py-2 rounded-md text-base font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  <LogOut className="w-5 h-5 mr-3" />
                  Logout
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main>
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="bg-white border-t mt-12">
        <div className="max-w-7xl mx-auto px-4 py-8">
          <div className="text-center">
            <p className="text-gray-600 text-sm">
              © 2024 Retail ERP System. All rights reserved.
            </p>
            <p className="text-gray-500 text-xs mt-2">
              Interactive Digital Display & Management System
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default CustomerLayout;
