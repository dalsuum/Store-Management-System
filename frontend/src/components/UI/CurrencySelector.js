import React from 'react';
import { useCurrency } from '../../contexts/CurrencyContext';

const CurrencySelector = () => {
  const { currencies, selectedCurrency, selectCurrency, loading } = useCurrency();

  if (loading || currencies.length === 0) {
    return null;
  }

  return (
    <div className="relative">
      <select
        value={selectedCurrency?.code || ''}
        onChange={(e) => {
          const currency = currencies.find(c => c.code === e.target.value);
          if (currency) {
            selectCurrency(currency);
          }
        }}
        className="appearance-none bg-white border border-gray-300 rounded-md px-3 py-2 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
      >
        {currencies.map((currency) => (
          <option key={currency.code} value={currency.code}>
            {currency.symbol} {currency.code}
          </option>
        ))}
      </select>
      <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-700">
        <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
          <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/>
        </svg>
      </div>
    </div>
  );
};

export default CurrencySelector;
