const mongoose = require('mongoose');

const claimSchema = new mongoose.Schema({
  item: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Item',
    required: true
  },
  claimant: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  message: {
    type: String,
    required: [true, 'Claim message is required'],
    trim: true,
    maxlength: 800
  },
  status: {
    type: String,
    enum: ['PENDING', 'APPROVED', 'REJECTED'],
    default: 'PENDING'
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Prevent multiple approved claims for the same item at the database level
claimSchema.index(
  { item: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'APPROVED' }
  }
);

module.exports = mongoose.model('Claim', claimSchema);
