const express = require('express');
const { randomUUID } = require('node:crypto');
const cors = require('cors');
const allowedOrigins = require('./config/allowedOrigins');
const errorHandler = require('./middleware/errorHandler');
const authRoutes = require('./routes/authRoutes');
const sourceRoutes = require('./routes/sourceRoutes');
const storyRoutes = require('./routes/storyRoutes');
const claimRoutes = require('./routes/claimRoutes');
const claimReviewRoutes = require('./routes/claimReviewRoutes');
const articleRoutes = require('./routes/articleRoutes');
const followRoutes = require('./routes/followRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const operationsRoutes = require('./routes/operationsRoutes');

const app = express();

// Middleware
app.use((req, res, next) => {
  req.requestId = randomUUID();
  res.set('X-Request-ID', req.requestId);
  next();
});
app.use(cors({ origin: allowedOrigins(), exposedHeaders: ['X-Request-ID'] }));
app.use(express.json());

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString()
  });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/sources', sourceRoutes);
app.use('/api/stories', storyRoutes);
app.use('/api/claims', claimRoutes);
app.use('/api/claim-review', claimReviewRoutes);
app.use('/api/articles', articleRoutes);
app.use('/api/follows', followRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api', operationsRoutes);

// Unmatched routes use the same JSON error format.
app.use((req, res) => {
  res.status(404).json({ error: 'NotFoundError', message: 'Endpoint not found' });
});
app.use(errorHandler);

module.exports = app;