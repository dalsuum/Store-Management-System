import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShoppingCart,
  Users,
  TrendingUp,
  DollarSign,
  Package,
  Calendar,
  BarChart3
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import { analyticsAPI, usersAPI, ordersAPI, productsAPI } from '../../services/api';
import { useCurrency } from '../../contexts/CurrencyContext';
import LoadingSpinner from '../../components/UI/LoadingSpinner';

const Dashboard = () => {
  const navigate = useNavigate();
  const { formatPrice } = useCurrency();
  const [stats, setStats] = useState({
    totalOrders: 0,
    totalRevenue: 0,
    totalUsers: 0,
    totalProducts: 0,
    todayOrders: 0,
    todayRevenue: 0,
    activeUsers: 0,
    lowStockProducts: 0
  });
  const [salesData, setSalesData] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState('weekly');

  useEffect(() => {
    fetchDashboardData();
  }, [period]);

  const fetchDashboardData = async () => {
    try {
      const [salesAnalytics, topProductsData, userStats] = await Promise.all([
        analyticsAPI.getSalesAnalytics({ period }),
        analyticsAPI.getTopProducts({ period, limit: 5 }),
        usersAPI.getUserStats()
      ]);

      // Process sales data
      const sales = salesAnalytics.data.daily_sales || [];
      setSalesData(sales);

      // Process top products
      setTopProducts(topProductsData.data.top_products || []);

      // Calculate stats
      const summary = salesAnalytics.data.summary;
      setStats({
        totalOrders: summary.total_orders || 0,
        totalRevenue: summary.total_revenue || 0,
        totalUsers: userStats.data.total_users || 0,
        totalProducts: 0, // Will be fetched separately
        todayOrders: 0, // Will be calculated
        todayRevenue: 0, // Will be calculated
        activeUsers: userStats.data.active_users_last_30_days || 0,
        lowStockProducts: 0 // Will be calculated
      });

      // Fetch additional data
      fetchAdditionalStats();
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchAdditionalStats = async () => {
    try {
      const [productsResponse, ordersResponse] = await Promise.all([
        productsAPI.getProducts({ limit: 1000 }),
        ordersAPI.getOrders({ period: 'daily', limit: 100 })
      ]);

      const products = productsResponse.data.products || [];
      const orders = ordersResponse.data.orders || [];

      const today = new Date().toDateString();
      const todayOrders = orders.filter(order => 
        new Date(order.created_at).toDateString() === today
      );

      const lowStock = products.filter(product => {
        if (product.pricing_type === 'per_kg') {
          return product.stock_weight < 1;
        } else {
          return product.stock_quantity < 5;
        }
      });

      setStats(prev => ({
        ...prev,
        totalProducts: products.length,
        todayOrders: todayOrders.length,
        todayRevenue: todayOrders.reduce((sum, order) => sum + parseFloat(order.total_amount), 0),
        lowStockProducts: lowStock.length
      }));
    } catch (error) {
      console.error('Failed to fetch additional stats:', error);
    }
  };

  const StatCard = ({ title, value, icon: Icon, color = 'blue', change, onClick }) => (
    <div
      className={`bg-white rounded-lg shadow-sm p-6 ${onClick ? 'cursor-pointer hover:shadow-md hover:ring-2 hover:ring-blue-200 transition-all' : ''}`}
      onClick={onClick}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="text-2xl font-semibold text-gray-900">{value}</p>
          {change && (
            <p className={`text-sm mt-1 ${change >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {change >= 0 ? '+' : ''}{change}%
            </p>
          )}
          {onClick && (
            <p className="text-xs text-blue-500 mt-1">Click to view</p>
          )}
        </div>
        <div className={`p-3 rounded-full bg-${color}-100`}>
          <Icon className={`w-6 h-6 text-${color}-600`} />
        </div>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="large" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600">Welcome to your Retail ERP System</p>
        </div>
        <select
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          className="input w-40"
        >
          <option value="daily">Today</option>
          <option value="weekly">This Week</option>
          <option value="monthly">This Month</option>
        </select>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Orders"
          value={stats.totalOrders.toLocaleString()}
          icon={ShoppingCart}
          color="blue"
        />
        <StatCard
          title="Total Revenue"
          value={formatPrice(stats.totalRevenue)}
          icon={DollarSign}
          color="green"
        />
        <StatCard
          title="Total Users"
          value={stats.totalUsers.toLocaleString()}
          icon={Users}
          color="purple"
        />
        <StatCard
          title="Products"
          value={stats.totalProducts.toLocaleString()}
          icon={Package}
          color="orange"
          onClick={() => navigate('/admin/products')}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Today's Orders"
          value={stats.todayOrders.toLocaleString()}
          icon={Calendar}
          color="indigo"
        />
        <StatCard
          title="Today's Revenue"
          value={formatPrice(stats.todayRevenue)}
          icon={TrendingUp}
          color="green"
        />
        <StatCard
          title="Active Users"
          value={stats.activeUsers.toLocaleString()}
          icon={Users}
          color="blue"
        />
        <StatCard
          title="Low Stock Items"
          value={stats.lowStockProducts.toLocaleString()}
          icon={Package}
          color="red"
          onClick={() => navigate('/admin/products?filter=low_stock')}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Sales Chart */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Sales Trend</h2>
          {salesData.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={salesData.map(d => ({
                  ...d,
                  label: new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
                  revenue: parseFloat(d.revenue) || 0,
                  orders: d.orders || 0
                }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(value, name) =>
                      name === 'Revenue' ? formatPrice(value) : value
                    }
                  />
                  <Legend />
                  <Bar yAxisId="left" dataKey="orders" name="Orders" fill="#93c5fd" radius={[3, 3, 0, 0]} />
                  <Line yAxisId="right" type="monotone" dataKey="revenue" name="Revenue" stroke="#22c55e" strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-gray-500">
              <div className="text-center">
                <BarChart3 className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                <p>No sales data for this period</p>
              </div>
            </div>
          )}
        </div>

        {/* Top Products */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Top Products</h2>
          <div className="space-y-3">
            {topProducts.length > 0 ? (
              topProducts.map((product, index) => (
                <div key={product.product_id} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center text-sm font-medium">
                      {index + 1}
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">{product.Product?.name ?? 'Unknown product'}</p>
                      <p className="text-sm text-gray-600">
                        {product.order_count} orders
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-medium text-gray-900">
                      {formatPrice(product.total_revenue)}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-gray-500">
                <p>No sales data available</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-lg shadow-sm p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <button className="btn-outline p-4 text-center" onClick={() => navigate('/admin/products')}>
            <Package className="w-6 h-6 mx-auto mb-2" />
            <span>Add Product</span>
          </button>
          <button className="btn-outline p-4 text-center" onClick={() => navigate('/admin/users')}>
            <Users className="w-6 h-6 mx-auto mb-2" />
            <span>Manage Users</span>
          </button>
          <button className="btn-outline p-4 text-center" onClick={() => navigate('/admin/analytics')}>
            <BarChart3 className="w-6 h-6 mx-auto mb-2" />
            <span>View Reports</span>
          </button>
          <button className="btn-outline p-4 text-center" onClick={() => navigate('/admin/orders')}>
            <ShoppingCart className="w-6 h-6 mx-auto mb-2" />
            <span>View Orders</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
