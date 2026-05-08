// Test file to verify API connectivity
import axios from 'axios';

const testLoginAPI = async () => {
  try {
    console.log('Testing API connection...');
    const response = await axios.post('http://localhost:5000/api/auth/login', {
      user_id: 'ADMIN001',
      password: 'admin123'
    });
    console.log('✅ API Test Success:', response.data);
    return true;
  } catch (error) {
    console.error('❌ API Test Failed:', error.response?.data || error.message);
    return false;
  }
};

export default testLoginAPI;
