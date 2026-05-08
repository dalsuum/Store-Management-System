import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Search,
  Eye,
  Package,
  TrendingUp,
  Printer,
  Trash2
} from 'lucide-react';
import { ordersAPI } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useCurrency } from '../../contexts/CurrencyContext';
import LoadingSpinner from '../../components/UI/LoadingSpinner';
import toast from 'react-hot-toast';

const getLocalFormatPrice = () => {
  try {
    const saved = localStorage.getItem('selectedCurrency');
    if (saved) {
      const currency = JSON.parse(saved);
      return (n) => `${currency.symbol}${parseFloat(n).toFixed(2)}`;
    }
  } catch {}
  return (n) => `$${parseFloat(n).toFixed(2)}`;
};

const printOrderReceipt = (order) => {
  const fmt = getLocalFormatPrice();
  const fmtDate = (d) => new Date(d).toLocaleString();
  const storeName = localStorage.getItem('store_name') || 'Retail ERP';
  const storeLogo = localStorage.getItem('store_logo') || '';
  const printContent = `
    <html>
      <head>
        <title>Order ${order.order_number}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 24px; color: #111; }
          .store-header { text-align: center; margin-bottom: 20px; padding-bottom: 16px; border-bottom: 2px solid #e5e7eb; }
          .store-header img { width: 64px; height: 64px; object-fit: contain; margin-bottom: 8px; }
          .store-header h2 { font-size: 20px; margin: 0 0 4px; }
          h1 { font-size: 18px; margin-bottom: 4px; }
          .section { margin-bottom: 20px; }
          .label { font-weight: bold; }
          table { width: 100%; border-collapse: collapse; margin-top: 8px; }
          th { background: #f3f4f6; text-align: left; padding: 8px; font-size: 12px; text-transform: uppercase; }
          td { padding: 8px; border-bottom: 1px solid #e5e7eb; font-size: 14px; }
          .total { font-size: 16px; font-weight: bold; margin-top: 12px; }
        </style>
      </head>
      <body>
        <div class="store-header">
          ${storeLogo ? `<img src="${storeLogo}" alt="Logo" />` : ''}
          <h2>${storeName}</h2>
        </div>
        <h1>Order Receipt</h1>
        <p style="color:#6b7280; margin-bottom:16px;">${order.order_number}</p>
        <div class="section">
          <p><span class="label">Date:</span> ${fmtDate(order.created_at)}</p>
          <p><span class="label">Status:</span> ${order.status}</p>
          <p><span class="label">Payment:</span> ${order.payment_method || 'N/A'}</p>
          <p><span class="label">Customer:</span> ${order.guest_name ? `${order.guest_name} (Guest)` : `${order.User?.name || ''} (${order.User?.user_id || ''})`}</p>
        </div>
        <div class="section">
          <table>
            <thead><tr><th>Product</th><th>Qty / Weight</th><th>Unit Price</th><th>Total</th></tr></thead>
            <tbody>
              ${(order.OrderItems || []).map(item => `
                <tr>
                  <td>${item.Product?.name || ''}</td>
                  <td>${parseFloat(item.weight_kg) > 0 ? parseFloat(item.weight_kg).toFixed(2) + ' kg' : item.quantity + ' units'}</td>
                  <td>${fmt(item.unit_price)}</td>
                  <td>${fmt(item.total_price)}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
        <p class="total">Total: ${fmt(order.total_amount)}</p>
        <p style="font-size:13px; color:#6b7280;">Total Calories: ${Math.round(order.total_calories)} cal</p>
      </body>
    </html>`;
  const blob = new Blob([printContent], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const win = window.open(url, '_blank');
  win.onload = () => {
    win.print();
    URL.revokeObjectURL(url);
  };
};

const POLL_INTERVAL_MS = 10000;

const Orders = () => {
  const { hasPermission } = useAuth();
  const { formatPrice } = useCurrency();
  const canWrite = hasPermission('orders', 'write');
  const canDelete = hasPermission('orders', 'delete');
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    status: '',
    user_id: '',
    start_date: '',
    end_date: ''
  });
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0 });
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [autoPrintEnabled, setAutoPrintEnabled] = useState(
    () => localStorage.getItem('auto_print_orders') === 'true'
  );

  const knownOrderIds = useRef(null);

  const fetchOrders = useCallback(async (isPolling = false) => {
    try {
      const params = {
        page: pagination.page,
        limit: pagination.limit,
        ...Object.fromEntries(Object.entries(filters).filter(([_, value]) => value))
      };

      const response = await ordersAPI.getOrders(params);
      const fetched = response.data.orders;

      if (knownOrderIds.current === null) {
        knownOrderIds.current = new Set(fetched.map(o => o.id));
      } else if (isPolling) {
        const currentAutoPrint = localStorage.getItem('auto_print_orders') === 'true';
        setAutoPrintEnabled(currentAutoPrint);

        const newOrders = fetched.filter(o => !knownOrderIds.current.has(o.id));
        newOrders.forEach(o => knownOrderIds.current.add(o.id));

        if (newOrders.length > 0 && currentAutoPrint) {
          for (const order of newOrders) {
            try {
              const detail = await ordersAPI.getOrder(order.id);
              printOrderReceipt(detail.data.order);
            } catch {
              printOrderReceipt(order);
            }
            const printer = localStorage.getItem('selected_printer');
            toast.success(
              `New order ${order.order_number} received — printing${printer ? ` to "${printer}"` : ''}...`,
              { icon: '🖨️' }
            );
          }
        } else if (newOrders.length > 0) {
          newOrders.forEach(o =>
            toast(`New order ${o.order_number} received`, { icon: '📦' })
          );
        }
      }

      setOrders(fetched);
      setPagination(prev => ({ ...prev, total: response.data.pagination.total }));
    } catch (error) {
      if (!isPolling) toast.error('Failed to load orders');
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.limit, filters]);

  useEffect(() => {
    knownOrderIds.current = null;
    fetchOrders(false);
  }, [pagination.page, filters]);

  useEffect(() => {
    const id = setInterval(() => fetchOrders(true), POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [fetchOrders]);

  useEffect(() => {
    const onStorage = () => {
      setAutoPrintEnabled(localStorage.getItem('auto_print_orders') === 'true');
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const handleStatusUpdate = async (orderId, newStatus) => {
    try {
      await ordersAPI.updateOrderStatus(orderId, newStatus);
      toast.success('Order status updated successfully');
      fetchOrders();
    } catch (error) {
      toast.error('Failed to update order status');
    }
  };

  const handleDeleteOrder = async (orderId) => {
    if (!window.confirm('Permanently delete this order? This cannot be undone.')) return;
    try {
      await ordersAPI.deleteOrder(orderId);
      toast.success('Order deleted');
      fetchOrders();
    } catch (error) {
      toast.error('Failed to delete order');
    }
  };

  const openOrderDetails = async (order) => {
    try {
      const response = await ordersAPI.getOrder(order.id);
      setSelectedOrder(response.data.order);
    } catch {
      setSelectedOrder(order);
    }
    setShowDetailsModal(true);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString();
  };

  const StatusBadge = ({ status }) => {
    const colors = {
      pending: 'bg-yellow-100 text-yellow-800',
      completed: 'bg-green-100 text-green-800',
      cancelled: 'bg-red-100 text-red-800'
    };

    return (
      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${colors[status] || 'bg-gray-100 text-gray-800'}`}>
        {status}
      </span>
    );
  };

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
          <h1 className="text-2xl font-bold text-gray-900">Orders</h1>
          <p className="text-gray-600">Manage customer orders and fulfillment</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white shadow-sm border">
          <Printer className={`w-4 h-4 ${autoPrintEnabled ? 'text-blue-600' : 'text-gray-400'}`} />
          <span className="text-sm font-medium text-gray-700">Auto Print</span>
          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
            autoPrintEnabled ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
          }`}>
            {autoPrintEnabled ? 'ON' : 'OFF'}
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm p-6">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Search by user ID..."
              value={filters.user_id}
              onChange={(e) => setFilters({ ...filters, user_id: e.target.value })}
              className="input pl-10 w-full"
            />
          </div>
          
          <select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            className="input"
          >
            <option value="">All Status</option>
            <option value="pending">Pending</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <input
            type="date"
            value={filters.start_date}
            onChange={(e) => setFilters({ ...filters, start_date: e.target.value })}
            className="input"
          />

          <input
            type="date"
            value={filters.end_date}
            onChange={(e) => setFilters({ ...filters, end_date: e.target.value })}
            className="input"
          />

          <button
            onClick={() => setFilters({ status: '', user_id: '', start_date: '', end_date: '' })}
            className="btn-secondary"
          >
            Clear Filters
          </button>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Order
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Customer
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Amount
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {orders.map((order) => (
                <tr key={order.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">
                      {order.order_number}
                    </div>
                    <div className="text-sm text-gray-500">
                      ID: {order.id}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {order.User?.name || order.guest_name || 'Unknown'}
                    </div>
                    <div className="text-sm text-gray-500">
                      {order.User?.user_id || (order.guest_name ? 'Guest' : '')}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {formatDate(order.created_at)}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">
                      {formatPrice(order.total_amount)}
                    </div>
                    <div className="text-sm text-gray-500">
                      {Math.round(order.total_calories)} cal
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <StatusBadge status={order.status} />
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="inline-flex items-center gap-2">
                      <button
                        onClick={() => openOrderDetails(order)}
                        className="text-indigo-600 hover:text-indigo-900"
                        title="View details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>

                      {canWrite && order.status === 'pending' && (
                        <>
                          <button
                            onClick={() => handleStatusUpdate(order.id, 'completed')}
                            className="text-green-600 hover:text-green-900"
                            title="Mark as completed"
                          >
                            <Package className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleStatusUpdate(order.id, 'cancelled')}
                            className="text-red-600 hover:text-red-900"
                            title="Cancel order"
                          >
                            <TrendingUp className="w-4 h-4 rotate-45" />
                          </button>
                        </>
                      )}

                      {canDelete && (
                        <button
                          onClick={() => handleDeleteOrder(order.id)}
                          className="text-red-400 hover:text-red-700"
                          title="Delete order"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {orders.length === 0 && (
          <div className="text-center py-12">
            <Package className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500">No orders found</p>
          </div>
        )}
      </div>

      {/* Pagination */}
      {pagination.total > pagination.limit && (
        <div className="flex items-center justify-between">
          <div className="text-sm text-gray-700">
            Showing {((pagination.page - 1) * pagination.limit) + 1} to{' '}
            {Math.min(pagination.page * pagination.limit, pagination.total)} of{' '}
            {pagination.total} results
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
              disabled={pagination.page === 1}
              className="btn-outline disabled:opacity-50"
            >
              Previous
            </button>
            <button
              onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
              disabled={pagination.page * pagination.limit >= pagination.total}
              className="btn-outline disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Order Details Modal */}
      {showDetailsModal && selectedOrder && (
        <OrderDetailsModal
          order={selectedOrder}
          onClose={() => setShowDetailsModal(false)}
          onStatusUpdate={handleStatusUpdate}
          onDelete={handleDeleteOrder}
          canWrite={canWrite}
          canDelete={canDelete}
        />
      )}
    </div>
  );
};

const OrderDetailsModal = ({ order, onClose, onStatusUpdate, onDelete, canWrite, canDelete }) => {
  const { formatPrice } = useCurrency();

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString();
  };

  const handlePrint = () => printOrderReceipt(order);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-gray-900">Order Details</h2>
            <div className="flex items-center gap-2">
              <button
                onClick={handlePrint}
                className="flex items-center gap-1 px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md"
              >
                <Printer className="w-4 h-4" />
                Print
              </button>
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6 mb-6">
            <div>
              <h3 className="font-semibold text-gray-900 mb-2">Order Information</h3>
              <div className="space-y-2 text-sm">
                <div><strong>Order Number:</strong> {order.order_number}</div>
                <div><strong>Status:</strong> 
                  <span className={`ml-2 inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                    order.status === 'completed' ? 'bg-green-100 text-green-800' :
                    order.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                    'bg-red-100 text-red-800'
                  }`}>
                    {order.status}
                  </span>
                </div>
                <div><strong>Date:</strong> {formatDate(order.created_at)}</div>
                <div><strong>Payment:</strong> {order.payment_method || 'Not specified'}</div>
              </div>
            </div>

            <div>
              <h3 className="font-semibold text-gray-900 mb-2">Customer Information</h3>
              <div className="space-y-2 text-sm">
                <div><strong>Name:</strong> {order.User?.name || order.guest_name || 'Guest'}</div>
                {order.User ? (
                  <>
                    <div><strong>User ID:</strong> {order.User.user_id}</div>
                    <div><strong>Email:</strong> {order.User.email}</div>
                  </>
                ) : (
                  <div><strong>Type:</strong> Guest Order</div>
                )}
              </div>
            </div>
          </div>

          <div className="mb-6">
            <h3 className="font-semibold text-gray-900 mb-4">Order Items</h3>
            <div className="border rounded-lg overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Quantity</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Price</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Total</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {order.OrderItems?.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-3">
                        <div className="text-sm font-medium text-gray-900">
                          {item.Product?.name}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-sm text-gray-900">
                          {parseFloat(item.weight_kg) > 0 ? `${parseFloat(item.weight_kg).toFixed(2)} kg` : `${item.quantity} units`}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-sm text-gray-900">
                          {formatPrice(item.unit_price)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-sm font-medium text-gray-900">
                          {formatPrice(item.total_price)}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="border-t pt-4">
            <div className="flex justify-between items-center mb-4">
              <div>
                <div className="text-lg font-semibold text-gray-900">
                  Total: {formatPrice(order.total_amount)}
                </div>
                <div className="text-sm text-gray-600">
                  Total Calories: {Math.round(order.total_calories)} cal
                </div>
              </div>
              
              <div className="flex gap-2">
                {canWrite && order.status === 'pending' && (
                  <>
                    <button
                      onClick={() => onStatusUpdate(order.id, 'completed')}
                      className="btn-primary"
                    >
                      Mark Complete
                    </button>
                    <button
                      onClick={() => onStatusUpdate(order.id, 'cancelled')}
                      className="btn-danger"
                    >
                      Cancel Order
                    </button>
                  </>
                )}
                {canDelete && (
                  <button
                    onClick={() => { onDelete(order.id); onClose(); }}
                    className="btn-danger"
                  >
                    Delete Order
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Orders;
