import React, { useState, useEffect, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  Edit,
  Trash2,
  Package,
  Eye,
  EyeOff,
  X,
  SlidersHorizontal,
  ArrowUpDown,
  AlertTriangle,
  CheckCircle,
  XCircle,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { productsAPI } from '../../services/api';
import { useCurrency } from '../../contexts/CurrencyContext';
import LoadingSpinner from '../../components/UI/LoadingSpinner';
import toast from 'react-hot-toast';

const PAGE_SIZE = 20;

const STOCK_STATUS_OPTIONS = [
  { value: 'all',           label: 'All',           icon: null },
  { value: 'in_stock',      label: 'In Stock',      icon: CheckCircle,   color: 'text-green-600' },
  { value: 'low_stock',     label: 'Low Stock',     icon: AlertTriangle, color: 'text-amber-600' },
  { value: 'out_of_stock',  label: 'Out of Stock',  icon: XCircle,       color: 'text-red-600'   },
];

const SORT_OPTIONS = [
  { value: 'name_asc',    label: 'Name A → Z' },
  { value: 'name_desc',   label: 'Name Z → A' },
  { value: 'price_asc',   label: 'Price: Low → High' },
  { value: 'price_desc',  label: 'Price: High → Low' },
  { value: 'stock_asc',   label: 'Stock: Low → High' },
  { value: 'stock_desc',  label: 'Stock: High → Low' },
];

const DEFAULT_FILTERS = {
  search: '',
  category: '',
  status: 'active',
  pricingType: 'all',
  stockStatus: 'all',
  lowStockThreshold: 5,
  lowStockThresholdKg: 1,
  priceMin: '',
  priceMax: '',
  sortBy: 'name_asc',
};

const Products = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { formatPrice } = useCurrency();

  const initStockStatus = () => {
    const params = new URLSearchParams(location.search);
    return params.get('filter') === 'low_stock' ? 'low_stock' : 'all';
  };

  const [allProducts, setAllProducts]       = useState([]);
  const [displayProducts, setDisplayProducts] = useState([]);
  const [categories, setCategories]         = useState([]);
  const [loading, setLoading]               = useState(true);
  const [page, setPage]                     = useState(1);
  const [totalFiltered, setTotalFiltered]   = useState(0);

  const [filters, setFilters] = useState({
    ...DEFAULT_FILTERS,
    stockStatus: initStockStatus(),
  });

  const [showFilterPanel, setShowFilterPanel] = useState(initStockStatus() === 'low_stock');

  const [showAddModal, setShowAddModal]   = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);

  const [formData, setFormData] = useState({
    name: '', description: '', category_id: '', sku: '', barcode: '',
    pricing_type: 'per_unit', price_per_kg: '', price_per_unit: '',
    stock_quantity: '', stock_weight: '', calories_per_100g: '',
    calories_per_unit: '', is_active: true,
  });

  // Server fetch when search / category / status change
  useEffect(() => {
    fetchProducts();
  }, [filters.search, filters.category, filters.status]);

  // Client-side filter + sort + paginate whenever allProducts or filters change
  useEffect(() => {
    applyFilters();
  }, [allProducts, filters.stockStatus, filters.pricingType, filters.priceMin,
      filters.priceMax, filters.sortBy, filters.lowStockThreshold,
      filters.lowStockThresholdKg, page]);

  const getPrice = (p) =>
    p.pricing_type === 'per_kg'
      ? parseFloat(p.price_per_kg  || 0)
      : parseFloat(p.price_per_unit || 0);

  const getStock = (p) =>
    p.pricing_type === 'per_kg'
      ? parseFloat(p.stock_weight   || 0)
      : parseFloat(p.stock_quantity || 0);

  const getStockStatus = useCallback((product) => {
    const stock     = getStock(product);
    const threshold = product.pricing_type === 'per_kg'
      ? filters.lowStockThresholdKg
      : filters.lowStockThreshold;
    if (stock <= 0)         return 'out_of_stock';
    if (stock < threshold)  return 'low_stock';
    return 'in_stock';
  }, [filters.lowStockThreshold, filters.lowStockThresholdKg]);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const params = { limit: 1000, search: filters.search, category_id: filters.category };
      if (filters.status !== 'all') params.is_active = filters.status === 'active';
      const response = await productsAPI.getProducts(params);
      setAllProducts(response.data.products || []);
      setPage(1);
    } catch {
      toast.error('Failed to load products');
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = useCallback(() => {
    let result = [...allProducts];

    if (filters.pricingType !== 'all') {
      result = result.filter(p => p.pricing_type === filters.pricingType);
    }

    if (filters.stockStatus !== 'all') {
      result = result.filter(p => getStockStatus(p) === filters.stockStatus);
    }

    if (filters.priceMin !== '') {
      result = result.filter(p => getPrice(p) >= parseFloat(filters.priceMin));
    }
    if (filters.priceMax !== '') {
      result = result.filter(p => getPrice(p) <= parseFloat(filters.priceMax));
    }

    result.sort((a, b) => {
      switch (filters.sortBy) {
        case 'name_asc':   return a.name.localeCompare(b.name);
        case 'name_desc':  return b.name.localeCompare(a.name);
        case 'price_asc':  return getPrice(a) - getPrice(b);
        case 'price_desc': return getPrice(b) - getPrice(a);
        case 'stock_asc':  return getStock(a) - getStock(b);
        case 'stock_desc': return getStock(b) - getStock(a);
        default:           return 0;
      }
    });

    setTotalFiltered(result.length);
    setDisplayProducts(result.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE));
  }, [allProducts, filters, page, getStockStatus]);

  const updateFilter = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPage(1);
    if (key === 'stockStatus') {
      navigate(
        value === 'low_stock' ? '/admin/products?filter=low_stock' : '/admin/products',
        { replace: true }
      );
    }
  };

  const clearChip = (key) => {
    const reset = {
      status:      'active',
      category:    '',
      pricingType: 'all',
      stockStatus: 'all',
      priceMin:    '',
      priceMax:    '',
      sortBy:      'name_asc',
      lowStockThreshold:   DEFAULT_FILTERS.lowStockThreshold,
      lowStockThresholdKg: DEFAULT_FILTERS.lowStockThresholdKg,
    };
    if (key in reset) updateFilter(key, reset[key]);
    if (key === 'stockStatus') navigate('/admin/products', { replace: true });
  };

  const clearAllFilters = () => {
    setFilters(prev => ({ ...prev, ...DEFAULT_FILTERS }));
    navigate('/admin/products', { replace: true });
    setPage(1);
  };

  // Build active filter chips (exclude defaults)
  const activeChips = [];
  if (filters.status !== 'active') {
    activeChips.push({ key: 'status', label: filters.status === 'all' ? 'All statuses' : 'Inactive only' });
  }
  if (filters.category) {
    const cat = categories.find(c => String(c.id) === String(filters.category));
    if (cat) activeChips.push({ key: 'category', label: cat.name });
  }
  if (filters.pricingType !== 'all') {
    activeChips.push({ key: 'pricingType', label: filters.pricingType === 'per_kg' ? 'Per kg' : 'Per unit' });
  }
  if (filters.stockStatus !== 'all') {
    const opt = STOCK_STATUS_OPTIONS.find(o => o.value === filters.stockStatus);
    if (opt) activeChips.push({ key: 'stockStatus', label: opt.label });
  }
  if (filters.priceMin !== '') {
    activeChips.push({ key: 'priceMin', label: `Min ${formatPrice(filters.priceMin)}` });
  }
  if (filters.priceMax !== '') {
    activeChips.push({ key: 'priceMax', label: `Max ${formatPrice(filters.priceMax)}` });
  }
  if (filters.sortBy !== 'name_asc') {
    const opt = SORT_OPTIONS.find(o => o.value === filters.sortBy);
    if (opt) activeChips.push({ key: 'sortBy', label: opt.label });
  }
  if (filters.lowStockThreshold !== DEFAULT_FILTERS.lowStockThreshold) {
    activeChips.push({ key: 'lowStockThreshold', label: `Low ≤ ${filters.lowStockThreshold} units` });
  }
  if (filters.lowStockThresholdKg !== DEFAULT_FILTERS.lowStockThresholdKg) {
    activeChips.push({ key: 'lowStockThresholdKg', label: `Low ≤ ${filters.lowStockThresholdKg} kg` });
  }

  // ── CRUD handlers ──────────────────────────────────────────────────────────

  const fetchCategories = async () => {
    try {
      const response = await productsAPI.getCategories();
      setCategories(response.data.categories);
    } catch {
      console.error('Failed to load categories');
    }
  };

  useEffect(() => { fetchCategories(); }, []);

  const handleAddProduct = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      Object.keys(formData).forEach(key => {
        fd.append(key, key === 'category_id' ? parseInt(formData[key]) || '' : formData[key]);
      });
      await productsAPI.createProduct(fd);
      toast.success('Product created successfully');
      setShowAddModal(false);
      resetForm();
      fetchProducts();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to create product');
    }
  };

  const handleEditProduct = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      Object.keys(formData).forEach(key => {
        fd.append(key, key === 'category_id' ? parseInt(formData[key]) || '' : formData[key]);
      });
      await productsAPI.updateProduct(selectedProduct.id, fd);
      toast.success('Product updated successfully');
      setShowEditModal(false);
      resetForm();
      fetchProducts();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to update product');
    }
  };

  const handleDeleteProduct = async (productId) => {
    if (!window.confirm('Are you sure you want to delete this product?')) return;
    try {
      await productsAPI.deleteProduct(productId);
      toast.success('Product deleted successfully');
      fetchProducts();
    } catch {
      toast.error('Failed to delete product');
    }
  };

  const openEditModal = (product) => {
    setSelectedProduct(product);
    setFormData({
      name: product.name,
      description: product.description || '',
      category_id: product.category_id || '',
      sku: product.sku || '',
      barcode: product.barcode || '',
      pricing_type: product.pricing_type,
      price_per_kg: product.price_per_kg || '',
      price_per_unit: product.price_per_unit || '',
      stock_quantity: product.stock_quantity || '',
      stock_weight: product.stock_weight || '',
      calories_per_100g: product.calories_per_100g || '',
      calories_per_unit: product.calories_per_unit || '',
      is_active: product.is_active,
    });
    setShowEditModal(true);
  };

  const resetForm = () => {
    setFormData({
      name: '', description: '', category_id: '', sku: '', barcode: '',
      pricing_type: 'per_unit', price_per_kg: '', price_per_unit: '',
      stock_quantity: '', stock_weight: '', calories_per_100g: '',
      calories_per_unit: '', is_active: true,
    });
    setSelectedProduct(null);
  };

  const stockBadge = (product) => {
    const status = getStockStatus(product);
    const configs = {
      in_stock:     { cls: 'bg-green-100 text-green-700',  label: 'In Stock' },
      low_stock:    { cls: 'bg-amber-100 text-amber-700',  label: 'Low Stock' },
      out_of_stock: { cls: 'bg-red-100   text-red-700',    label: 'Out of Stock' },
    };
    const { cls, label } = configs[status];
    return (
      <span className={`inline-flex px-2 py-0.5 text-xs font-semibold rounded-full ${cls}`}>
        {label}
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

  const totalPages = Math.ceil(totalFiltered / PAGE_SIZE);

  return (
    <div className="space-y-5">

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Products</h1>
          <p className="text-gray-500 text-sm mt-0.5">
            {totalFiltered} product{totalFiltered !== 1 ? 's' : ''} found
            {activeChips.length > 0 && ' · filtered'}
          </p>
        </div>
        <button
          onClick={() => { resetForm(); setShowAddModal(true); }}
          className="btn-primary"
        >
          <Plus className="w-5 h-5 mr-2" />
          Add Product
        </button>
      </div>

      {/* ── Search + Filter toggle ── */}
      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input
            type="text"
            placeholder="Search by name, SKU, or barcode…"
            value={filters.search}
            onChange={(e) => updateFilter('search', e.target.value)}
            className="input pl-9 w-full"
          />
          {filters.search && (
            <button
              onClick={() => updateFilter('search', '')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <button
          onClick={() => setShowFilterPanel(v => !v)}
          className={`btn-outline flex items-center gap-2 relative ${
            activeChips.length > 0 ? 'border-blue-400 text-blue-700 bg-blue-50' : ''
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          Filters
          {activeChips.length > 0 && (
            <span className="absolute -top-2 -right-2 bg-blue-600 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center font-semibold">
              {activeChips.length}
            </span>
          )}
          {showFilterPanel
            ? <ChevronUp className="w-4 h-4 ml-1" />
            : <ChevronDown className="w-4 h-4 ml-1" />
          }
        </button>

        {/* Sort shortcut */}
        <div className="relative">
          <select
            value={filters.sortBy}
            onChange={(e) => updateFilter('sortBy', e.target.value)}
            className="input pr-8 appearance-none cursor-pointer"
          >
            {SORT_OPTIONS.map(o => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          <ArrowUpDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
        </div>
      </div>

      {/* ── Collapsible Filter Panel ── */}
      {showFilterPanel && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-gray-800 flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4" />
              Advanced Filters
            </h3>
            {activeChips.length > 0 && (
              <button
                onClick={clearAllFilters}
                className="text-sm text-red-600 hover:text-red-700 font-medium"
              >
                Clear all filters
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-5">

            {/* Category */}
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                Category
              </label>
              <select
                value={filters.category}
                onChange={(e) => updateFilter('category', e.target.value)}
                className="input w-full"
              >
                <option value="">All Categories</option>
                {categories.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            {/* Status */}
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                Product Status
              </label>
              <div className="flex gap-2">
                {[
                  { value: 'active',   label: 'Active' },
                  { value: 'inactive', label: 'Inactive' },
                  { value: 'all',      label: 'Both' },
                ].map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => updateFilter('status', opt.value)}
                    className={`flex-1 py-2 px-3 rounded-lg border text-sm font-medium transition-colors ${
                      filters.status === opt.value
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'border-gray-200 text-gray-600 hover:border-gray-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Pricing Type */}
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                Pricing Type
              </label>
              <div className="flex gap-2">
                {[
                  { value: 'all',      label: 'All' },
                  { value: 'per_unit', label: 'Per Unit' },
                  { value: 'per_kg',   label: 'Per kg' },
                ].map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => updateFilter('pricingType', opt.value)}
                    className={`flex-1 py-2 px-3 rounded-lg border text-sm font-medium transition-colors ${
                      filters.pricingType === opt.value
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'border-gray-200 text-gray-600 hover:border-gray-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Stock Status */}
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                Stock Status
              </label>
              <div className="grid grid-cols-2 gap-2">
                {STOCK_STATUS_OPTIONS.map(opt => {
                  const Icon = opt.icon;
                  const active = filters.stockStatus === opt.value;
                  return (
                    <button
                      key={opt.value}
                      onClick={() => updateFilter('stockStatus', opt.value)}
                      className={`py-2 px-3 rounded-lg border text-sm font-medium flex items-center gap-1.5 transition-colors ${
                        active
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'border-gray-200 text-gray-600 hover:border-gray-300'
                      }`}
                    >
                      {Icon && <Icon className={`w-3.5 h-3.5 ${active ? 'text-white' : opt.color}`} />}
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Price Range */}
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                Price Range
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Min"
                  value={filters.priceMin}
                  onChange={(e) => updateFilter('priceMin', e.target.value)}
                  className="input w-full"
                />
                <span className="text-gray-400 text-sm flex-shrink-0">to</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Max"
                  value={filters.priceMax}
                  onChange={(e) => updateFilter('priceMax', e.target.value)}
                  className="input w-full"
                />
              </div>
            </div>

            {/* Low Stock Thresholds */}
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                Low Stock Thresholds
              </label>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-500 w-16 flex-shrink-0">Units &lt;</span>
                  <input
                    type="number"
                    min="1"
                    value={filters.lowStockThreshold}
                    onChange={(e) => updateFilter('lowStockThreshold', parseInt(e.target.value) || 1)}
                    className="input w-full"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-500 w-16 flex-shrink-0">Kg &lt;</span>
                  <input
                    type="number"
                    min="0.1"
                    step="0.1"
                    value={filters.lowStockThresholdKg}
                    onChange={(e) => updateFilter('lowStockThresholdKg', parseFloat(e.target.value) || 0.1)}
                    className="input w-full"
                  />
                </div>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ── Active Filter Chips ── */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-gray-400 font-medium">Active filters:</span>
          {activeChips.map(chip => (
            <span
              key={chip.key}
              className="inline-flex items-center gap-1 px-3 py-1 bg-blue-50 border border-blue-200 text-blue-700 text-xs font-medium rounded-full"
            >
              {chip.label}
              <button
                onClick={() => clearChip(chip.key)}
                className="ml-0.5 hover:text-blue-900"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          <button
            onClick={clearAllFilters}
            className="text-xs text-gray-500 hover:text-red-600 font-medium underline underline-offset-2"
          >
            Clear all
          </button>
        </div>
      )}

      {/* ── Products Table ── */}
      <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-100">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-100">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Product
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Category
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Pricing
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Stock
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-100">
              {displayProducts.map((product) => (
                <tr key={product.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="w-9 h-9 rounded-lg object-cover flex-shrink-0"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
                          <Package className="w-4 h-4 text-gray-400" />
                        </div>
                      )}
                      <div>
                        <p className="text-sm font-medium text-gray-900">{product.name}</p>
                        <p className="text-xs text-gray-400">SKU: {product.sku || '—'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                    {product.Category?.name || '—'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <p className="text-sm text-gray-900">
                      {product.pricing_type === 'per_kg'
                        ? `${formatPrice(product.price_per_kg)}/kg`
                        : `${formatPrice(product.price_per_unit)}/unit`}
                    </p>
                    <p className="text-xs text-gray-400 capitalize">
                      {product.pricing_type === 'per_kg' ? 'Per kg' : 'Per unit'}
                    </p>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <p className="text-sm text-gray-900">
                      {product.pricing_type === 'per_kg'
                        ? `${product.stock_weight || 0} kg`
                        : `${product.stock_quantity || 0} units`}
                    </p>
                    <div className="mt-0.5">{stockBadge(product)}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      product.is_active
                        ? 'bg-green-100 text-green-700'
                        : 'bg-gray-100 text-gray-500'
                    }`}>
                      {product.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => openEditModal(product)}
                        className="text-indigo-600 hover:text-indigo-800 transition-colors"
                        title="Edit"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteProduct(product.id)}
                        className="text-red-500 hover:text-red-700 transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {displayProducts.length === 0 && (
          <div className="text-center py-14">
            <Package className="w-12 h-12 text-gray-200 mx-auto mb-3" />
            <p className="text-gray-500 font-medium">No products match your filters</p>
            {activeChips.length > 0 && (
              <button onClick={clearAllFilters} className="mt-2 text-sm text-blue-600 hover:underline">
                Clear all filters
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── Pagination ── */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <p className="text-gray-500">
            Showing {((page - 1) * PAGE_SIZE) + 1}–{Math.min(page * PAGE_SIZE, totalFiltered)} of {totalFiltered}
          </p>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage(p => p - 1)}
              disabled={page === 1}
              className="btn-outline px-3 py-1.5 disabled:opacity-40"
            >
              Previous
            </button>
            {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
              const p = totalPages <= 7 ? i + 1
                : page <= 4 ? i + 1
                : page >= totalPages - 3 ? totalPages - 6 + i
                : page - 3 + i;
              return (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={`w-9 h-9 rounded-lg text-sm font-medium transition-colors ${
                    p === page
                      ? 'bg-blue-600 text-white'
                      : 'border border-gray-200 text-gray-600 hover:border-gray-300'
                  }`}
                >
                  {p}
                </button>
              );
            })}
            <button
              onClick={() => setPage(p => p + 1)}
              disabled={page === totalPages}
              className="btn-outline px-3 py-1.5 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* ── Add / Edit Modal ── */}
      {(showAddModal || showEditModal) && (
        <ProductModal
          show={showAddModal || showEditModal}
          onClose={() => { setShowAddModal(false); setShowEditModal(false); resetForm(); }}
          onSubmit={showAddModal ? handleAddProduct : handleEditProduct}
          formData={formData}
          setFormData={setFormData}
          categories={categories}
          isEdit={showEditModal}
        />
      )}
    </div>
  );
};

// ── Product Modal (unchanged) ───────────────────────────────────────────────

const ProductModal = ({ show, onClose, onSubmit, formData, setFormData, categories, isEdit }) => {
  if (!show) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <h2 className="text-xl font-bold text-gray-900 mb-6">
            {isEdit ? 'Edit Product' : 'Add New Product'}
          </h2>

          <form onSubmit={onSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Product Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="input w-full"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Category *</label>
                <select
                  required
                  value={formData.category_id}
                  onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
                  className="input w-full"
                >
                  <option value="">Select Category</option>
                  {categories.map(category => (
                    <option key={category.id} value={category.id}>{category.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={3}
                className="input w-full resize-none"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">SKU</label>
                <input
                  type="text"
                  value={formData.sku}
                  onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                  className="input w-full"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Barcode</label>
                <input
                  type="text"
                  value={formData.barcode}
                  onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                  className="input w-full"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Pricing Type *</label>
                <select
                  required
                  value={formData.pricing_type}
                  onChange={(e) => setFormData({ ...formData, pricing_type: e.target.value })}
                  className="input w-full"
                >
                  <option value="per_unit">Per Unit</option>
                  <option value="per_kg">Per kg</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {formData.pricing_type === 'per_kg' ? 'Price per kg *' : 'Price per Unit *'}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={formData.pricing_type === 'per_kg' ? formData.price_per_kg : formData.price_per_unit}
                  onChange={(e) => setFormData({
                    ...formData,
                    [formData.pricing_type === 'per_kg' ? 'price_per_kg' : 'price_per_unit']: e.target.value
                  })}
                  className="input w-full"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {formData.pricing_type === 'per_kg' ? 'Stock Weight (kg)' : 'Stock Quantity'}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.pricing_type === 'per_kg' ? formData.stock_weight : formData.stock_quantity}
                  onChange={(e) => setFormData({
                    ...formData,
                    [formData.pricing_type === 'per_kg' ? 'stock_weight' : 'stock_quantity']: e.target.value
                  })}
                  className="input w-full"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {formData.pricing_type === 'per_kg' ? 'Calories per 100g' : 'Calories per Unit'}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.pricing_type === 'per_kg' ? formData.calories_per_100g : formData.calories_per_unit}
                  onChange={(e) => setFormData({
                    ...formData,
                    [formData.pricing_type === 'per_kg' ? 'calories_per_100g' : 'calories_per_unit']: e.target.value
                  })}
                  className="input w-full"
                />
              </div>
              <div className="flex items-center pt-6">
                <input
                  type="checkbox"
                  id="is_active"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="mr-2"
                />
                <label htmlFor="is_active" className="text-sm font-medium text-gray-700">
                  Active Product
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4">
              <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">
                {isEdit ? 'Update Product' : 'Add Product'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Products;
