import React, { useState, useEffect } from 'react';
import { ArrowLeft, CreditCard, Smartphone, DollarSign } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ordersAPI, configAPI } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useCurrency } from '../../contexts/CurrencyContext';
import LoadingSpinner from '../../components/UI/LoadingSpinner';

const Checkout = () => {
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [notes, setNotes] = useState('');
  const [guestName, setGuestName] = useState('');
  const [taxRate, setTaxRate] = useState(parseFloat(localStorage.getItem('tax_rate') || '0.08'));
  const navigate = useNavigate();
  const { user } = useAuth();
  const { formatPrice } = useCurrency();

  useEffect(() => {
    loadCartFromStorage();
    configAPI.getSettings()
      .then(res => {
        const data = res.data?.data || {};
        const rate = data.tax_rate?.value;
        if (rate !== undefined && !isNaN(rate)) {
          setTaxRate(parseFloat(rate));
          localStorage.setItem('tax_rate', String(rate));
        }
        // Redirect non-logged-in users when guest checkout is disabled
        if (!user && data.guest_checkout_mode?.value === 'login') {
          toast.error('Please log in to place an order');
          navigate('/customer-login');
        }
      })
      .catch(() => {});
  }, [user, navigate]);

  const loadCartFromStorage = () => {
    const savedCart = localStorage.getItem('cart');
    if (savedCart) {
      setCart(JSON.parse(savedCart));
    }
  };

  const calculateItemPrice = (item) => {
    if (item.pricing_type === 'per_kg') {
      return item.weight_kg * item.price_per_kg;
    } else {
      return item.quantity * item.price_per_unit;
    }
  };

  const calculateItemCalories = (item) => {
    if (item.pricing_type === 'per_kg') {
      return (item.weight_kg * 1000) * (item.calories_per_100g / 100);
    } else {
      return item.quantity * item.calories_per_unit;
    }
  };

  const calculateSubtotal = () => {
    return cart.reduce((total, item) => total + calculateItemPrice(item), 0);
  };

  const calculateTax = () => {
    return calculateSubtotal() * taxRate;
  };

  const calculateTotal = () => {
    return calculateSubtotal() + calculateTax();
  };

  const calculateTotalCalories = () => {
    return cart.reduce((total, item) => total + calculateItemCalories(item), 0);
  };

  const placeOrder = async () => {
    if (cart.length === 0) {
      toast.error('Your cart is empty');
      return;
    }

    if (!user && !guestName.trim()) {
      toast.error('Please enter your registered name or staff ID');
      return;
    }

    setLoading(true);
    try {
      const orderData = {
        items: cart.map(item => ({
          product_id: item.product_id,
          quantity: item.quantity || 0,
          weight_kg: item.weight_kg || 0
        })),
        payment_method: paymentMethod,
        notes: notes.trim() || undefined
      };

      let response;
      if (!user) {
        response = await ordersAPI.createGuestOrder({ ...orderData, guest_name: guestName.trim() });
      } else {
        response = await ordersAPI.createOrder(orderData);
      }

      localStorage.removeItem('cart');
      setCart([]);

      toast.success('Order placed successfully!');
      const orderId = response.data.order.id;
      navigate(`/customer/confirmation/${orderId}${!user ? '?guest=true' : ''}`);
    } catch (error) {
      if (error.response?.data?.redirect_to_login) {
        toast.error(error.response.data.error);
        navigate('/customer-login');
        return;
      }
      toast.error(error.response?.data?.error || 'Failed to place order');
    } finally {
      setLoading(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-4xl mx-auto px-4 py-8">
          <button
            onClick={() => navigate('/customer')}
            className="flex items-center text-gray-600 hover:text-gray-900 mb-8"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Back to Catalog
          </button>
          
          <div className="text-center py-16">
            <p className="text-gray-600">Your cart is empty</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center mb-8">
          <button
            onClick={() => navigate('/customer/cart')}
            className="flex items-center text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Back to Cart
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Order Items */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Order Items</h2>
              <div className="divide-y">
                {cart.map((item) => (
                  <div key={item.product_id} className="py-4">
                    <div className="flex items-start gap-4">
                      {item.image_url && (
                        <img
                          src={item.image_url}
                          alt={item.name}
                          className="w-16 h-16 object-cover rounded-lg"
                        />
                      )}
                      <div className="flex-1">
                        <h3 className="font-medium text-gray-900">{item.name}</h3>
                        <p className="text-sm text-gray-600">
                          {item.pricing_type === 'per_kg'
                            ? `${parseFloat(item.weight_kg).toFixed(1)} kg @ ${formatPrice(item.price_per_kg)}/kg`
                            : `${item.quantity} units @ ${formatPrice(item.price_per_unit)}/unit`
                          }
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="font-medium text-gray-900">
                          {formatPrice(calculateItemPrice(item))}
                        </div>
                        <div className="text-sm text-gray-600">
                          {Math.round(calculateItemCalories(item))} cal
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Guest Information */}
            {!user && (
              <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-1">Guest Information</h2>
                <p className="text-sm text-gray-500 mb-4">Enter your registered name or staff ID to continue</p>
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Registered name or staff ID (e.g. John or USR123456)"
                  maxLength={50}
                  className="input w-full"
                />
              </div>
            )}

            {/* Payment Method */}
            <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Payment Method</h2>
              <div className="space-y-3">
                <label className="flex items-center p-4 border rounded-lg cursor-pointer hover:bg-gray-50">
                  <input
                    type="radio"
                    name="payment"
                    value="cash"
                    checked={paymentMethod === 'cash'}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="mr-3"
                  />
                  <DollarSign className="w-5 h-5 mr-3 text-green-600" />
                  <div>
                    <div className="font-medium">Cash</div>
                    <div className="text-sm text-gray-600">Pay with cash</div>
                  </div>
                </label>

                <label className="flex items-center p-4 border rounded-lg cursor-pointer hover:bg-gray-50">
                  <input
                    type="radio"
                    name="payment"
                    value="card"
                    checked={paymentMethod === 'card'}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="mr-3"
                  />
                  <CreditCard className="w-5 h-5 mr-3 text-blue-600" />
                  <div>
                    <div className="font-medium">Credit Card</div>
                    <div className="text-sm text-gray-600">Pay with credit/debit card</div>
                  </div>
                </label>

                <label className="flex items-center p-4 border rounded-lg cursor-pointer hover:bg-gray-50">
                  <input
                    type="radio"
                    name="payment"
                    value="mobile"
                    checked={paymentMethod === 'mobile'}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="mr-3"
                  />
                  <Smartphone className="w-5 h-5 mr-3 text-purple-600" />
                  <div>
                    <div className="font-medium">Mobile Payment</div>
                    <div className="text-sm text-gray-600">Pay with mobile wallet</div>
                  </div>
                </label>
              </div>
            </div>

            {/* Order Notes */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Order Notes (Optional)</h2>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add any special instructions or notes..."
                rows={4}
                className="input w-full resize-none"
              />
            </div>
          </div>

          {/* Order Summary */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-sm p-6 sticky top-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Order Summary</h2>
              
              <div className="space-y-3 mb-6">
                <div className="flex justify-between text-gray-600">
                  <span>Subtotal</span>
                  <span>{formatPrice(calculateSubtotal())}</span>
                </div>

                <div className="flex justify-between text-gray-600">
                  <span>Tax ({(taxRate * 100).toFixed(0)}%)</span>
                  <span>{formatPrice(calculateTax())}</span>
                </div>
                
                <div className="flex justify-between text-gray-600">
                  <span>Total Calories</span>
                  <span>{Math.round(calculateTotalCalories())} cal</span>
                </div>
                
                <div className="border-t pt-3">
                  <div className="flex justify-between text-lg font-semibold text-gray-900">
                    <span>Total</span>
                    <span>{formatPrice(calculateTotal())}</span>
                  </div>
                </div>
              </div>

              <div className="mb-4 p-3 bg-blue-50 rounded-lg">
                <div className="text-sm text-blue-800">
                  <strong>Customer:</strong>{' '}
                  {user ? (user.name || 'Customer') : (guestName.trim() || 'Guest')}
                </div>
                {user?.user_id && (
                  <div className="text-sm text-blue-800">
                    <strong>ID:</strong> {user.user_id}
                  </div>
                )}
                {!user && (
                  <div className="text-sm text-blue-600 mt-1">Guest Order</div>
                )}
              </div>

              <button
                onClick={placeOrder}
                disabled={loading}
                className="btn-primary w-full touch-target py-4 text-lg"
              >
                {loading ? (
                  <div className="flex items-center justify-center">
                    <LoadingSpinner size="small" />
                    <span className="ml-2">Placing Order...</span>
                  </div>
                ) : (
                  `Place Order - ${formatPrice(calculateTotal())}`
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Checkout;
