import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { CurrencyProvider } from './contexts/CurrencyContext';

// Layout Components
import Layout from './components/Layout/Layout';
import CustomerLayout from './components/Layout/CustomerLayout';

// Auth Components
import Login from './pages/Auth/Login';
import CustomerLogin from './pages/Auth/CustomerLogin';

// Customer Display Pages
import ProductCatalog from './pages/Customer/ProductCatalog';
import ShoppingCart from './pages/Customer/ShoppingCart';
import Checkout from './pages/Customer/Checkout';
import OrderConfirmation from './pages/Customer/OrderConfirmation';
import UserDashboard from './pages/Customer/UserDashboard';
import CustomerProfile from './pages/Customer/CustomerProfile';

// Admin Dashboard Pages
import Dashboard from './pages/Admin/Dashboard';
import Products from './pages/Admin/Products';
import Orders from './pages/Admin/Orders';
import UsersPage from './pages/Admin/Users';
import Analytics from './pages/Admin/Analytics';
import CurrencySettings from './pages/Admin/CurrencySettings';
import SettingsPage from './pages/Admin/Settings';

// Loading Component
import LoadingSpinner from './components/UI/LoadingSpinner';

function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <LoadingSpinner size="large" />
      </div>
    );
  }

  return (
    <CurrencyProvider>
      <div className="App">
        <Routes>
        {/* Public Routes */}
        <Route path="/customer-login" element={<CustomerLogin />} />
        <Route path="/login" element={<Login />} />
        
        {/* Customer Routes */}
        <Route path="/customer" element={<CustomerLayout />}>
          <Route index element={<ProductCatalog />} />
          <Route path="catalog" element={<ProductCatalog />} />
          <Route path="cart" element={<ShoppingCart />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="confirmation/:orderId" element={<OrderConfirmation />} />
          <Route path="dashboard" element={
            <ProtectedRoute>
              <UserDashboard />
            </ProtectedRoute>
          } />
          <Route path="profile" element={
            <ProtectedRoute>
              <CustomerProfile />
            </ProtectedRoute>
          } />
        </Route>
        
        {/* Admin Routes */}
        <Route path="/admin" element={
          <ProtectedRoute requiredRole="admin">
            <Layout />
          </ProtectedRoute>
        }>
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="products" element={<Products />} />
          <Route path="orders" element={<Orders />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="currency" element={<CurrencySettings />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        
        {/* Default redirect */}
        <Route path="/" element={<Navigate to="/customer" replace />} />
        
        {/* Catch all */}
        <Route path="*" element={<Navigate to="/customer" replace />} />
      </Routes>
      </div>
    </CurrencyProvider>
  );
}

// Protected Route Component
function ProtectedRoute({ children, requiredRole = null }) {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to={requiredRole === 'admin' ? '/login' : '/customer-login'} replace />;
  }

  if (requiredRole && user.role !== requiredRole && user.role !== 'admin') {
    return <Navigate to="/customer" replace />;
  }

  return children;
}

export default App;
