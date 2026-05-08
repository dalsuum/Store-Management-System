module.exports = (sequelize, DataTypes) => {
  const UserAnalytics = sequelize.define('UserAnalytics', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      }
    },
    product_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'products',
        key: 'id'
      }
    },
    purchase_count: {
      type: DataTypes.INTEGER,
      defaultValue: 1
    },
    total_quantity: {
      type: DataTypes.DECIMAL(10, 3),
      defaultValue: 0
    },
    total_weight_kg: {
      type: DataTypes.DECIMAL(10, 3),
      defaultValue: 0
    },
    total_spent: {
      type: DataTypes.DECIMAL(10, 2),
      defaultValue: 0
    },
    total_calories: {
      type: DataTypes.DECIMAL(10, 2),
      defaultValue: 0
    },
    last_purchase_date: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW
    },
    first_purchase_date: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW
    }
  }, {
    tableName: 'user_analytics',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: false,
    indexes: [
      {
        unique: true,
        fields: ['user_id', 'product_id']
      }
    ]
  });

  // Instance methods
  UserAnalytics.prototype.updatePurchase = async function(quantity, weight, price, calories) {
    this.purchase_count += 1;
    this.total_quantity += quantity;
    this.total_weight_kg += weight;
    this.total_spent += price;
    this.total_calories += calories;
    this.last_purchase_date = new Date();
    await this.save();
  };

  return UserAnalytics;
};
