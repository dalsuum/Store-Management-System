module.exports = (sequelize, DataTypes) => {
  const Product = sequelize.define('Product', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    name: {
      type: DataTypes.STRING(200),
      allowNull: false
    },
    description: {
      type: DataTypes.TEXT
    },
    category_id: {
      type: DataTypes.INTEGER,
      references: {
        model: 'categories',
        key: 'id'
      }
    },
    sku: {
      type: DataTypes.STRING(50),
      unique: true
    },
    barcode: {
      type: DataTypes.STRING(50)
    },
    image_url: {
      type: DataTypes.STRING(255)
    },
    pricing_type: {
      type: DataTypes.ENUM('per_kg', 'per_unit'),
      allowNull: false
    },
    price_per_kg: {
      type: DataTypes.DECIMAL(10, 2),
      validate: {
        min: 0
      }
    },
    price_per_unit: {
      type: DataTypes.DECIMAL(10, 2),
      validate: {
        min: 0
      }
    },
    stock_quantity: {
      type: DataTypes.DECIMAL(10, 3),
      defaultValue: 0
    },
    stock_weight: {
      type: DataTypes.DECIMAL(10, 3),
      defaultValue: 0
    },
    calories_per_100g: {
      type: DataTypes.DECIMAL(8, 2),
      defaultValue: 0
    },
    calories_per_unit: {
      type: DataTypes.DECIMAL(8, 2),
      defaultValue: 0
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true
    }
  }, {
    tableName: 'products',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    hooks: {
      beforeValidate: (product) => {
        // Generate SKU if not provided
        if (!product.sku) {
          product.sku = generateSKU(product.name);
        }
      }
    }
  });

  // Instance methods
  Product.prototype.calculatePrice = function(quantity, weight) {
    if (this.pricing_type === 'per_kg') {
      return weight * this.price_per_kg;
    } else {
      return quantity * this.price_per_unit;
    }
  };

  Product.prototype.calculateCalories = function(quantity, weight) {
    if (this.pricing_type === 'per_kg') {
      return (weight * 1000) * (this.calories_per_100g / 100);
    } else {
      return quantity * this.calories_per_unit;
    }
  };

  Product.prototype.checkStock = function(quantity, weight) {
    if (this.pricing_type === 'per_kg') {
      return this.stock_weight >= weight;
    } else {
      return this.stock_quantity >= quantity;
    }
  };

  return Product;
};

function generateSKU(name) {
  const prefix = 'PRD';
  const nameCode = name.toUpperCase().replace(/[^A-Z]/g, '').substring(0, 3) || 'XXX';
  const timestamp = Date.now().toString().slice(-6);
  const random = Math.floor(Math.random() * 9000 + 1000).toString();
  return `${prefix}${nameCode}${timestamp}${random}`;
}
