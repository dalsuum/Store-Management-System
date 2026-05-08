import React, { useState, useEffect } from 'react';
import { Search, ShoppingCart, Plus, Minus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { productsAPI } from '../../services/api';
import { useCurrency } from '../../contexts/CurrencyContext';
import LoadingSpinner from '../../components/UI/LoadingSpinner';

const ProductCatalog = () => {
  const { formatPrice } = useCurrency();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [cart, setCart] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    fetchProducts();
    fetchCategories();
    loadCartFromStorage();
  }, []);

  const fetchProducts = async () => {
    try {
      const response = await productsAPI.getProducts();
      setProducts(response.data.products);
    } catch (error) {
      toast.error('Failed to load products');
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await productsAPI.getCategories();
      setCategories(response.data.categories);
    } catch (error) {
      console.error('Failed to load categories:', error);
    }
  };

  const loadCartFromStorage = () => {
    const savedCart = localStorage.getItem('cart');
    if (savedCart) {
      setCart(JSON.parse(savedCart));
    }
  };

  const saveCartToStorage = (updatedCart) => {
    localStorage.setItem('cart', JSON.stringify(updatedCart));
  };

  const addToCart = (product) => {
    const existingItem = cart.find(item => item.product_id === product.id);
    
    if (existingItem) {
      updateCartItem(existingItem, 1, 0.1);
    } else {
      const newItem = {
        product_id: product.id,
        name: product.name,
        image_url: product.image_url,
        pricing_type: product.pricing_type,
        price_per_kg: product.price_per_kg,
        price_per_unit: product.price_per_unit,
        quantity: product.pricing_type === 'per_unit' ? 1 : 0,
        weight_kg: product.pricing_type === 'per_kg' ? 0.1 : 0,
        calories_per_100g: product.calories_per_100g,
        calories_per_unit: product.calories_per_unit
      };
      
      const updatedCart = [...cart, newItem];
      setCart(updatedCart);
      saveCartToStorage(updatedCart);
      toast.success(`${product.name} added to cart`);
    }
  };

  const updateCartItem = (item, quantityChange, weightChange) => {
    const updatedCart = cart.map(cartItem => {
      if (cartItem.product_id === item.product_id) {
        const newQuantity = Math.max(0, cartItem.quantity + quantityChange);
        const newWeight = Math.max(0, cartItem.weight_kg + weightChange);
        
        if (newQuantity === 0 && newWeight === 0) {
          return null;
        }
        
        return {
          ...cartItem,
          quantity: newQuantity,
          weight_kg: newWeight
        };
      }
      return cartItem;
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

  const calculateItemPrice = (item) => {
    if (item.pricing_type === 'per_kg') {
      return item.weight_kg * item.price_per_kg;
    } else {
      return item.quantity * item.price_per_unit;
    }
  };

  const calculateTotalPrice = () => {
    return cart.reduce((total, item) => total + calculateItemPrice(item), 0);
  };

  const filteredProducts = products.filter(product => {
    const matchesSearch = product.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = !selectedCategory || product.category_id === parseInt(selectedCategory);
    return matchesSearch && matchesCategory;
  });

  const goToCart = () => {
    navigate('/customer/cart');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="large" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold text-gray-900">Product Catalog</h1>
            <button
              onClick={goToCart}
              className="relative touch-target btn-primary"
            >
              <ShoppingCart className="w-5 h-5 mr-2" />
              Cart ({cart.length})
              {cart.length > 0 && (
                <span className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs">
                  {cart.length}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Search products..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="input pl-10 w-full"
            />
          </div>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="input w-full sm:w-48"
          >
            <option value="">All Categories</option>
            {categories.map(category => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>

        {/* Products Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredProducts.map(product => (
            <ProductCard
              key={product.id}
              product={product}
              cartItem={cart.find(item => item.product_id === product.id)}
              onAddToCart={() => addToCart(product)}
              onUpdateCart={(quantityChange, weightChange) => {
                const cartItem = cart.find(item => item.product_id === product.id);
                if (cartItem) {
                  updateCartItem(cartItem, quantityChange, weightChange);
                }
              }}
              onRemoveFromCart={() => removeFromCart(product.id)}
              formatPrice={formatPrice}
            />
          ))}
        </div>

        {filteredProducts.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-500 text-lg">No products found</p>
          </div>
        )}
      </div>

      {/* Floating Cart Summary */}
      {cart.length > 0 && (
        <div className="fixed bottom-6 right-6 bg-white rounded-lg shadow-lg p-4 border">
          <div className="text-sm text-gray-600 mb-1">Cart Total</div>
          <div className="text-xl font-bold text-gray-900">
            {formatPrice(calculateTotalPrice())}
          </div>
          <button
            onClick={goToCart}
            className="btn-primary w-full mt-2"
          >
            View Cart
          </button>
        </div>
      )}
    </div>
  );
};

const ProductCard = ({ product, cartItem, onAddToCart, onUpdateCart, onRemoveFromCart, formatPrice }) => {
  const [quantity, setQuantity] = useState(cartItem?.quantity || 0);
  const [weight, setWeight] = useState(cartItem?.weight_kg || 0);

  useEffect(() => {
    if (cartItem) {
      setQuantity(cartItem.quantity);
      setWeight(cartItem.weight_kg);
    }
  }, [cartItem]);

  const handleQuantityChange = (change) => {
    const newQuantity = Math.max(0, quantity + change);
    setQuantity(newQuantity);
    onUpdateCart(change, 0);
  };

  const handleWeightChange = (change) => {
    const newWeight = Math.max(0, weight + change);
    setWeight(newWeight);
    onUpdateCart(0, change);
  };

  const calculatePrice = () => {
    if (product.pricing_type === 'per_kg') {
      return weight * product.price_per_kg;
    } else {
      return quantity * product.price_per_unit;
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow">
      {product.image_url && (
        <img
          src={product.image_url}
          alt={product.name}
          className="w-full h-48 object-cover"
        />
      )}
      <div className="p-4">
        <h3 className="font-semibold text-lg text-gray-900 mb-2">{product.name}</h3>
        
        <div className="text-sm text-gray-600 mb-3">
          {product.pricing_type === 'per_kg' 
            ? `${formatPrice(product.price_per_kg)}/kg`
            : `${formatPrice(product.price_per_unit)}/unit`
          }
        </div>

        {!cartItem ? (
          <button
            onClick={onAddToCart}
            className="btn-primary w-full touch-target"
          >
            Add to Cart
          </button>
        ) : (
          <div className="space-y-3">
            {product.pricing_type === 'per_kg' ? (
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">Weight (kg):</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleWeightChange(-0.1)}
                    className="btn-outline p-1"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-16 text-center">{weight.toFixed(1)}</span>
                  <button
                    onClick={() => handleWeightChange(0.1)}
                    className="btn-outline p-1"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">Quantity:</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleQuantityChange(-1)}
                    className="btn-outline p-1"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-16 text-center">{quantity}</span>
                  <button
                    onClick={() => handleQuantityChange(1)}
                    className="btn-outline p-1"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
            
            <div className="flex items-center justify-between font-semibold">
              <span>Total:</span>
              <span>{formatPrice(calculatePrice())}</span>
            </div>
            
            <button
              onClick={onRemoveFromCart}
              className="btn-danger w-full text-sm"
            >
              Remove
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductCatalog;
