const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Title is required'],
    trim: true,
    maxlength: 120
  },
  description: {
    type: String,
    required: [true, 'Description is required'],
    trim: true,
    maxlength: 1000
  },
  category: {
    type: String,
    required: [true, 'Category is required'],
    trim: true,
    maxlength: 60
  },
  type: {
    type: String,
    enum: ['LOST', 'FOUND'],
    required: [true, 'Type must be LOST or FOUND']
  },
  location: {
    type: String,
    required: [true, 'Location is required'],
    trim: true,
    maxlength: 150
  },
  date: {
    type: Date,
    required: [true, 'Date is required']
  },
  imageUrl: {
    type: String,
    trim: true,
    default: ''
  },
  status: {
    type: String,
    enum: ['ACTIVE', 'CLAIMED', 'RESOLVED'],
    default: 'ACTIVE'
  },
  reportedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Item', itemSchema);
