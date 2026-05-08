import React, { useState, useEffect } from 'react';
import { ArrowLeft, Plus, Minus, Trash2, ShoppingBag } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { configAPI } from '../../services/api';
import { useCurrency } from '../../contexts/CurrencyContext';

const ShoppingCart = () => {
  const [cart, setCart] = useState([]);
  const [loading] = useState(false);
  const [taxRate, setTaxRate] = useState(parseFloat(localStorage.getItem('tax_rate') || '0.08'));
  const navigate = useNavigate();
  const { formatPrice } = useCurrency();

  useEffect(() => {
    loadCartFromStorage();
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

  const loadCartFromStorage = () => {
    const savedCart = localStorage.getItem('cart');
    if (savedCart) {
      setCart(JSON.parse(savedCart));
    }
  };

  const saveCartToStorage = (updatedCart) => {
    localStorage.setItem('cart', JSON.stringify(updatedCart));
  };

  const updateCartItem = (productId, quantityChange, weightChange) => {
    const updatedCart = cart.map(item => {
      if (item.product_id === productId) {
        const newQuantity = Math.max(0, item.quantity + quantityChange);
        const newWeight = Math.max(0, item.weight_kg + weightChange);
        
        if (newQuantity === 0 && newWeight === 0) {
          return null;
        }
        
        return {
          ...item,
          quantity: newQuantity,
          weight_kg: newWeight
        };
      }
      return item;
    }).filter(Boolean);
    
    setCart(updatedCart);
    saveCartToStorage(updatedCart);
  };

  const removeFromCart = (productId) => {
    const updatedCart = cart.filter(item => item.product_id !== productId);
    setCart(updatedCart);
    saveCartToStorage(updatedCart);
    toast.success('Item removed from cart');
  };

  const clearCart = () => {
    setCart([]);
    localStorage.removeItem('cart');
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

  const calculateTotalPrice = () => {
    return cart.reduce((total, item) => total + calculateItemPrice(item), 0);
  };

  const calculateTotalCalories = () => {
    return cart.reduce((total, item) => total + calculateItemCalories(item), 0);
  };

  const proceedToCheckout = () => {
    navigate('/customer/checkout');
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
            <ShoppingBag className="w-24 h-24 text-gray-300 mx-auto mb-4" />
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">Your cart is empty</h2>
            <p className="text-gray-600 mb-6">Add some products to get started!</p>
            <button
              onClick={() => navigate('/customer')}
              className="btn-primary"
            >
              Continue Shopping
            </button>
          </div>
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
            Back to Catalog
          </button>
          
          <h1 className="text-2xl font-bold text-gray-900">Shopping Cart</h1>
          
          <button
            onClick={clearCart}
            className="text-red-600 hover:text-red-700 text-sm"
          >
            Clear Cart
          </button>
        </div>

        {/* Cart Items */}
        <div className="bg-white rounded-lg shadow-sm mb-6">
          <div className="divide-y">
            {cart.map((item) => (
              <CartItem
                key={item.product_id}
                item={item}
                onUpdate={(quantityChange, weightChange) => 
                  updateCartItem(item.product_id, quantityChange, weightChange)
                }
                onRemove={() => removeFromCart(item.product_id)}
              />
            ))}
          </div>
        </div>

        {/* Order Summary */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Order Summary</h2>
          
          <div className="space-y-3 mb-6">
            <div className="flex justify-between text-gray-600">
              <span>Subtotal</span>
              <span>{formatPrice(calculateTotalPrice())}</span>
            </div>

            <div className="flex justify-between text-gray-600">
              <span>Tax ({(taxRate * 100).toFixed(0)}%)</span>
              <span>{formatPrice(calculateTotalPrice() * taxRate)}</span>
            </div>
            
            <div className="flex justify-between text-gray-600">
              <span>Total Calories</span>
              <span>{Math.round(calculateTotalCalories())} cal</span>
            </div>
            
            <div className="border-t pt-3">
              <div className="flex justify-between text-lg font-semibold text-gray-900">
                <span>Total</span>
                <span>{formatPrice(calculateTotalPrice() * (1 + taxRate))}</span>
              </div>
            </div>
          </div>

          <button
            onClick={proceedToCheckout}
            disabled={loading}
            className="btn-primary w-full touch-target py-4 text-lg"
          >
            {loading ? 'Processing...' : 'Proceed to Checkout'}
          </button>
        </div>
      </div>
    </div>
  );
};

const CartItem = ({ item, onUpdate, onRemove }) => {
  const { formatPrice } = useCurrency();

  const calculatePrice = () => {
    if (item.pricing_type === 'per_kg') {
      return item.weight_kg * item.price_per_kg;
    } else {
      return item.quantity * item.price_per_unit;
    }
  };

  const calculateCalories = () => {
    if (item.pricing_type === 'per_kg') {
      return (item.weight_kg * 1000) * (item.calories_per_100g / 100);
    } else {
      return item.quantity * item.calories_per_unit;
    }
  };

  return (
    <div className="p-6">
      <div className="flex items-start gap-4">
        {item.image_url && (
          <img
            src={item.image_url}
            alt={item.name}
            className="w-20 h-20 object-cover rounded-lg"
          />
        )}
        
        <div className="flex-1">
          <h3 className="font-semibold text-gray-900 mb-1">{item.name}</h3>
          <p className="text-sm text-gray-600 mb-3">
            {item.pricing_type === 'per_kg'
              ? `${formatPrice(item.price_per_kg)}/kg`
              : `${formatPrice(item.price_per_unit)}/unit`
            }
          </p>
          
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {item.pricing_type === 'per_kg' ? (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onUpdate(0, -0.1)}
                    className="btn-outline p-1 touch-target"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-20 text-center font-medium">
                    {parseFloat(item.weight_kg).toFixed(1)} kg
                  </span>
                  <button
                    onClick={() => onUpdate(0, 0.1)}
                    className="btn-outline p-1 touch-target"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onUpdate(-1, 0)}
                    className="btn-outline p-1 touch-target"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-20 text-center font-medium">
                    {item.quantity} units
                  </span>
                  <button
                    onClick={() => onUpdate(1, 0)}
                    className="btn-outline p-1 touch-target"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
            
            <div className="text-right">
              <div className="font-semibold text-gray-900">
                {formatPrice(calculatePrice())}
              </div>
              <div className="text-sm text-gray-600">
                {Math.round(calculateCalories())} cal
              </div>
            </div>
            
            <button
              onClick={onRemove}
              className="text-red-600 hover:text-red-700 p-2 touch-target"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ShoppingCart;
