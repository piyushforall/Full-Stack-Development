const express = require('express');
const Item = require('../models/Item');
const Claim = require('../models/Claim');
const { protect, isValidObjectId } = require('../middleware/auth');
const { locusEmitter } = require('../services/eventService');

const router = express.Router();

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isValidImageUrl(url) {
  if (!url) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function canManageItem(item, user) {
  return item.reportedBy.toString() === user._id.toString() || user.role === 'ADMIN';
}

// GET /api/items — Active listings with optional type, category, and search filters
router.get('/', async (req, res, next) => {
  try {
    const filter = { status: 'ACTIVE' };
    const { type, category, search } = req.query;

    if (typeof type === 'string' && type.trim()) {
      const normalizedType = type.trim().toUpperCase();
      if (!['LOST', 'FOUND'].includes(normalizedType)) {
        return res.status(400).json({ error: 'Type filter must be LOST or FOUND.' });
      }
      filter.type = normalizedType;
    } else if (type !== undefined && type !== '') {
      return res.status(400).json({ error: 'Type filter must be LOST or FOUND.' });
    }

    if (typeof category === 'string' && category.trim()) {
      filter.category = { $regex: `^${escapeRegex(category.trim())}$`, $options: 'i' };
    }

    if (typeof search === 'string' && search.trim()) {
      const safeSearch = escapeRegex(search.trim());
      filter.$or = [
        { title: { $regex: safeSearch, $options: 'i' } },
        { description: { $regex: safeSearch, $options: 'i' } }
      ];
    }

    const items = await Item.find(filter)
      .populate('reportedBy', 'name email studentId')
      .sort({ createdAt: -1 });

    return res.status(200).json({ count: items.length, items });
  } catch (err) {
    next(err);
  }
});

// GET /api/items/my — All listings created by the logged-in user
router.get('/my', protect, async (req, res, next) => {
  try {
    const items = await Item.find({ reportedBy: req.user._id })
      .populate('reportedBy', 'name email studentId')
      .sort({ createdAt: -1 });

    return res.status(200).json({ count: items.length, items });
  } catch (err) {
    next(err);
  }
});

// GET /api/items/:id — Single listing details
router.get('/:id', async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid item ID.' });
    }

    const item = await Item.findById(req.params.id).populate('reportedBy', 'name email studentId');
    if (!item) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    return res.status(200).json({ item });
  } catch (err) {
    next(err);
  }
});

// POST /api/items — Create a lost or found listing
router.post('/', protect, async (req, res, next) => {
  try {
    const { title, description, category, type, location, date, imageUrl } = req.body;

    if (
      typeof title !== 'string' ||
      typeof description !== 'string' ||
      typeof category !== 'string' ||
      typeof type !== 'string' ||
      typeof location !== 'string' ||
      !date
    ) {
      return res.status(400).json({
        error: 'Title, description, category, type, location, and date are required.'
      });
    }

    const normalizedType = type.trim().toUpperCase();
    if (!['LOST', 'FOUND'].includes(normalizedType)) {
      return res.status(400).json({ error: 'Type must be LOST or FOUND.' });
    }

    const parsedDate = new Date(date);
    if (Number.isNaN(parsedDate.getTime())) {
      return res.status(400).json({ error: 'Please provide a valid date.' });
    }

    if (imageUrl !== undefined && typeof imageUrl !== 'string') {
      return res.status(400).json({ error: 'imageUrl must be a valid http or https URL.' });
    }
    const cleanImageUrl = imageUrl ? imageUrl.trim() : '';
    if (!isValidImageUrl(cleanImageUrl)) {
      return res.status(400).json({ error: 'imageUrl must be a valid http or https URL.' });
    }

    const item = await Item.create({
      title: title.trim(),
      description: description.trim(),
      category: category.trim(),
      type: normalizedType,
      location: location.trim(),
      date: parsedDate,
      imageUrl: cleanImageUrl,
      status: 'ACTIVE',
      reportedBy: req.user._id
    });

    await item.populate('reportedBy', 'name email studentId');

    locusEmitter.emit('itemCreated', { item, userEmail: req.user.email });

    return res.status(201).json({
      message: 'Item reported successfully.',
      item
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/items/:id — Update a listing (owner or admin only)
router.put('/:id', protect, async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid item ID.' });
    }

    const item = await Item.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    if (!canManageItem(item, req.user)) {
      return res.status(403).json({ error: 'You are not authorized to update this item.' });
    }

    const { title, description, category, type, location, date, imageUrl } = req.body;

    if (title !== undefined) {
      if (typeof title !== 'string') return res.status(400).json({ error: 'Title must be a string.' });
      item.title = title.trim();
    }
    if (description !== undefined) {
      if (typeof description !== 'string') return res.status(400).json({ error: 'Description must be a string.' });
      item.description = description.trim();
    }
    if (category !== undefined) {
      if (typeof category !== 'string') return res.status(400).json({ error: 'Category must be a string.' });
      item.category = category.trim();
    }
    if (location !== undefined) {
      if (typeof location !== 'string') return res.status(400).json({ error: 'Location must be a string.' });
      item.location = location.trim();
    }

    if (type !== undefined) {
      if (typeof type !== 'string') {
        return res.status(400).json({ error: 'Type must be LOST or FOUND.' });
      }
      const normalizedType = type.trim().toUpperCase();
      if (!['LOST', 'FOUND'].includes(normalizedType)) {
        return res.status(400).json({ error: 'Type must be LOST or FOUND.' });
      }
      item.type = normalizedType;
    }

    if (date !== undefined) {
      const parsedDate = new Date(date);
      if (Number.isNaN(parsedDate.getTime())) {
        return res.status(400).json({ error: 'Please provide a valid date.' });
      }
      item.date = parsedDate;
    }

    if (imageUrl !== undefined) {
      if (typeof imageUrl !== 'string') {
        return res.status(400).json({ error: 'imageUrl must be a valid http or https URL.' });
      }
      const cleanImageUrl = imageUrl.trim();
      if (!isValidImageUrl(cleanImageUrl)) {
        return res.status(400).json({ error: 'imageUrl must be a valid http or https URL.' });
      }
      item.imageUrl = cleanImageUrl;
    }

    await item.save();
    await item.populate('reportedBy', 'name email studentId');

    return res.status(200).json({
      message: 'Item updated successfully.',
      item
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/items/:id — Delete a listing (owner or admin only)
router.delete('/:id', protect, async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid item ID.' });
    }

    const item = await Item.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    if (!canManageItem(item, req.user)) {
      return res.status(403).json({ error: 'You are not authorized to delete this item.' });
    }

    await Claim.deleteMany({ item: item._id });
    await item.deleteOne();

    locusEmitter.emit('itemDeleted', {
      itemId: item._id,
      title: item.title,
      userEmail: req.user.email
    });

    return res.status(200).json({ message: 'Item deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/items/:id/resolve — Mark an item as RESOLVED (owner or admin only)
router.patch('/:id/resolve', protect, async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid item ID.' });
    }

    const item = await Item.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    if (!canManageItem(item, req.user)) {
      return res.status(403).json({ error: 'You are not authorized to resolve this item.' });
    }

    if (item.status === 'RESOLVED') {
      return res.status(400).json({ error: 'Item is already marked as resolved.' });
    }

    item.status = 'RESOLVED';
    await item.save();
    await item.populate('reportedBy', 'name email studentId');

    locusEmitter.emit('itemResolved', { item, userEmail: req.user.email });

    return res.status(200).json({
      message: 'Item marked as resolved.',
      item
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
