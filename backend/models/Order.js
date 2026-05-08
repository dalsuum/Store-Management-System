module.exports = (sequelize, DataTypes) => {
  const Order = sequelize.define('Order', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: 'users',
        key: 'id'
      }
    },
    guest_name: {
      type: DataTypes.STRING(100),
      allowNull: true
    },
    order_number: {
      type: DataTypes.STRING(50),
      unique: true,
      allowNull: false
    },
    total_amount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      validate: {
        min: 0
      }
    },
    total_calories: {
      type: DataTypes.DECIMAL(10, 2),
      defaultValue: 0
    },
    status: {
      type: DataTypes.ENUM('pending', 'completed', 'cancelled'),
      defaultValue: 'pending'
    },
    payment_method: {
      type: DataTypes.STRING(50)
    },
    notes: {
      type: DataTypes.TEXT
    },
    completed_at: {
      type: DataTypes.DATE
    }
  }, {
    tableName: 'orders',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: false,
    hooks: {
      beforeValidate: (order) => {
        if (!order.order_number) {
          order.order_number = generateOrderNumber();
        }
      }
    }
  });

  // Instance methods
  Order.prototype.complete = async function() {
    this.status = 'completed';
    this.completed_at = new Date();
    await this.save();
  };

  Order.prototype.cancel = async function() {
    this.status = 'cancelled';
    await this.save();
  };

  return Order;
};

function generateOrderNumber() {
  const prefix = 'ORD';
  const timestamp = Date.now().toString();
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  return `${prefix}${timestamp}${random}`;
}
