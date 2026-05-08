import React, { useState, useEffect } from 'react';
import { DollarSign, Plus, Edit, Trash2, Star, TrendingUp, Search, Globe, Check } from 'lucide-react';
import { currencyAPI } from '../../services/api';
import LoadingSpinner from '../../components/UI/LoadingSpinner';
import toast from 'react-hot-toast';

const WORLD_CURRENCIES = [
  { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ', flag: '🇦🇪', rate: 3.6725 },
  { code: 'AFN', name: 'Afghan Afghani', symbol: '؋', flag: '🇦🇫', rate: 88.50 },
  { code: 'ALL', name: 'Albanian Lek', symbol: 'L', flag: '🇦🇱', rate: 97.20 },
  { code: 'AMD', name: 'Armenian Dram', symbol: '֏', flag: '🇦🇲', rate: 391.00 },
  { code: 'AOA', name: 'Angolan Kwanza', symbol: 'Kz', flag: '🇦🇴', rate: 915.00 },
  { code: 'ARS', name: 'Argentine Peso', symbol: '$', flag: '🇦🇷', rate: 900.00 },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', flag: '🇦🇺', rate: 1.54 },
  { code: 'AWG', name: 'Aruban Florin', symbol: 'ƒ', flag: '🇦🇼', rate: 1.79 },
  { code: 'AZN', name: 'Azerbaijani Manat', symbol: '₼', flag: '🇦🇿', rate: 1.70 },
  { code: 'BAM', name: 'Bosnia-Herzegovina Mark', symbol: 'KM', flag: '🇧🇦', rate: 1.84 },
  { code: 'BBD', name: 'Barbadian Dollar', symbol: 'Bds$', flag: '🇧🇧', rate: 2.00 },
  { code: 'BDT', name: 'Bangladeshi Taka', symbol: '৳', flag: '🇧🇩', rate: 110.00 },
  { code: 'BGN', name: 'Bulgarian Lev', symbol: 'лв', flag: '🇧🇬', rate: 1.84 },
  { code: 'BHD', name: 'Bahraini Dinar', symbol: '.د.ب', flag: '🇧🇭', rate: 0.376 },
  { code: 'BIF', name: 'Burundian Franc', symbol: 'Fr', flag: '🇧🇮', rate: 2880.00 },
  { code: 'BND', name: 'Brunei Dollar', symbol: 'B$', flag: '🇧🇳', rate: 1.35 },
  { code: 'BOB', name: 'Bolivian Boliviano', symbol: 'Bs.', flag: '🇧🇴', rate: 6.91 },
  { code: 'BRL', name: 'Brazilian Real', symbol: 'R$', flag: '🇧🇷', rate: 5.10 },
  { code: 'BSD', name: 'Bahamian Dollar', symbol: 'B$', flag: '🇧🇸', rate: 1.00 },
  { code: 'BTN', name: 'Bhutanese Ngultrum', symbol: 'Nu', flag: '🇧🇹', rate: 84.50 },
  { code: 'BWP', name: 'Botswanan Pula', symbol: 'P', flag: '🇧🇼', rate: 13.60 },
  { code: 'BYN', name: 'Belarusian Ruble', symbol: 'Br', flag: '🇧🇾', rate: 3.27 },
  { code: 'BZD', name: 'Belize Dollar', symbol: 'BZ$', flag: '🇧🇿', rate: 2.00 },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', flag: '🇨🇦', rate: 1.37 },
  { code: 'CDF', name: 'Congolese Franc', symbol: 'FC', flag: '🇨🇩', rate: 2780.00 },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF', flag: '🇨🇭', rate: 0.89 },
  { code: 'CLP', name: 'Chilean Peso', symbol: '$', flag: '🇨🇱', rate: 960.00 },
  { code: 'CNY', name: 'Chinese Yuan', symbol: '¥', flag: '🇨🇳', rate: 7.25 },
  { code: 'COP', name: 'Colombian Peso', symbol: '$', flag: '🇨🇴', rate: 3980.00 },
  { code: 'CRC', name: 'Costa Rican Colón', symbol: '₡', flag: '🇨🇷', rate: 520.00 },
  { code: 'CUP', name: 'Cuban Peso', symbol: '$', flag: '🇨🇺', rate: 24.00 },
  { code: 'CVE', name: 'Cape Verdean Escudo', symbol: 'Esc', flag: '🇨🇻', rate: 104.00 },
  { code: 'CZK', name: 'Czech Koruna', symbol: 'Kč', flag: '🇨🇿', rate: 23.50 },
  { code: 'DJF', name: 'Djiboutian Franc', symbol: 'Fr', flag: '🇩🇯', rate: 177.72 },
  { code: 'DKK', name: 'Danish Krone', symbol: 'kr', flag: '🇩🇰', rate: 6.90 },
  { code: 'DOP', name: 'Dominican Peso', symbol: '$', flag: '🇩🇴', rate: 58.50 },
  { code: 'DZD', name: 'Algerian Dinar', symbol: 'دج', flag: '🇩🇿', rate: 135.00 },
  { code: 'EGP', name: 'Egyptian Pound', symbol: 'E£', flag: '🇪🇬', rate: 49.00 },
  { code: 'ETB', name: 'Ethiopian Birr', symbol: 'Br', flag: '🇪🇹', rate: 57.00 },
  { code: 'EUR', name: 'Euro', symbol: '€', flag: '🇪🇺', rate: 0.92 },
  { code: 'FJD', name: 'Fijian Dollar', symbol: 'FJ$', flag: '🇫🇯', rate: 2.25 },
  { code: 'GBP', name: 'British Pound', symbol: '£', flag: '🇬🇧', rate: 0.79 },
  { code: 'GEL', name: 'Georgian Lari', symbol: '₾', flag: '🇬🇪', rate: 2.72 },
  { code: 'GHS', name: 'Ghanaian Cedi', symbol: 'GH₵', flag: '🇬🇭', rate: 15.50 },
  { code: 'GMD', name: 'Gambian Dalasi', symbol: 'D', flag: '🇬🇲', rate: 68.00 },
  { code: 'GTQ', name: 'Guatemalan Quetzal', symbol: 'Q', flag: '🇬🇹', rate: 7.75 },
  { code: 'GYD', name: 'Guyanese Dollar', symbol: '$', flag: '🇬🇾', rate: 209.00 },
  { code: 'HKD', name: 'Hong Kong Dollar', symbol: 'HK$', flag: '🇭🇰', rate: 7.82 },
  { code: 'HNL', name: 'Honduran Lempira', symbol: 'L', flag: '🇭🇳', rate: 24.70 },
  { code: 'HTG', name: 'Haitian Gourde', symbol: 'G', flag: '🇭🇹', rate: 132.00 },
  { code: 'HUF', name: 'Hungarian Forint', symbol: 'Ft', flag: '🇭🇺', rate: 360.00 },
  { code: 'IDR', name: 'Indonesian Rupiah', symbol: 'Rp', flag: '🇮🇩', rate: 16200.00 },
  { code: 'ILS', name: 'Israeli New Shekel', symbol: '₪', flag: '🇮🇱', rate: 3.68 },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', flag: '🇮🇳', rate: 84.50 },
  { code: 'IQD', name: 'Iraqi Dinar', symbol: 'ع.د', flag: '🇮🇶', rate: 1310.00 },
  { code: 'IRR', name: 'Iranian Rial', symbol: '﷼', flag: '🇮🇷', rate: 42000.00 },
  { code: 'ISK', name: 'Icelandic Króna', symbol: 'kr', flag: '🇮🇸', rate: 138.00 },
  { code: 'JMD', name: 'Jamaican Dollar', symbol: 'J$', flag: '🇯🇲', rate: 156.00 },
  { code: 'JOD', name: 'Jordanian Dinar', symbol: 'JD', flag: '🇯🇴', rate: 0.709 },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥', flag: '🇯🇵', rate: 155.00 },
  { code: 'KES', name: 'Kenyan Shilling', symbol: 'KSh', flag: '🇰🇪', rate: 130.00 },
  { code: 'KGS', name: 'Kyrgystani Som', symbol: 'с', flag: '🇰🇬', rate: 88.00 },
  { code: 'KHR', name: 'Cambodian Riel', symbol: '៛', flag: '🇰🇭', rate: 4100.00 },
  { code: 'KRW', name: 'South Korean Won', symbol: '₩', flag: '🇰🇷', rate: 1360.00 },
  { code: 'KWD', name: 'Kuwaiti Dinar', symbol: 'KD', flag: '🇰🇼', rate: 0.307 },
  { code: 'KYD', name: 'Cayman Islands Dollar', symbol: 'CI$', flag: '🇰🇾', rate: 0.833 },
  { code: 'KZT', name: 'Kazakhstani Tenge', symbol: '₸', flag: '🇰🇿', rate: 460.00 },
  { code: 'LAK', name: 'Laotian Kip', symbol: '₭', flag: '🇱🇦', rate: 21500.00 },
  { code: 'LBP', name: 'Lebanese Pound', symbol: 'L£', flag: '🇱🇧', rate: 89500.00 },
  { code: 'LKR', name: 'Sri Lankan Rupee', symbol: 'Rs', flag: '🇱🇰', rate: 300.00 },
  { code: 'LRD', name: 'Liberian Dollar', symbol: '$', flag: '🇱🇷', rate: 194.00 },
  { code: 'LYD', name: 'Libyan Dinar', symbol: 'LD', flag: '🇱🇾', rate: 4.85 },
  { code: 'MAD', name: 'Moroccan Dirham', symbol: 'MAD', flag: '🇲🇦', rate: 10.05 },
  { code: 'MDL', name: 'Moldovan Leu', symbol: 'L', flag: '🇲🇩', rate: 17.70 },
  { code: 'MKD', name: 'Macedonian Denar', symbol: 'ден', flag: '🇲🇰', rate: 57.60 },
  { code: 'MMK', name: 'Myanmar Kyat', symbol: 'K', flag: '🇲🇲', rate: 2100.00 },
  { code: 'MNT', name: 'Mongolian Tugrik', symbol: '₮', flag: '🇲🇳', rate: 3430.00 },
  { code: 'MOP', name: 'Macanese Pataca', symbol: 'P', flag: '🇲🇴', rate: 8.05 },
  { code: 'MUR', name: 'Mauritian Rupee', symbol: '₨', flag: '🇲🇺', rate: 46.00 },
  { code: 'MVR', name: 'Maldivian Rufiyaa', symbol: 'Rf', flag: '🇲🇻', rate: 15.42 },
  { code: 'MWK', name: 'Malawian Kwacha', symbol: 'MK', flag: '🇲🇼', rate: 1740.00 },
  { code: 'MXN', name: 'Mexican Peso', symbol: '$', flag: '🇲🇽', rate: 17.20 },
  { code: 'MYR', name: 'Malaysian Ringgit', symbol: 'RM', flag: '🇲🇾', rate: 4.72 },
  { code: 'MZN', name: 'Mozambican Metical', symbol: 'MT', flag: '🇲🇿', rate: 63.90 },
  { code: 'NAD', name: 'Namibian Dollar', symbol: 'N$', flag: '🇳🇦', rate: 18.90 },
  { code: 'NGN', name: 'Nigerian Naira', symbol: '₦', flag: '🇳🇬', rate: 1560.00 },
  { code: 'NIO', name: 'Nicaraguan Córdoba', symbol: 'C$', flag: '🇳🇮', rate: 36.70 },
  { code: 'NOK', name: 'Norwegian Krone', symbol: 'kr', flag: '🇳🇴', rate: 10.70 },
  { code: 'NPR', name: 'Nepalese Rupee', symbol: '₨', flag: '🇳🇵', rate: 135.00 },
  { code: 'NZD', name: 'New Zealand Dollar', symbol: 'NZ$', flag: '🇳🇿', rate: 1.65 },
  { code: 'OMR', name: 'Omani Rial', symbol: 'ر.ع.', flag: '🇴🇲', rate: 0.385 },
  { code: 'PAB', name: 'Panamanian Balboa', symbol: 'B/.', flag: '🇵🇦', rate: 1.00 },
  { code: 'PEN', name: 'Peruvian Sol', symbol: 'S/.', flag: '🇵🇪', rate: 3.73 },
  { code: 'PHP', name: 'Philippine Peso', symbol: '₱', flag: '🇵🇭', rate: 57.50 },
  { code: 'PKR', name: 'Pakistani Rupee', symbol: '₨', flag: '🇵🇰', rate: 278.00 },
  { code: 'PLN', name: 'Polish Zloty', symbol: 'zł', flag: '🇵🇱', rate: 4.05 },
  { code: 'PYG', name: 'Paraguayan Guarani', symbol: '₲', flag: '🇵🇾', rate: 7560.00 },
  { code: 'QAR', name: 'Qatari Riyal', symbol: 'QR', flag: '🇶🇦', rate: 3.64 },
  { code: 'RON', name: 'Romanian Leu', symbol: 'lei', flag: '🇷🇴', rate: 4.72 },
  { code: 'RSD', name: 'Serbian Dinar', symbol: 'din', flag: '🇷🇸', rate: 109.00 },
  { code: 'RUB', name: 'Russian Ruble', symbol: '₽', flag: '🇷🇺', rate: 92.00 },
  { code: 'RWF', name: 'Rwandan Franc', symbol: 'Fr', flag: '🇷🇼', rate: 1310.00 },
  { code: 'SAR', name: 'Saudi Riyal', symbol: 'ر.س', flag: '🇸🇦', rate: 3.75 },
  { code: 'SCR', name: 'Seychellois Rupee', symbol: '₨', flag: '🇸🇨', rate: 14.00 },
  { code: 'SEK', name: 'Swedish Krona', symbol: 'kr', flag: '🇸🇪', rate: 10.60 },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$', flag: '🇸🇬', rate: 1.35 },
  { code: 'SOS', name: 'Somali Shilling', symbol: 'Sh', flag: '🇸🇴', rate: 571.00 },
  { code: 'SRD', name: 'Surinamese Dollar', symbol: '$', flag: '🇸🇷', rate: 37.00 },
  { code: 'SYP', name: 'Syrian Pound', symbol: '£S', flag: '🇸🇾', rate: 13000.00 },
  { code: 'SZL', name: 'Swazi Lilangeni', symbol: 'L', flag: '🇸🇿', rate: 18.90 },
  { code: 'THB', name: 'Thai Baht', symbol: '฿', flag: '🇹🇭', rate: 35.50 },
  { code: 'TJS', name: 'Tajikistani Somoni', symbol: 'SM', flag: '🇹🇯', rate: 10.90 },
  { code: 'TMT', name: 'Turkmenistani Manat', symbol: 'T', flag: '🇹🇲', rate: 3.51 },
  { code: 'TND', name: 'Tunisian Dinar', symbol: 'DT', flag: '🇹🇳', rate: 3.12 },
  { code: 'TRY', name: 'Turkish Lira', symbol: '₺', flag: '🇹🇷', rate: 32.50 },
  { code: 'TTD', name: 'Trinidad & Tobago Dollar', symbol: 'TT$', flag: '🇹🇹', rate: 6.79 },
  { code: 'TWD', name: 'New Taiwan Dollar', symbol: 'NT$', flag: '🇹🇼', rate: 32.30 },
  { code: 'TZS', name: 'Tanzanian Shilling', symbol: 'Sh', flag: '🇹🇿', rate: 2600.00 },
  { code: 'UAH', name: 'Ukrainian Hryvnia', symbol: '₴', flag: '🇺🇦', rate: 39.50 },
  { code: 'UGX', name: 'Ugandan Shilling', symbol: 'Sh', flag: '🇺🇬', rate: 3770.00 },
  { code: 'USD', name: 'US Dollar', symbol: '$', flag: '🇺🇸', rate: 1.00 },
  { code: 'UYU', name: 'Uruguayan Peso', symbol: '$U', flag: '🇺🇾', rate: 39.50 },
  { code: 'UZS', name: 'Uzbekistani Som', symbol: 'сўм', flag: '🇺🇿', rate: 12800.00 },
  { code: 'VES', name: 'Venezuelan Bolívar', symbol: 'Bs.D', flag: '🇻🇪', rate: 36.50 },
  { code: 'VND', name: 'Vietnamese Dong', symbol: '₫', flag: '🇻🇳', rate: 25300.00 },
  { code: 'WST', name: 'Samoan Tala', symbol: 'WS$', flag: '🇼🇸', rate: 2.75 },
  { code: 'XAF', name: 'Central African CFA Franc', symbol: 'Fr', flag: '🇨🇲', rate: 607.00 },
  { code: 'XCD', name: 'East Caribbean Dollar', symbol: 'EC$', flag: '🇦🇬', rate: 2.70 },
  { code: 'XOF', name: 'West African CFA Franc', symbol: 'Fr', flag: '🇸🇳', rate: 607.00 },
  { code: 'XPF', name: 'CFP Franc', symbol: 'Fr', flag: '🇵🇫', rate: 111.00 },
  { code: 'YER', name: 'Yemeni Rial', symbol: '﷼', flag: '🇾🇪', rate: 250.00 },
  { code: 'ZAR', name: 'South African Rand', symbol: 'R', flag: '🇿🇦', rate: 18.90 },
  { code: 'ZMW', name: 'Zambian Kwacha', symbol: 'ZK', flag: '🇿🇲', rate: 27.00 },
  { code: 'ZWL', name: 'Zimbabwean Dollar', symbol: 'Z$', flag: '🇿🇼', rate: 322.00 },
];

const CurrencySettings = () => {
  const [currencies, setCurrencies] = useState([]);
  const [defaultCurrency, setDefaultCurrency] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showWorldModal, setShowWorldModal] = useState(false);
  const [selectedCurrency, setSelectedCurrency] = useState(null);
  const [worldSearch, setWorldSearch] = useState('');
  const [selectedWorld, setSelectedWorld] = useState(new Set());
  const [bulkAdding, setBulkAdding] = useState(false);
  const [formData, setFormData] = useState({
    code: '', name: '', symbol: '', exchange_rate: '', is_active: true,
  });

  useEffect(() => {
    fetchCurrencies();
    fetchDefaultCurrency();
  }, []);

  const fetchCurrencies = async () => {
    try {
      const response = await currencyAPI.getCurrencies();
      setCurrencies(response.data.currencies);
    } catch (error) {
      toast.error('Failed to load currencies');
    } finally {
      setLoading(false);
    }
  };

  const fetchDefaultCurrency = async () => {
    try {
      const response = await currencyAPI.getDefaultCurrency();
      setDefaultCurrency(response.data.currency);
    } catch (error) {
      console.error('Failed to load default currency:', error);
    }
  };

  const resetForm = () => setFormData({ code: '', name: '', symbol: '', exchange_rate: '', is_active: true });

  const handleAddCurrency = async (e) => {
    e.preventDefault();
    try {
      await currencyAPI.createCurrency(formData);
      toast.success('Currency created successfully');
      setShowAddModal(false);
      resetForm();
      fetchCurrencies();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to create currency');
    }
  };

  const handleEditCurrency = async (e) => {
    e.preventDefault();
    try {
      await currencyAPI.updateCurrency(selectedCurrency.id, formData);
      toast.success('Currency updated successfully');
      setShowEditModal(false);
      resetForm();
      fetchCurrencies();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to update currency');
    }
  };

  const handleSetDefault = async (currencyId) => {
    try {
      await currencyAPI.setDefaultCurrency(currencyId);
      toast.success('Default currency updated');
      fetchDefaultCurrency();
      fetchCurrencies();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to set default currency');
    }
  };

  const handleDeleteCurrency = async (currencyId) => {
    if (!window.confirm('Are you sure you want to delete this currency?')) return;
    try {
      await currencyAPI.deleteCurrency(currencyId);
      toast.success('Currency deleted');
      fetchCurrencies();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to delete currency');
    }
  };

  const openEditModal = (currency) => {
    setSelectedCurrency(currency);
    setFormData({
      code: currency.code, name: currency.name, symbol: currency.symbol,
      exchange_rate: currency.exchange_rate.toString(), is_active: currency.is_active,
    });
    setShowEditModal(true);
  };

  const existingCodes = new Set(currencies.map((c) => c.code));

  const filteredWorld = WORLD_CURRENCIES.filter((c) => {
    const q = worldSearch.toLowerCase();
    return c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q);
  });

  const toggleWorldCurrency = (code) => {
    if (existingCodes.has(code)) return;
    setSelectedWorld((prev) => {
      const next = new Set(prev);
      next.has(code) ? next.delete(code) : next.add(code);
      return next;
    });
  };

  const handleBulkAdd = async () => {
    if (selectedWorld.size === 0) return;
    setBulkAdding(true);
    let added = 0;
    for (const code of selectedWorld) {
      const wc = WORLD_CURRENCIES.find((c) => c.code === code);
      if (!wc) continue;
      try {
        await currencyAPI.createCurrency({
          code: wc.code, name: wc.name, symbol: wc.symbol,
          exchange_rate: wc.rate, is_active: true,
        });
        added++;
      } catch (_) {}
    }
    setBulkAdding(false);
    setSelectedWorld(new Set());
    setShowWorldModal(false);
    fetchCurrencies();
    toast.success(`Added ${added} currencies`);
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Currency Settings</h1>
          <p className="text-gray-600">Manage currencies and exchange rates</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => { setSelectedWorld(new Set()); setWorldSearch(''); setShowWorldModal(true); }}
            className="btn-secondary flex items-center gap-2"
          >
            <Globe className="w-4 h-4" />
            World Currencies
          </button>
          <button
            onClick={() => { resetForm(); setShowAddModal(true); }}
            className="btn-primary"
          >
            <Plus className="w-5 h-5 mr-2" />
            Add Currency
          </button>
        </div>
      </div>

      {/* Default Currency Card */}
      {defaultCurrency && (
        <div className="bg-gradient-to-r from-blue-500 to-indigo-600 rounded-xl p-6 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                <Star className="w-6 h-6 text-white" />
              </div>
              <div>
                <p className="text-blue-100 text-sm font-medium">Default Currency</p>
                <p className="text-xl font-bold">{defaultCurrency.symbol} {defaultCurrency.code} — {defaultCurrency.name}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-blue-100 text-sm">Exchange Rate</p>
              <p className="text-2xl font-bold">{defaultCurrency.exchange_rate}</p>
            </div>
          </div>
        </div>
      )}

      {/* Currencies Table */}
      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">All Currencies</h2>
          <span className="text-sm text-gray-500">{currencies.length} currencies</span>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-100">
            <thead className="bg-gray-50">
              <tr>
                {['Currency', 'Code', 'Symbol', 'Exchange Rate', 'Status', 'Actions'].map((h) => (
                  <th key={h} className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {currencies.map((currency) => (
                <tr key={currency.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <span className="text-xl">{WORLD_CURRENCIES.find((w) => w.code === currency.code)?.flag || '💱'}</span>
                      <span className="text-sm font-medium text-gray-900">{currency.name}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold bg-gray-100 text-gray-700">{currency.code}</span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{currency.symbol}</td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-1 text-sm text-gray-900">
                      <TrendingUp className="w-3.5 h-3.5 text-gray-400" />
                      {currency.exchange_rate}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      {currency.is_default && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold rounded-full bg-yellow-100 text-yellow-700">
                          <Star className="w-3 h-3" /> Default
                        </span>
                      )}
                      <span className={`inline-flex px-2 py-0.5 text-xs font-semibold rounded-full ${
                        currency.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                      }`}>
                        {currency.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      {!currency.is_default && (
                        <button onClick={() => handleSetDefault(currency.id)} className="p-1.5 text-gray-400 hover:text-yellow-500 hover:bg-yellow-50 rounded-lg transition-colors" title="Set as default">
                          <Star className="w-4 h-4" />
                        </button>
                      )}
                      <button onClick={() => openEditModal(currency)} className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors">
                        <Edit className="w-4 h-4" />
                      </button>
                      {!currency.is_default && (
                        <button onClick={() => handleDeleteCurrency(currency.id)} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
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
      </div>

      {/* World Currencies Modal */}
      {showWorldModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl flex flex-col" style={{ maxHeight: '85vh' }}>
            <div className="px-6 py-5 border-b border-gray-100">
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                  <Globe className="w-5 h-5 text-indigo-600" /> World Currencies
                </h2>
                <span className="text-sm text-gray-500">{selectedWorld.size} selected</span>
              </div>
              <p className="text-sm text-gray-500">Select currencies to add — exchange rates are pre-filled (USD base)</p>
              <div className="relative mt-3">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={worldSearch}
                  onChange={(e) => setWorldSearch(e.target.value)}
                  placeholder="Search by name or code..."
                  className="input pl-9 w-full text-sm"
                  autoFocus
                />
              </div>
            </div>

            <div className="overflow-y-auto flex-1 p-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                {filteredWorld.map((wc) => {
                  const alreadyAdded = existingCodes.has(wc.code);
                  const isSelected = selectedWorld.has(wc.code);
                  return (
                    <button
                      key={wc.code}
                      onClick={() => toggleWorldCurrency(wc.code)}
                      disabled={alreadyAdded}
                      className={`flex items-center gap-3 p-3 rounded-xl text-left transition-all ${
                        alreadyAdded
                          ? 'opacity-40 cursor-not-allowed bg-gray-50'
                          : isSelected
                          ? 'bg-indigo-50 border border-indigo-200'
                          : 'hover:bg-gray-50 border border-transparent'
                      }`}
                    >
                      <span className="text-2xl flex-shrink-0">{wc.flag}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-900 truncate">{wc.name}</p>
                        <p className="text-xs text-gray-400">{wc.code} · {wc.symbol} · rate: {wc.rate}</p>
                      </div>
                      {alreadyAdded ? (
                        <span className="text-xs text-gray-400 flex-shrink-0">Added</span>
                      ) : isSelected ? (
                        <div className="w-5 h-5 bg-indigo-600 rounded-full flex items-center justify-center flex-shrink-0">
                          <Check className="w-3 h-3 text-white" />
                        </div>
                      ) : (
                        <div className="w-5 h-5 border-2 border-gray-200 rounded-full flex-shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
              {filteredWorld.length === 0 && (
                <div className="text-center py-12 text-gray-400">
                  <p>No currencies match your search</p>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between bg-gray-50 rounded-b-2xl">
              <button
                onClick={() => setShowWorldModal(false)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={handleBulkAdd}
                disabled={selectedWorld.size === 0 || bulkAdding}
                className="btn-primary"
              >
                {bulkAdding ? 'Adding...' : `Add ${selectedWorld.size} Currenc${selectedWorld.size !== 1 ? 'ies' : 'y'}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {(showAddModal || showEditModal) && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full">
            <div className="px-6 py-5 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">{showAddModal ? 'Add Currency' : 'Edit Currency'}</h2>
            </div>
            <form onSubmit={showAddModal ? handleAddCurrency : handleEditCurrency} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Currency Code *</label>
                <input type="text" required maxLength={3} value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                  className="input w-full" placeholder="USD" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Currency Name *</label>
                <input type="text" required value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="input w-full" placeholder="US Dollar" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Symbol *</label>
                <input type="text" required value={formData.symbol}
                  onChange={(e) => setFormData({ ...formData, symbol: e.target.value })}
                  className="input w-full" placeholder="$" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Exchange Rate (vs USD) *</label>
                <input type="number" step="0.0001" min="0" required value={formData.exchange_rate}
                  onChange={(e) => setFormData({ ...formData, exchange_rate: e.target.value })}
                  className="input w-full" placeholder="1.0000" />
              </div>
              <div className="flex items-center gap-2">
                <input type="checkbox" id="is_active" checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="rounded border-gray-300 text-indigo-600" />
                <label htmlFor="is_active" className="text-sm text-gray-700">Active</label>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => { setShowAddModal(false); setShowEditModal(false); resetForm(); }} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  {showAddModal ? 'Create' : 'Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CurrencySettings;
