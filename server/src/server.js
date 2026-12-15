require('dotenv').config();

if (!process.env.JWT_SECRET?.trim()) {
  console.error('JWT_SECRET is required to start the API');
  process.exit(1);
}
const app = require('./app');
const connectDB = require('./config/database');

const PORT = process.env.PORT || 5000;

// Connect to database then start server
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
});