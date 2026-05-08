const { sequelize } = require('../models');
const { Currency } = require('../models');

async function seedCurrencies() {
  try {
    console.log('Starting currency seeding...');
    
    // Sync database (create tables if they don't exist)
    await sequelize.sync({ force: false });
    
    // Check if currencies already exist
    const existingCurrencies = await Currency.findAll();
    if (existingCurrencies.length > 0) {
      console.log(`Found ${existingCurrencies.length} existing currencies. Skipping seeding.`);
      return;
    }
    
    // Sample currencies
    const currencies = [
      {
        code: 'USD',
        name: 'US Dollar',
        symbol: '$',
        exchange_rate: 1.0,
        is_default: true,
        is_active: true
      },
      {
        code: 'EUR',
        name: 'Euro',
        symbol: '€',
        exchange_rate: 0.85,
        is_default: false,
        is_active: true
      },
      {
        code: 'GBP',
        name: 'British Pound',
        symbol: '£',
        exchange_rate: 0.73,
        is_default: false,
        is_active: true
      },
      {
        code: 'JPY',
        name: 'Japanese Yen',
        symbol: '¥',
        exchange_rate: 110.0,
        is_default: false,
        is_active: true
      },
      {
        code: 'CAD',
        name: 'Canadian Dollar',
        symbol: 'C$',
        exchange_rate: 1.25,
        is_default: false,
        is_active: true
      }
    ];
    
    // Insert currencies
    await Currency.bulkCreate(currencies);
    
    console.log(`Successfully seeded ${currencies.length} currencies`);
    
    // Verify insertion
    const insertedCurrencies = await Currency.findAll();
    console.log('Inserted currencies:');
    insertedCurrencies.forEach(currency => {
      console.log(`- ${currency.code}: ${currency.name} (${currency.symbol}) - Rate: ${currency.exchange_rate}`);
    });
    
  } catch (error) {
    console.error('Error seeding currencies:', error);
    throw error;
  } finally {
    await sequelize.close();
  }
}

// Run the seeding
if (require.main === module) {
  seedCurrencies()
    .then(() => {
      console.log('Currency seeding completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Currency seeding failed:', error);
      process.exit(1);
    });
}

module.exports = seedCurrencies;
