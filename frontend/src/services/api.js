import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      const isAdminPath = window.location.pathname.startsWith('/admin');
      window.location.href = isAdminPath ? '/login' : '/customer-login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (userData) => api.post('/auth/register', userData),
  getProfile: () => api.get('/auth/profile'),
  updateProfile: (formData) => api.put('/auth/profile', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  changePassword: (passwordData) => api.post('/users/change-password', passwordData),
};

// Products API
export const productsAPI = {
  getProducts: (params) => api.get('/products', { params }),
  getProduct: (id) => api.get(`/products/${id}`),
  createProduct: (formData) => api.post('/products', formData),
  updateProduct: (id, formData) => api.put(`/products/${id}`, formData),
  deleteProduct: (id) => api.delete(`/products/${id}`),
  getCategories: () => api.get('/products/categories/all'),
  createCategory: (formData) => api.post('/products/categories', formData),
};

// Orders API
export const ordersAPI = {
  createOrder: (orderData) => api.post('/orders', orderData),
  createGuestOrder: (orderData) => api.post('/orders/guest', orderData),
  getOrders: (params) => api.get('/orders', { params }),
  getOrder: (id) => api.get(`/orders/${id}`),
  getGuestOrder: (id) => api.get(`/orders/guest/${id}`),
  getUserOrders: (params) => api.get('/orders/my-orders', { params }),
  updateOrderStatus: (id, status) => api.patch(`/orders/${id}/status`, { status }),
  deleteOrder: (id) => api.delete(`/orders/${id}`),
};

// Analytics API
export const analyticsAPI = {
  getUserPurchases: () => api.get('/analytics/user-purchases'),
  getTopProducts: (params) => api.get('/analytics/top-products', { params }),
  getSalesAnalytics: (params) => api.get('/analytics/sales', { params }),
  generateReport: (reportData) => api.post('/analytics/generate-report', reportData),
  getReports: (params) => api.get('/analytics/reports', { params }),
  deleteReport: (id) => api.delete(`/analytics/reports/${id}`),
};

// Users API
export const usersAPI = {
  getUsers: (params) => api.get('/users', { params }),
  getUser: (id) => api.get(`/users/${id}`),
  createUser: (userData) => api.post('/users', userData),
  updateUser: (id, userData) => api.put(`/users/${id}`, userData),
  deleteUser: (id) => api.delete(`/users/${id}`),
  getUserStats: () => api.get('/users/stats/overview'),
  updateUserPermissions: (id, permissions) => api.put(`/users/${id}/permissions`, { permissions }),
  resetPassword: (id, newPassword) => api.put(`/users/${id}/reset-password`, { new_password: newPassword }),
};

// Currency API
export const currencyAPI = {
  getCurrencies: () => api.get('/currencies'),
  getDefaultCurrency: () => api.get('/currencies/default'),
  createCurrency: (currencyData) => api.post('/currencies', currencyData),
  updateCurrency: (id, currencyData) => api.put(`/currencies/${id}`, currencyData),
  setDefaultCurrency: (id) => api.put(`/currencies/${id}/set-default`),
  deleteCurrency: (id) => api.delete(`/currencies/${id}`),
  convertPrice: (data) => api.post('/currencies/convert', data),
};

// Config API
export const configAPI = {
  getSettings: () => api.get('/config'),
  updateSetting: (key, value) => api.put(`/config/${key}`, { value }),
};

// Printers API
export const printersAPI = {
  list: () => api.get('/printers'),
};

export default api;
