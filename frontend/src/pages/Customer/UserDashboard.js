import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingCart,
  TrendingUp,
  Flame,
  Clock,
  Package,
  Calendar,
  User,
  DollarSign,
  Eye,
  Download
} from 'lucide-react';
import { analyticsAPI, ordersAPI, configAPI } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useCurrency } from '../../contexts/CurrencyContext';
import LoadingSpinner from '../../components/UI/LoadingSpinner';
import toast from 'react-hot-toast';

const UserDashboard = () => {
  const [analytics, setAnalytics] = useState([]);
  const [orders, setOrders] = useState([]);
  const [summary, setSummary] = useState({
    total_spent: 0,
    total_calories: 0,
    total_purchases: 0,
    unique_products: 0
  });
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState(null);
  const [taxRate, setTaxRate] = useState(parseFloat(localStorage.getItem('tax_rate') || '0.08'));
  const { user, hasPermission } = useAuth();
  const canWrite = hasPermission('orders', 'write');
  const canDelete = hasPermission('orders', 'delete');
  const navigate = useNavigate();
  const { formatPrice } = useCurrency();

  useEffect(() => {
    fetchUserData();
    configAPI.getSettings()
      .then(res => {
        const rate = res.data?.data?.tax_rate?.value;
        if (rate !== undefined && !isNaN(rate)) {
          setTaxRate(parseFloat(rate));
          localStorage.setItem('tax_rate', String(rate));
        }
      })
      .catch(() => {});
  }, []);

  const fetchUserData = async () => {
    try {
      const [analyticsResponse, ordersResponse] = await Promise.all([
        analyticsAPI.getUserPurchases(),
        ordersAPI.getUserOrders({ limit: 5 })
      ]);

      setAnalytics(analyticsResponse.data.analytics);
      setSummary(analyticsResponse.data.summary);
      setOrders(ordersResponse.data.orders);
    } catch (error) {
      toast.error('Failed to load user data');
    } finally {
      setLoading(false);
    }
  };

  const handleOrderStatusUpdate = async (orderId, newStatus) => {
    try {
      await ordersAPI.updateOrderStatus(orderId, newStatus);
      toast.success('Order status updated');
      fetchUserData();
    } catch {
      toast.error('Failed to update order status');
    }
  };

  const handleDeleteOrder = async (orderId) => {
    if (!window.confirm('Permanently delete this order? This cannot be undone.')) return;
    try {
      await ordersAPI.deleteOrder(orderId);
      toast.success('Order deleted');
      fetchUserData();
    } catch {
      toast.error('Failed to delete order');
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString();
  };

  const downloadOrderReceipt = async (orderId, orderNumber) => {
    setDownloadingId(orderId);
    try {
      const response = await ordersAPI.getOrder(orderId);
      const order = response.data.order;
      const storeName = localStorage.getItem('store_name') || 'RETAIL ERP SYSTEM';
      const n = (val) => Number(val);
      let text = `${storeName}\n`;
      text += `===================\n\n`;
      text += `Order Number: ${order.order_number}\n`;
      text += `Date: ${new Date(order.created_at).toLocaleString()}\n`;
      text += `Customer: ${order.User.name}\n`;
      text += `Status: ${order.status.toUpperCase()}\n\n`;
      text += `Items:\n`;
      text += `----------------------------------------\n`;

      order.OrderItems.forEach((item) => {
        text += `${item.Product.name}\n`;
        if (n(item.weight_kg) > 0) {
          text += `  ${n(item.weight_kg).toFixed(2)} kg @ ${formatPrice(item.unit_price)}/kg\n`;
        } else {
          text += `  ${item.quantity} units @ ${formatPrice(item.unit_price)}/unit\n`;
        }
        text += `  Subtotal: ${formatPrice(n(item.total_price))}\n`;
        text += `  Calories: ${Math.round(n(item.calories))} cal\n\n`;
      });

      text += `----------------------------------------\n`;
      text += `Subtotal: ${formatPrice(n(order.total_amount))}\n`;
      text += `Tax (${(taxRate * 100).toFixed(0)}%): ${formatPrice(n(order.total_amount) * taxRate)}\n`;
      text += `Total: ${formatPrice(n(order.total_amount) * (1 + taxRate))}\n`;
      text += `Total Calories: ${Math.round(order.total_calories)} cal\n\n`;
      text += `Payment Method: ${order.payment_method || 'Cash'}\n`;
      text += `===================\n`;
      text += `Thank you for shopping!\n`;

      const blob = new Blob([text], { type: 'text/plain' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `receipt-${orderNumber}.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      toast.error('Failed to download receipt');
    } finally {
      setDownloadingId(null);
    }
  };

  const StatCard = ({ title, value, icon: Icon, color = 'blue', subtitle }) => (
    <div className="bg-white rounded-lg shadow-sm p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="text-2xl font-semibold text-gray-900">{value}</p>
          {subtitle && (
            <p className="text-sm text-gray-500 mt-1">{subtitle}</p>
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
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Welcome back, {user?.name}!
          </h1>
          <p className="text-gray-600">
            Here's your shopping summary and recent activity
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatCard
            title="Total Spent"
            value={formatPrice(summary.total_spent)}
            icon={DollarSign}
            color="green"
          />
          <StatCard
            title="Total Purchases"
            value={summary.total_purchases}
            icon={ShoppingCart}
            color="blue"
            subtitle={`${summary.unique_products} different products`}
          />
          <StatCard
            title="Total Calories"
            value={`${Math.round(summary.total_calories).toLocaleString()} cal`}
            icon={Flame}
            color="orange"
          />
          <StatCard
            title="Member Since"
            value={formatDate(user?.created_at)}
            icon={Calendar}
            color="purple"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Recent Orders */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow-sm p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-semibold text-gray-900">Recent Orders</h2>
                <Link
                  to="/customer/dashboard/orders"
                  className="text-blue-600 hover:text-blue-700 text-sm font-medium"
                >
                  View All
                </Link>
              </div>
              
              {orders.length > 0 ? (
                <div className="space-y-4">
                  {orders.map((order) => (
                    <div key={order.id} className="border rounded-lg p-4 hover:bg-gray-50">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-3">
                            <h3 className="font-medium text-gray-900">
                              {order.order_number}
                            </h3>
                            <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                              order.status === 'completed'
                                ? 'bg-green-100 text-green-800'
                                : 'bg-yellow-100 text-yellow-800'
                            }`}>
                              {order.status}
                            </span>
                          </div>
                          <p className="text-sm text-gray-600 mt-1">
                            {formatDate(order.created_at)} • {order.OrderItems?.length || 0} items
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right mr-2">
                            <div className="font-semibold text-gray-900">
                              {formatPrice(order.total_amount)}
                            </div>
                            <div className="text-sm text-gray-600">
                              {Math.round(order.total_calories)} cal
                            </div>
                          </div>
                          <button
                            onClick={() => navigate(`/customer/confirmation/${order.id}`)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50 transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View
                          </button>
                          <button
                            onClick={() => downloadOrderReceipt(order.id, order.order_number)}
                            disabled={downloadingId === order.id}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-50"
                          >
                            <Download className="w-3.5 h-3.5" />
                            {downloadingId === order.id ? '...' : 'Download'}
                          </button>
                          {canWrite && order.status === 'pending' && (
                            <>
                              <button
                                onClick={() => handleOrderStatusUpdate(order.id, 'completed')}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-green-700 border border-green-200 rounded-lg hover:bg-green-50 transition-colors"
                              >
                                Complete
                              </button>
                              <button
                                onClick={() => handleOrderStatusUpdate(order.id, 'cancelled')}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-orange-700 border border-orange-200 rounded-lg hover:bg-orange-50 transition-colors"
                              >
                                Cancel
                              </button>
                            </>
                          )}
                          {canDelete && (
                            <button
                              onClick={() => handleDeleteOrder(order.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition-colors"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <ShoppingCart className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500 mb-4">No orders yet</p>
                  <Link
                    to="/customer"
                    className="btn-primary"
                  >
                    Start Shopping
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Top Products */}
          <div>
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-6">Your Favorites</h2>
              
              {analytics.length > 0 ? (
                <div className="space-y-4">
                  {analytics.slice(0, 5).map((item) => (
                    <div key={item.id} className="flex items-center gap-3">
                      {item.Product?.image_url && (
                        <img
                          src={item.Product.image_url}
                          alt={item.Product.name}
                          className="w-12 h-12 object-cover rounded-lg"
                        />
                      )}
                      <div className="flex-1">
                        <h4 className="font-medium text-gray-900 text-sm">
                          {item.Product?.name}
                        </h4>
                        <p className="text-xs text-gray-600">
                          {item.purchase_count} purchases • {formatPrice(item.total_spent)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <Package className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500 text-sm">No purchase history</p>
                </div>
              )}
            </div>

            {/* Quick Actions */}
            <div className="bg-white rounded-lg shadow-sm p-6 mt-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h2>
              <div className="space-y-3">
                <Link
                  to="/customer"
                  className="btn-outline w-full text-center"
                >
                  <Package className="w-4 h-4 mr-2 inline" />
                  Browse Products
                </Link>
                <Link
                  to="/customer/cart"
                  className="btn-outline w-full text-center"
                >
                  <ShoppingCart className="w-4 h-4 mr-2 inline" />
                  View Cart
                </Link>
                <Link
                  to="/customer/profile"
                  className="btn-outline w-full text-center"
                >
                  <User className="w-4 h-4 mr-2 inline" />
                  Edit Profile
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserDashboard;
