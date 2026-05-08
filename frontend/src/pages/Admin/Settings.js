import React, { useState, useEffect, useCallback } from 'react';
import {
  Settings as SettingsIcon,
  Save,
  Store,
  FileText,
  Shield,
  Upload,
  X,
  Image,
  Printer,
  RefreshCw
} from 'lucide-react';
import toast from 'react-hot-toast';
import { printersAPI, configAPI } from '../../services/api';
import { useCurrency } from '../../contexts/CurrencyContext';

const SettingsPage = () => {
  const { selectedCurrency } = useCurrency();
  const sym = selectedCurrency?.symbol ?? '$';
  const [activeTab, setActiveTab] = useState('general');
  const [loading, setLoading] = useState(false);
  const [printers, setPrinters] = useState([]);
  const [printersLoading, setPrintersLoading] = useState(false);
  const [settings, setSettings] = useState({
    store_name: localStorage.getItem('store_name') || 'Retail ERP Store',
    store_logo: localStorage.getItem('store_logo') || '',
    currency: 'USD',
    tax_rate: localStorage.getItem('tax_rate') || '0.08',
    
    // Receipt Settings
    receipt_header: 'Thank you for shopping!',
    receipt_footer: 'Please come again!',
    
    // System Settings
    low_stock_threshold: '5',
    auto_backup: true,
    email_notifications: true,
    auto_print_orders: localStorage.getItem('auto_print_orders') === 'true',
    selected_printer: localStorage.getItem('selected_printer') || '',
    
    // Security Settings
    session_timeout: '24',
    password_min_length: '6',
    require_2fa: false,
    guest_checkout_mode: 'registered'
  });

  const fetchPrinters = useCallback(async () => {
    setPrintersLoading(true);
    try {
      const res = await printersAPI.list();
      setPrinters(res.data.printers || []);
    } catch {
      toast.error('Could not load printer list');
      setPrinters([]);
    } finally {
      setPrintersLoading(false);
    }
  }, []);

  useEffect(() => {
    configAPI.getSettings()
      .then(res => {
        const data = res.data?.data || {};
        const updates = {};
        if (data.tax_rate?.value !== undefined) {
          updates.tax_rate = String(data.tax_rate.value);
          localStorage.setItem('tax_rate', String(data.tax_rate.value));
        }
        if (data.guest_checkout_mode?.value !== undefined) {
          updates.guest_checkout_mode = data.guest_checkout_mode.value;
        }
        if (Object.keys(updates).length) setSettings(s => ({ ...s, ...updates }));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (activeTab === 'system') fetchPrinters();
  }, [activeTab, fetchPrinters]);

  const tabs = [
    { id: 'general', label: 'General', icon: Store },
    { id: 'receipt', label: 'Receipt', icon: FileText },
    { id: 'system', label: 'System', icon: SettingsIcon },
    { id: 'security', label: 'Security', icon: Shield }
  ];

  const handleLogoUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast.error('Logo must be under 2 MB'); return; }
    const reader = new FileReader();
    reader.onloadend = () => setSettings((s) => ({ ...s, store_logo: reader.result }));
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      await Promise.all([
        configAPI.updateSetting('tax_rate', parseFloat(settings.tax_rate)),
        configAPI.updateSetting('guest_checkout_mode', settings.guest_checkout_mode)
      ]);
      localStorage.setItem('tax_rate', settings.tax_rate);
      localStorage.setItem('store_name', settings.store_name);
      localStorage.setItem('store_logo', settings.store_logo || '');
      localStorage.setItem('auto_print_orders', settings.auto_print_orders ? 'true' : 'false');
      localStorage.setItem('selected_printer', settings.selected_printer || '');
      window.dispatchEvent(new Event('store-settings-updated'));
      toast.success('Settings saved successfully');
    } catch (error) {
      toast.error('Failed to save settings');
    } finally {
      setLoading(false);
    }
  };

  const renderGeneralSettings = () => (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Store Information</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Logo upload */}
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-2">Store Logo</label>
            <div className="flex items-center gap-5">
              <div className="w-20 h-20 rounded-xl border-2 border-dashed border-gray-200 flex items-center justify-center bg-gray-50 flex-shrink-0 overflow-hidden">
                {settings.store_logo ? (
                  <img src={settings.store_logo} alt="Logo" className="w-full h-full object-contain" />
                ) : (
                  <Image className="w-8 h-8 text-gray-300" />
                )}
              </div>
              <div className="flex flex-col gap-2">
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" id="logo-upload" />
                <label htmlFor="logo-upload" className="btn-secondary cursor-pointer inline-flex items-center gap-2 text-sm">
                  <Upload className="w-4 h-4" /> Upload Logo
                </label>
                {settings.store_logo && (
                  <button onClick={() => setSettings({ ...settings, store_logo: '' })} className="inline-flex items-center gap-1.5 text-sm text-red-500 hover:text-red-700">
                    <X className="w-3.5 h-3.5" /> Remove
                  </button>
                )}
                <p className="text-xs text-gray-400">PNG, JPG, SVG — max 2 MB</p>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Store Name
            </label>
            <input
              type="text"
              value={settings.store_name}
              onChange={(e) => setSettings({ ...settings, store_name: e.target.value })}
              className="input w-full"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Currency
            </label>
            <select
              value={settings.currency}
              onChange={(e) => setSettings({ ...settings, currency: e.target.value })}
              className="input w-full"
            >
              <option value="USD">USD - US Dollar</option>
              <option value="EUR">EUR - Euro</option>
              <option value="GBP">GBP - British Pound</option>
            </select>
          </div>
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Tax Configuration</h3>
        <div className="max-w-xs">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Tax Rate (%)
          </label>
          <input
            type="number"
            step="0.01"
            min="0"
            max="100"
            value={(parseFloat(settings.tax_rate) * 100).toFixed(2)}
            onChange={(e) => setSettings({ ...settings, tax_rate: String(parseFloat(e.target.value || '0') / 100) })}
            className="input w-full"
          />
          <p className="text-sm text-gray-500 mt-1">
            Enter tax rate as a percentage (e.g., 8 for 8%)
          </p>
        </div>
      </div>
    </div>
  );

  const renderReceiptSettings = () => (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Receipt Customization</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Receipt Header
            </label>
            <input
              type="text"
              value={settings.receipt_header}
              onChange={(e) => setSettings({ ...settings, receipt_header: e.target.value })}
              className="input w-full"
              placeholder="Header text for receipts"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Receipt Footer
            </label>
            <input
              type="text"
              value={settings.receipt_footer}
              onChange={(e) => setSettings({ ...settings, receipt_footer: e.target.value })}
              className="input w-full"
              placeholder="Footer text for receipts"
            />
          </div>
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Receipt Preview</h3>
        <div className="bg-gray-50 rounded-lg p-6 border">
          <div className="text-center mb-4">
            {settings.store_logo && (
              <img src={settings.store_logo} alt="Logo" className="w-14 h-14 object-contain mx-auto mb-2" />
            )}
            <h4 className="font-bold text-lg">{settings.store_name}</h4>
            <p className="text-sm text-gray-600">{settings.receipt_header}</p>
          </div>
          <div className="border-t border-b py-2 space-y-1">
            <div className="flex justify-between text-sm">
              <span>Sample Product</span>
              <span>{sym}10.00</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Another Product</span>
              <span>{sym}5.00</span>
            </div>
          </div>
          <div className="py-2 space-y-1">
            <div className="flex justify-between font-medium">
              <span>Subtotal</span>
              <span>{sym}15.00</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Tax ({(parseFloat(settings.tax_rate) * 100).toFixed(0)}%)</span>
              <span>{sym}{(15 * parseFloat(settings.tax_rate)).toFixed(2)}</span>
            </div>
            <div className="flex justify-between font-bold text-lg">
              <span>Total</span>
              <span>{sym}{(15 * (1 + parseFloat(settings.tax_rate))).toFixed(2)}</span>
            </div>
          </div>
          <div className="text-center mt-4 pt-2 border-t">
            <p className="text-sm text-gray-600">{settings.receipt_footer}</p>
          </div>
        </div>
      </div>
    </div>
  );

  const renderSystemSettings = () => (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Inventory Settings</h3>
        <div className="max-w-xs">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Low Stock Threshold
          </label>
          <input
            type="number"
            min="1"
            value={settings.low_stock_threshold}
            onChange={(e) => setSettings({ ...settings, low_stock_threshold: e.target.value })}
            className="input w-full"
          />
          <p className="text-sm text-gray-500 mt-1">
            Alert when stock falls below this quantity
          </p>
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Backup & Maintenance</h3>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium text-gray-900">Automatic Backup</div>
              <div className="text-sm text-gray-600">Backup database automatically</div>
            </div>
            <button
              onClick={() => setSettings({ ...settings, auto_backup: !settings.auto_backup })}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                settings.auto_backup ? 'bg-blue-600' : 'bg-gray-200'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  settings.auto_backup ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Notifications</h3>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium text-gray-900">Email Notifications</div>
              <div className="text-sm text-gray-600">Receive system alerts via email</div>
            </div>
            <button
              onClick={() => setSettings({ ...settings, email_notifications: !settings.email_notifications })}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                settings.email_notifications ? 'bg-blue-600' : 'bg-gray-200'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  settings.email_notifications ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">POS Printer</h3>
        <div className="space-y-5">

          {/* Printer selector */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Select POS Printer
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Printer className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                <select
                  value={settings.selected_printer}
                  onChange={(e) => setSettings({ ...settings, selected_printer: e.target.value })}
                  disabled={printersLoading}
                  className="input w-full pl-9 pr-4"
                >
                  <option value="">— No printer selected —</option>
                  {printers.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
              <button
                onClick={fetchPrinters}
                disabled={printersLoading}
                title="Refresh printer list"
                className="btn-secondary p-2 flex-shrink-0"
              >
                <RefreshCw className={`w-4 h-4 ${printersLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
            {printers.length === 0 && !printersLoading && (
              <p className="text-xs text-amber-600 mt-1">
                No printers found. Make sure the printer driver is installed and click refresh.
              </p>
            )}
            {settings.selected_printer && (
              <p className="text-xs text-green-600 mt-1">
                Selected: <strong>{settings.selected_printer}</strong>
              </p>
            )}
          </div>

          {/* Auto print toggle */}
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium text-gray-900">Auto Print New Orders</div>
              <div className="text-sm text-gray-600">
                Automatically print a receipt when a customer places an order
              </div>
            </div>
            <button
              onClick={() => {
                const next = !settings.auto_print_orders;
                setSettings({ ...settings, auto_print_orders: next });
                localStorage.setItem('auto_print_orders', next ? 'true' : 'false');
                window.dispatchEvent(new Event('storage'));
              }}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                settings.auto_print_orders ? 'bg-blue-600' : 'bg-gray-200'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  settings.auto_print_orders ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

        </div>
      </div>
    </div>
  );

  const renderSecuritySettings = () => (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Session Management</h3>
        <div className="max-w-xs">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Session Timeout (hours)
          </label>
          <input
            type="number"
            min="1"
            max="168"
            value={settings.session_timeout}
            onChange={(e) => setSettings({ ...settings, session_timeout: e.target.value })}
            className="input w-full"
          />
          <p className="text-sm text-gray-500 mt-1">
            Auto-logout after period of inactivity
          </p>
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Password Policy</h3>
        <div className="max-w-xs">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Minimum Password Length
          </label>
          <input
            type="number"
            min="4"
            max="20"
            value={settings.password_min_length}
            onChange={(e) => setSettings({ ...settings, password_min_length: e.target.value })}
            className="input w-full"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Two-Factor Authentication</h3>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium text-gray-900">Require 2FA</div>
              <div className="text-sm text-gray-600">Force two-factor authentication</div>
            </div>
            <button
              onClick={() => setSettings({ ...settings, require_2fa: !settings.require_2fa })}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                settings.require_2fa ? 'bg-blue-600' : 'bg-gray-200'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  settings.require_2fa ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-1">Guest Checkout</h3>
        <p className="text-sm text-gray-500 mb-4">Control how unregistered users access the checkout</p>
        <div className="space-y-3">
          <label className={`flex items-start gap-3 p-4 border rounded-lg cursor-pointer transition-colors ${
            settings.guest_checkout_mode === 'registered' ? 'border-blue-500 bg-blue-50' : 'hover:bg-gray-50'
          }`}>
            <input
              type="radio"
              name="guest_checkout_mode"
              value="registered"
              checked={settings.guest_checkout_mode === 'registered'}
              onChange={() => setSettings({ ...settings, guest_checkout_mode: 'registered' })}
              className="mt-0.5"
            />
            <div>
              <div className="font-medium text-gray-900">Require registered name or staff ID</div>
              <div className="text-sm text-gray-600">
                Guests must enter a name or staff ID that exists in the system before placing an order
              </div>
            </div>
          </label>
          <label className={`flex items-start gap-3 p-4 border rounded-lg cursor-pointer transition-colors ${
            settings.guest_checkout_mode === 'login' ? 'border-blue-500 bg-blue-50' : 'hover:bg-gray-50'
          }`}>
            <input
              type="radio"
              name="guest_checkout_mode"
              value="login"
              checked={settings.guest_checkout_mode === 'login'}
              onChange={() => setSettings({ ...settings, guest_checkout_mode: 'login' })}
              className="mt-0.5"
            />
            <div>
              <div className="font-medium text-gray-900">Redirect to login page</div>
              <div className="text-sm text-gray-600">
                Disable guest checkout entirely — customers must log in to place an order
              </div>
            </div>
          </label>
        </div>
      </div>
    </div>
  );

  const renderTabContent = () => {
    switch (activeTab) {
      case 'general':
        return renderGeneralSettings();
      case 'receipt':
        return renderReceiptSettings();
      case 'system':
        return renderSystemSettings();
      case 'security':
        return renderSecuritySettings();
      default:
        return renderGeneralSettings();
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
          <p className="text-gray-600">Configure system preferences and policies</p>
        </div>
        <button
          onClick={handleSave}
          disabled={loading}
          className="btn-primary"
        >
          {loading ? (
            <div className="flex items-center">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
              Saving...
            </div>
          ) : (
            <>
              <Save className="w-5 h-5 mr-2" />
              Save Changes
            </>
          )}
        </button>
      </div>

      <div className="bg-white rounded-lg shadow-sm">
        {/* Tab Navigation */}
        <div className="border-b">
          <nav className="flex space-x-8 px-6">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                    activeTab === tab.id
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <Icon className="w-5 h-5 mr-2" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Tab Content */}
        <div className="p-6">
          {renderTabContent()}
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
