module.exports = (sequelize, DataTypes) => {
  const SalesReport = sequelize.define('SalesReport', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    report_type: {
      type: DataTypes.ENUM('daily', 'weekly', 'monthly'),
      allowNull: false
    },
    report_date: {
      type: DataTypes.DATEONLY,
      allowNull: false
    },
    total_orders: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    total_revenue: {
      type: DataTypes.DECIMAL(12, 2),
      defaultValue: 0
    },
    total_calories: {
      type: DataTypes.DECIMAL(12, 2),
      defaultValue: 0
    },
    top_products: {
      type: DataTypes.JSON
    }
  }, {
    tableName: 'sales_reports',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: false,
    indexes: [
      {
        unique: true,
        fields: ['report_type', 'report_date']
      }
    ]
  });

  return SalesReport;
};
