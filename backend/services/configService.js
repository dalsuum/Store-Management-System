const { SystemConfig } = require('../models');

/**
 * Configuration Service - Handles system configuration
 * Separates business logic from database operations
 */
class ConfigService {
  /**
   * Get all system settings
   * @returns {Promise<Object>} System settings
   */
  static async getSystemSettings() {
    try {
      const configs = await SystemConfig.findAll();

      const settings = {};
      configs.forEach(config => {
        const defaultConfig = this.getDefaultConfig();
        const inferredType = config.config_type
          || (typeof defaultConfig[config.config_key] === 'boolean' ? 'boolean'
            : typeof defaultConfig[config.config_key] === 'number' ? 'number'
            : 'string');

        let parsedValue = config.config_value;
        switch (inferredType) {
          case 'number':
            parsedValue = parseFloat(config.config_value);
            break;
          case 'boolean':
            parsedValue = config.config_value === 'true';
            break;
          case 'json':
            try { parsedValue = JSON.parse(config.config_value); } catch (e) {}
            break;
        }

        settings[config.config_key] = {
          value: parsedValue,
          type: inferredType,
          description: config.description,
          is_editable: config.is_editable !== false
        };
      });

      return settings;
    } catch (error) {
      throw new Error(`Failed to get system settings: ${error.message}`);
    }
  }

  /**
   * Get specific system setting
   * @param {string} key - Configuration key
   * @returns {Promise<any>} Configuration value
   */
  static async getSetting(key) {
    try {
      const config = await SystemConfig.findOne({
        where: { config_key: key }
      });

      if (!config) {
        throw new Error(`Configuration key '${key}' not found`);
      }

      const defaultConfig = this.getDefaultConfig();
      const inferredType = config.config_type
        || (typeof defaultConfig[config.config_key] === 'boolean' ? 'boolean'
          : typeof defaultConfig[config.config_key] === 'number' ? 'number'
          : 'string');

      let parsedValue = config.config_value;
      switch (inferredType) {
        case 'number':
          parsedValue = parseFloat(config.config_value);
          break;
        case 'boolean':
          parsedValue = config.config_value === 'true';
          break;
        case 'json':
          try { parsedValue = JSON.parse(config.config_value); } catch (e) {}
          break;
      }

      return {
        key: config.config_key,
        value: parsedValue,
        type: inferredType,
        description: config.description,
        is_editable: config.is_editable !== false
      };
    } catch (error) {
      throw new Error(`Failed to get setting '${key}': ${error.message}`);
    }
  }

  /**
   * Update system settings
   * @param {Object} configData - Configuration data to update
   * @returns {Promise<Object>} Updated settings
   */
  static async updateSystemSettings(configData) {
    try {
      const updatedSettings = {};
      const errors = [];

      // Update each configuration
      for (const [key, data] of Object.entries(configData)) {
        try {
          const config = await SystemConfig.findOne({
            where: { config_key: key }
          });

          if (!config) {
            errors.push(`Configuration key '${key}' not found`);
            continue;
          }

          if (config.is_editable === false) {
            errors.push(`Configuration key '${key}' is not editable`);
            continue;
          }

          // Validate and convert value based on type
          let validatedValue = data.value;
          const defaultConfig = this.getDefaultConfig();
          const configType = config.config_type
            || (typeof defaultConfig[key] === 'boolean' ? 'boolean'
              : typeof defaultConfig[key] === 'number' ? 'number'
              : 'string');

          switch (configType) {
            case 'number':
              validatedValue = parseFloat(data.value);
              if (isNaN(validatedValue)) {
                errors.push(`Invalid number value for '${key}'`);
                continue;
              }
              break;
            case 'boolean':
              validatedValue = data.value === true || data.value === 'true';
              break;
            case 'json':
              try {
                validatedValue = JSON.stringify(data.value);
              } catch (e) {
                errors.push(`Invalid JSON value for '${key}'`);
                continue;
              }
              break;
            default:
              validatedValue = String(data.value);
          }

          // Update the configuration
          await config.update({
            config_value: configType === 'json' ? validatedValue : String(validatedValue)
          });

          updatedSettings[key] = {
            value: configType === 'json' ? JSON.parse(validatedValue) : validatedValue,
            type: config.config_type,
            description: config.description
          };

        } catch (error) {
          errors.push(`Failed to update '${key}': ${error.message}`);
        }
      }

      if (errors.length > 0) {
        throw new Error(`Some updates failed: ${errors.join(', ')}`);
      }

      return {
        success: true,
        updated_settings: updatedSettings,
        message: `Successfully updated ${Object.keys(updatedSettings).length} settings`
      };
    } catch (error) {
      throw new Error(`Failed to update system settings: ${error.message}`);
    }
  }

