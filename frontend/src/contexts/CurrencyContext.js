import React, { createContext, useContext, useState, useEffect } from 'react';
import { currencyAPI } from '../services/api';

const CurrencyContext = createContext();

export const useCurrency = () => {
  const context = useContext(CurrencyContext);
  if (!context) {
    throw new Error('useCurrency must be used within a CurrencyProvider');
  }
  return context;
};

export const CurrencyProvider = ({ children }) => {
  const [currencies, setCurrencies] = useState([]);
  const [defaultCurrency, setDefaultCurrency] = useState(null);
  const [selectedCurrency, setSelectedCurrency] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCurrencies();
  }, []);

  useEffect(() => {
    if (currencies.length > 0) {
      const defaultCurr = currencies.find(c => c.is_default);
      setDefaultCurrency(defaultCurr);

      const saved = localStorage.getItem('selectedCurrency');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          const found = currencies.find(c => c.code === parsed.code);
          setSelectedCurrency(found || defaultCurr);
        } catch {
          setSelectedCurrency(defaultCurr);
        }
      } else {
        setSelectedCurrency(defaultCurr);
      }
    }
  }, [currencies]);

  const fetchCurrencies = async () => {
    try {
      const response = await currencyAPI.getCurrencies();
      const activeCurrencies = response.data.currencies.filter(c => c.is_active);
      setCurrencies(activeCurrencies);
    } catch (error) {
      console.error('Failed to fetch currencies:', error);
    } finally {
      setLoading(false);
    }
  };

  const selectCurrency = (currency) => {
    setSelectedCurrency(currency);
    // Store in localStorage for persistence
    localStorage.setItem('selectedCurrency', JSON.stringify(currency));
  };

  const formatPrice = (price, currency = selectedCurrency) => {
    // Ensure price is a valid number
    const numPrice = parseFloat(price);
    if (isNaN(numPrice)) return '$0.00';
    
    if (!currency) return `$${numPrice.toFixed(2)}`;
    
    const convertedPrice = convertPrice(numPrice, defaultCurrency?.code, currency.code);
    return `${currency.symbol}${convertedPrice.toFixed(2)}`;
  };

  const convertPrice = (amount, fromCurrencyCode, toCurrencyCode) => {
    if (!fromCurrencyCode || !toCurrencyCode || fromCurrencyCode === toCurrencyCode) {
      return amount;
    }

    const fromCurrency = currencies.find(c => c.code === fromCurrencyCode);
    const toCurrency = currencies.find(c => c.code === toCurrencyCode);
    
    if (!fromCurrency || !toCurrency) {
      return amount;
    }
    
    // Convert to base currency (USD) then to target currency
    const basePrice = amount / fromCurrency.exchange_rate;
    return basePrice * toCurrency.exchange_rate;
  };

  const value = {
    currencies,
    defaultCurrency,
    selectedCurrency,
    loading,
    selectCurrency,
    formatPrice,
    convertPrice,
    refreshCurrencies: fetchCurrencies
  };

  return (
    <CurrencyContext.Provider value={value}>
      {children}
    </CurrencyContext.Provider>
  );
};
