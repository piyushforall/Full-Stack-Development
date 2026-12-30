const express = require('express');
const Claim = require('../models/Claim');
const Item = require('../models/Item');
const { protect, isValidObjectId } = require('../middleware/auth');
const { locusEmitter } = require('../services/eventService');

const router = express.Router();

// POST /api/claims — Submit an ownership claim for a found item
router.post('/', protect, async (req, res, next) => {
  try {
    const itemId = req.body.itemId || req.body.item;
    const { message } = req.body;

    if (typeof itemId !== 'string' || typeof message !== 'string' || !itemId.trim() || !message.trim()) {
      return res.status(400).json({ error: 'Item ID and claim message are required.' });
    }

    if (!isValidObjectId(itemId)) {
      return res.status(400).json({ error: 'Invalid item ID.' });
    }

    const item = await Item.findById(itemId);
    if (!item) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    if (item.type !== 'FOUND') {
      return res.status(400).json({ error: 'Ownership claims can only be submitted for FOUND items.' });
    }

    if (item.status === 'RESOLVED') {
      return res.status(400).json({ error: 'This item has already been resolved.' });
    }

    if (item.reportedBy.toString() === req.user._id.toString()) {
      return res.status(400).json({ error: 'You cannot submit a claim for your own listing.' });
    }

    const existingPending = await Claim.findOne({
      item: item._id,
      claimant: req.user._id,
      status: 'PENDING'
    });

    if (existingPending) {
      return res.status(409).json({ error: 'You already have a pending claim for this item.' });
    }

    const claim = await Claim.create({
      item: item._id,
      claimant: req.user._id,
      message: String(message).trim(),
      status: 'PENDING'
    });

    await claim.populate([
      { path: 'item', select: 'title type category status location date reportedBy' },
      { path: 'claimant', select: 'name email studentId' }
    ]);

    locusEmitter.emit('claimSubmitted', {
      claimId: claim._id,
      itemTitle: item.title,
      itemId: item._id,
      claimantEmail: req.user.email
    });

    return res.status(201).json({
      message: 'Claim submitted successfully.',
      claim
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/claims/my — Retrieve claims submitted by the logged-in user
router.get('/my', protect, async (req, res, next) => {
  try {
    const claims = await Claim.find({ claimant: req.user._id })
      .populate({
        path: 'item',
        select: 'title type category status location date imageUrl reportedBy',
        populate: { path: 'reportedBy', select: 'name email studentId' }
      })
      .sort({ createdAt: -1 });

    return res.status(200).json({ count: claims.length, claims });
  } catch (err) {
    next(err);
  }
});

// GET /api/claims/received — Retrieve claims received on the logged-in user's found listings
router.get('/received', protect, async (req, res, next) => {
  try {
    const myItems = await Item.find({ reportedBy: req.user._id }).select('_id');
    const itemIds = myItems.map((i) => i._id);

    const claims = await Claim.find({ item: { $in: itemIds } })
      .populate('item', 'title type category status location date')
      .populate('claimant', 'name email studentId')
      .sort({ createdAt: -1 });

    return res.status(200).json({ count: claims.length, claims });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/claims/:id — Approve or reject a claim (item owner or admin only)
router.patch('/:id', protect, async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid claim ID.' });
    }

    const { status } = req.body;
    const normalizedStatus = typeof status === 'string' ? status.trim().toUpperCase() : '';

    if (!['APPROVED', 'REJECTED'].includes(normalizedStatus)) {
      return res.status(400).json({ error: 'Status must be APPROVED or REJECTED.' });
    }

    const claim = await Claim.findById(req.params.id).populate('item');
    if (!claim || !claim.item) {
      return res.status(404).json({ error: 'Claim or associated item not found.' });
    }

    const item = claim.item;
    const isOwner = item.reportedBy.toString() === req.user._id.toString();
    if (!isOwner && req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Only the item owner can approve or reject claims.' });
    }

    if (claim.status !== 'PENDING') {
      return res.status(400).json({ error: `This claim has already been ${claim.status.toLowerCase()}.` });
    }

    if (normalizedStatus === 'APPROVED') {
      const existingApproved = await Claim.findOne({
        item: item._id,
        status: 'APPROVED'
      });

      if (existingApproved) {
        return res.status(409).json({ error: 'This item already has an approved claim.' });
      }

      if (item.status === 'RESOLVED') {
        return res.status(409).json({ error: 'This item is already resolved.' });
      }

      claim.status = 'APPROVED';
      await claim.save();

      // Reject any other pending claims for the same item
      await Claim.updateMany(
        { item: item._id, _id: { $ne: claim._id }, status: 'PENDING' },
        { $set: { status: 'REJECTED' } }
      );

      item.status = 'RESOLVED';
      await item.save();

      locusEmitter.emit('claimApproved', {
        claimId: claim._id,
        itemTitle: item.title,
        itemId: item._id,
        ownerEmail: req.user.email
      });

      locusEmitter.emit('itemResolved', {
        item,
        userEmail: req.user.email
      });
    } else {
      claim.status = 'REJECTED';
      await claim.save();

      locusEmitter.emit('claimRejected', {
        claimId: claim._id,
        itemTitle: item.title,
        itemId: item._id,
        ownerEmail: req.user.email
      });
    }

    await claim.populate([
      { path: 'item', select: 'title type category status location date' },
      { path: 'claimant', select: 'name email studentId' }
    ]);

    return res.status(200).json({
      message: `Claim ${normalizedStatus.toLowerCase()} successfully.`,
      claim
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'This item already has an approved claim.' });
    }
    next(err);
  }
});

module.exports = router;