  /**
   * Update a single system setting
   * @param {string} key - Configuration key
   * @param {any} value - New value
   * @returns {Promise<Object>} Updated setting
   */
  static async updateSetting(key, value) {
    try {
      const defaultConfig = this.getDefaultConfig();
      const inferredType = typeof defaultConfig[key] === 'boolean' ? 'boolean'
        : typeof defaultConfig[key] === 'number' ? 'number'
        : 'string';

      // Validate and convert value
      let validatedValue = value;
      const configType = inferredType;

      switch (configType) {
        case 'number':
          validatedValue = parseFloat(value);
          if (isNaN(validatedValue)) {
            throw new Error(`Invalid number value for '${key}'`);
          }
          break;
        case 'boolean':
          validatedValue = value === true || value === 'true';
          break;
        default:
          validatedValue = String(value);
      }

      const [config] = await SystemConfig.findOrCreate({
        where: { config_key: key },
        defaults: {
          config_key: key,
          config_value: String(validatedValue),
          config_type: configType,
          description: this.getConfigDescription(key),
          is_editable: true
        }
      });

      if (config.is_editable === false) {
        throw new Error(`Configuration key '${key}' is not editable`);
      }

      await config.update({
        config_value: String(validatedValue)
      });

      return {
        key: config.config_key,
        value: validatedValue,
        type: configType,
        description: config.description,
        updated_at: config.updated_at
      };
    } catch (error) {
      throw new Error(`Failed to update setting '${key}': ${error.message}`);
    }
  }

  /**
   * Get default configuration values
   * @returns {Object} Default configuration
   */
  static getDefaultConfig() {
    return {
      store_name: 'Retail ERP Store',
      currency: 'USD',
      tax_rate: 0.08,
      receipt_header: 'Thank you for shopping!',
      receipt_footer: 'Please come again!',
      low_stock_threshold: 5,
      auto_backup: true,
      email_notifications: true,
      session_timeout: 24,
      password_min_length: 6,
      require_2fa: false,
      guest_checkout_mode: 'registered'
    };
  }

  /**
   * Initialize default system configuration
   * @returns {Promise<Object>} Initialized configuration
   */
  static async initializeDefaultConfig() {
    try {
      const defaultConfig = this.getDefaultConfig();
      const results = {};

      for (const [key, value] of Object.entries(defaultConfig)) {
        const [config, created] = await SystemConfig.findOrCreate({
          where: { config_key: key },
          defaults: {
            config_key: key,
            config_value: String(value),
            config_type: typeof value === 'boolean' ? 'boolean' : typeof value === 'number' ? 'number' : 'string',
            description: this.getConfigDescription(key),
            is_editable: true
          }
        });

        results[key] = {
          created,
          value: config.config_value,
          type: config.config_type
        };
      }

      return {
        success: true,
        initialized_config: results,
        message: `Initialized ${Object.keys(results).length} configuration settings`
      };
    } catch (error) {
      throw new Error(`Failed to initialize default config: ${error.message}`);
    }
  }

  /**
   * Get configuration description
   * @param {string} key - Configuration key
   * @returns {string} Description
   */
  static getConfigDescription(key) {
    const descriptions = {
      store_name: 'Store name for receipts and display',
      currency: 'Currency symbol for pricing',
      tax_rate: 'Tax rate as decimal (e.g., 0.08 for 8%)',
      receipt_header: 'Header text for receipts',
      receipt_footer: 'Footer text for receipts',
      low_stock_threshold: 'Alert when stock falls below this quantity',
      auto_backup: 'Backup database automatically',
      email_notifications: 'Receive system alerts via email',
      session_timeout: 'Auto-logout after period of inactivity (hours)',
      password_min_length: 'Minimum password length for users',
      require_2fa: 'Force two-factor authentication for all users',
      guest_checkout_mode: "Guest checkout behaviour: 'registered' requires a registered name/staff ID, 'login' redirects to login"
    };

    return descriptions[key] || 'System configuration setting';
  }

  /**
   * Validate configuration data
   * @param {Object} configData - Configuration data to validate
   * @returns {Object} Validation result
   */
  static validateConfigData(configData) {
    const errors = [];
    const warnings = [];

    for (const [key, data] of Object.entries(configData)) {
      // Validate required fields
      if (data.value === undefined || data.value === null) {
        errors.push(`Value for '${key}' is required`);
        continue;
      }

      // Validate specific configurations
      switch (key) {
        case 'tax_rate':
          const taxRate = parseFloat(data.value);
          if (taxRate < 0 || taxRate > 1) {
            errors.push(`Tax rate must be between 0 and 1 (got ${taxRate})`);
          }
          break;
        case 'session_timeout':
          const timeout = parseInt(data.value);
          if (timeout < 1 || timeout > 168) {
            warnings.push(`Session timeout should be between 1 and 168 hours (got ${timeout})`);
          }
          break;
        case 'password_min_length':
          const minLength = parseInt(data.value);
          if (minLength < 4 || minLength > 20) {
            warnings.push(`Password length should be between 4 and 20 characters (got ${minLength})`);
          }
          break;
        case 'low_stock_threshold':
          const threshold = parseInt(data.value);
          if (threshold < 1) {
            errors.push(`Low stock threshold must be at least 1 (got ${threshold})`);
          }
          break;
        case 'guest_checkout_mode':
          if (!['registered', 'login'].includes(String(data.value))) {
            errors.push(`guest_checkout_mode must be 'registered' or 'login'`);
          }
          break;
      }
    }

    return {
      is_valid: errors.length === 0,
      errors,
      warnings
    };
  }
}

module.exports = ConfigService;
