import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Home, Download, Printer } from 'lucide-react';
import toast from 'react-hot-toast';
import { ordersAPI, configAPI } from '../../services/api';
import { useCurrency } from '../../contexts/CurrencyContext';
import LoadingSpinner from '../../components/UI/LoadingSpinner';

const n = (val) => Number(val);

const OrderConfirmation = () => {
  const { orderId } = useParams();
  const [searchParams] = useSearchParams();
  const isGuest = searchParams.get('guest') === 'true';
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [taxRate, setTaxRate] = useState(parseFloat(localStorage.getItem('tax_rate') || '0.08'));
  const navigate = useNavigate();
  const { formatPrice } = useCurrency();

  useEffect(() => {
    fetchOrder();
    configAPI.getSettings()
      .then(res => {
        const rate = res.data?.data?.tax_rate?.value;
        if (rate !== undefined && !isNaN(rate)) {
          setTaxRate(parseFloat(rate));
          localStorage.setItem('tax_rate', String(rate));
        }
      })
      .catch(() => {});
  }, [orderId]);

  const fetchOrder = async () => {
    try {
      const response = isGuest
        ? await ordersAPI.getGuestOrder(orderId)
        : await ordersAPI.getOrder(orderId);
      setOrder(response.data.order);
    } catch (error) {
      toast.error('Failed to load order details');
      navigate('/customer');
    } finally {
      setLoading(false);
    }
  };

  const printReceipt = () => {
    window.print();
  };

  const downloadReceipt = () => {
    // Create a simple text receipt
    const receiptText = generateReceiptText();
    const blob = new Blob([receiptText], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `receipt-${order.order_number}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  const generateReceiptText = () => {
    if (!order) return '';
    
    let text = `${localStorage.getItem('store_name') || 'RETAIL ERP SYSTEM'}\n`;
    text += `===================\n\n`;
    text += `Order Number: ${order.order_number}\n`;
    text += `Date: ${new Date(order.created_at).toLocaleString()}\n`;
    text += `Customer: ${order.guest_name || order.User?.name || 'Guest'}\n`;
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
    
    return text;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="large" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-semibold text-gray-900 mb-4">Order Not Found</h2>
          <button
            onClick={() => navigate('/customer')}
            className="btn-primary"
          >
            Return to Store
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <button
            onClick={() => navigate('/customer')}
            className="flex items-center text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Back to Store
          </button>
          
          <div className="flex gap-2 no-print">
            <button
              onClick={printReceipt}
              className="btn-outline touch-target"
            >
              <Printer className="w-4 h-4 mr-2" />
              Print
            </button>
            <button
              onClick={downloadReceipt}
              className="btn-outline touch-target"
            >
              <Download className="w-4 h-4 mr-2" />
              Download
            </button>
          </div>
        </div>

        {/* Success Message */}
        <div className="bg-green-50 border border-green-200 rounded-lg p-6 mb-8">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <svg className="w-8 h-8 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <h2 className="text-lg font-medium text-green-900">Order Confirmed!</h2>
              <p className="text-green-700">Your order has been successfully placed.</p>
            </div>
          </div>
        </div>

        {/* Order Details */}
        <div className="bg-white rounded-lg shadow-sm p-6 receipt">
          <div className="text-center mb-6">
            {localStorage.getItem('store_logo') && (
              <img
                src={localStorage.getItem('store_logo')}
                alt="Store Logo"
                className="w-16 h-16 object-contain mx-auto mb-2"
              />
            )}
            <h1 className="text-2xl font-bold text-gray-900">
              {localStorage.getItem('store_name') || 'RETAIL ERP SYSTEM'}
            </h1>
            <p className="text-gray-600">Order Receipt</p>
          </div>

          <div className="border-t border-b py-4 mb-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-600">Order Number:</span>
                <span className="ml-2 font-medium">{order.order_number}</span>
              </div>
              <div>
                <span className="text-gray-600">Date:</span>
                <span className="ml-2 font-medium">
                  {new Date(order.created_at).toLocaleDateString()}
                </span>
              </div>
              <div>
                <span className="text-gray-600">Customer:</span>
                <span className="ml-2 font-medium">
                  {order.guest_name || order.User?.name || 'Guest'}
                  {isGuest && <span className="ml-1 text-xs text-gray-500">(Guest)</span>}
                </span>
              </div>
              <div>
                <span className="text-gray-600">Status:</span>
                <span className="ml-2 font-medium capitalize">{order.status}</span>
              </div>
            </div>
          </div>

          <div className="mb-6">
            <h3 className="font-semibold text-gray-900 mb-3">Order Items</h3>
            <div className="space-y-3">
              {order.OrderItems.map((item) => (
                <div key={item.id} className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="font-medium text-gray-900">{item.Product.name}</div>
                    <div className="text-sm text-gray-600">
                      {n(item.weight_kg) > 0
                        ? `${n(item.weight_kg).toFixed(2)} kg @ ${formatPrice(item.unit_price)}/kg`
                        : `${item.quantity} units @ ${formatPrice(item.unit_price)}/unit`
                      }
                    </div>
                    <div className="text-sm text-gray-600">
                      {Math.round(n(item.calories))} calories
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-medium text-gray-900">
                      {formatPrice(n(item.total_price))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t pt-4">
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-gray-600">Subtotal:</span>
                <span className="font-medium">{formatPrice(n(order.total_amount))}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Tax ({(taxRate * 100).toFixed(0)}%):</span>
                <span className="font-medium">{formatPrice(n(order.total_amount) * taxRate)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Total Calories:</span>
                <span className="font-medium">{Math.round(n(order.total_calories))} cal</span>
              </div>
              <div className="border-t pt-2">
                <div className="flex justify-between text-lg font-bold text-gray-900">
                  <span>Total:</span>
                  <span>{formatPrice(n(order.total_amount) * (1 + taxRate))}</span>
                </div>
              </div>
            </div>
          </div>

          {order.payment_method && (
            <div className="mt-4 pt-4 border-t">
              <div className="flex justify-between">
                <span className="text-gray-600">Payment Method:</span>
                <span className="font-medium capitalize">{order.payment_method}</span>
              </div>
            </div>
          )}

          <div className="text-center mt-6 pt-4 border-t">
            <p className="text-gray-600">Thank you for shopping with us!</p>
            <p className="text-sm text-gray-500">Please come again</p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-4 mt-8 no-print">
          <button
            onClick={() => navigate('/customer')}
            className="btn-primary flex-1 touch-target"
          >
            <Home className="w-5 h-5 mr-2" />
            Continue Shopping
          </button>
          
          {!isGuest && order.User?.user_id && (
            <button
              onClick={() => navigate('/customer/dashboard')}
              className="btn-secondary flex-1 touch-target"
            >
              View My Orders
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default OrderConfirmation;
