const app = require('../app');
const connectDB = require('../config/db');

module.exports = async function handler(req, res) {
  try {
    if (!process.env.JWT_SECRET) {
      return res.status(500).json({ error: 'Server configuration error.' });
    }

    await connectDB();
    return app(req, res);
  } catch (error) {
    console.error('Request initialization failed:', error.message);
    return res.status(503).json({ error: 'Service temporarily unavailable.' });
  }
};
