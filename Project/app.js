const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const { graphqlHTTP } = require('express-graphql');

const authRoutes = require('./routes/authRoutes');
const itemRoutes = require('./routes/itemRoutes');
const claimRoutes = require('./routes/claimRoutes');
const { schema, rootValue } = require('./graphql/schema');
const { protect } = require('./middleware/auth');
const Item = require('./models/Item');
const Claim = require('./models/Claim');

require('./services/eventService');

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/health', (req, res) => {
  const dbStates = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  res.status(200).json({
    status: 'ok',
    database: dbStates[mongoose.connection.readyState] || 'unknown',
    timestamp: new Date().toISOString()
  });
});

app.get('/api/info', (req, res) => {
  res.status(200).json({
    name: 'LOCUS',
    description: 'Campus Lost & Found Platform',
    server: 'Node.js / Express',
    nodeVersion: process.version,
    supportedApis: ['REST', 'GraphQL'],
    graphqlEndpoint: '/graphql'
  });
});

app.get('/api/dashboard', protect, async (req, res, next) => {
  try {
    const [activeLost, activeFound, resolved, myItems] = await Promise.all([
      Item.countDocuments({ type: 'LOST', status: 'ACTIVE' }),
      Item.countDocuments({ type: 'FOUND', status: 'ACTIVE' }),
      Item.countDocuments({ status: 'RESOLVED' }),
      Item.find({ reportedBy: req.user._id }).select('_id')
    ]);

    const myItemIds = myItems.map((item) => item._id);
    const pendingClaimsReceived = await Claim.countDocuments({
      item: { $in: myItemIds },
      status: 'PENDING'
    });

    res.status(200).json({
      stats: {
        activeLost,
        activeFound,
        resolved,
        myListings: myItems.length,
        pendingClaimsReceived
      }
    });
  } catch (err) {
    next(err);
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/claims', claimRoutes);

app.use('/graphql', graphqlHTTP({
  schema,
  rootValue,
  graphiql: process.env.NODE_ENV !== 'production'
}));

app.use('/api', (req, res) => {
  res.status(404).json({ error: `API route not found: ${req.method} ${req.originalUrl}` });
});

app.use((err, req, res, next) => {
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ error: messages.join(' ') });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid identifier format.' });
  }

  if (err.code === 11000) {
    return res.status(409).json({ error: 'Duplicate record violates a unique constraint.' });
  }

  console.error('Server error:', err.message);
  return res.status(err.status || 500).json({
    error: err.status && err.status < 500 ? err.message : 'Internal server error.'
  });
});

module.exports = app;
