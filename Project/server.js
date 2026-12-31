require('dotenv').config();

const app = require('./app');
const connectDB = require('./config/db');

const PORT = process.env.PORT || 3000;

async function startServer() {
  if (!process.env.JWT_SECRET) {
    console.error('Startup failed: JWT_SECRET is not set in environment variables.');
    process.exit(1);
  }

  try {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`LOCUS server running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Startup failed: Could not connect to MongoDB.');
    console.error(err.message);
    process.exit(1);
  }
}

startServer();
