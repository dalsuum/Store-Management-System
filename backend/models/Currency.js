module.exports = (sequelize, DataTypes) => {
  const Currency = sequelize.define('Currency', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    code: {
      type: DataTypes.STRING(3),
      allowNull: false,
      unique: true,
      validate: {
        len: [3, 3],
        isUppercase: true
      }
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false
    },
    symbol: {
      type: DataTypes.STRING(5),
      allowNull: false
    },
    exchange_rate: {
      type: DataTypes.DECIMAL(10, 4),
      allowNull: false,
      defaultValue: 1.0,
      validate: {
        min: 0
      }
    },
    is_default: {
      type: DataTypes.BOOLEAN,
      defaultValue: false
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true
    }
  }, {
    tableName: 'currencies',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    hooks: {
      beforeSave: async (currency) => {
        // Ensure only one currency is set as default
        if (currency.is_default) {
          await Currency.update(
            { is_default: false },
            { where: { id: { [sequelize.Sequelize.Op.ne]: currency.id } } }
          );
        }
      }
    }
  });

  // Class methods
  Currency.getDefault = async function() {
    return await this.findOne({
      where: { is_default: true, is_active: true }
    });
  };

  Currency.getActive = async function() {
    return await this.findAll({
      where: { is_active: true },
      order: [['is_default', 'DESC'], ['name', 'ASC']]
    });
  };

  Currency.convertPrice = async function(price, fromCurrencyCode, toCurrencyCode) {
    const fromCurrency = await this.findOne({ where: { code: fromCurrencyCode, is_active: true } });
    const toCurrency = await this.findOne({ where: { code: toCurrencyCode, is_active: true } });
    
    if (!fromCurrency || !toCurrency) {
      throw new Error('Invalid currency codes');
    }
    
    // Convert to base currency (USD) then to target currency
    const basePrice = price / fromCurrency.exchange_rate;
    return basePrice * toCurrency.exchange_rate;
  };

  return Currency;
};
