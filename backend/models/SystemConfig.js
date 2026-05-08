module.exports = (sequelize, DataTypes) => {
  const SystemConfig = sequelize.define('SystemConfig', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    config_key: {
      type: DataTypes.STRING(100),
      unique: true,
      allowNull: false
    },
    config_value: {
      type: DataTypes.TEXT
    },
    description: {
      type: DataTypes.TEXT
    }
  }, {
    tableName: 'system_config',
    timestamps: false
  });

  // Class methods
  SystemConfig.getValue = async function(key) {
    const config = await this.findOne({ where: { config_key: key } });
    return config ? config.config_value : null;
  };

  SystemConfig.setValue = async function(key, value, description = null) {
    const [config, created] = await this.findOrCreate({
      where: { config_key: key },
      defaults: { config_value: value, description }
    });
    
    if (!created) {
      config.config_value = value;
      if (description) config.description = description;
      await config.save();
    }
    
    return config;
  };

  return SystemConfig;
};
