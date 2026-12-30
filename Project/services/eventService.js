const EventEmitter = require('events');
const fs = require('fs');
const path = require('path');

const logsDir = path.join(__dirname, '..', 'logs');
const logFilePath = path.join(logsDir, 'activity.log');

function ensureLogDirectory() {
  if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
  }
}

function logActivity(action, details) {
  ensureLogDirectory();
  const timestamp = new Date().toISOString();
  const sanitized = String(details).replace(/[\r\n]+/g, ' ').trim();
  const line = `[${timestamp}] [${action}] ${sanitized}\n`;

  fs.appendFile(logFilePath, line, 'utf8', (err) => {
    if (err) {
      console.error('Failed to write activity log:', err.message);
    }
  });
}

const locusEmitter = new EventEmitter();

locusEmitter.on('itemCreated', ({ item, userEmail }) => {
  const details = `${item.type} item "${item.title}" (ID: ${item._id}) reported by ${userEmail}`;
  console.log(`[EVENT] New item reported: ${details}`);
  logActivity('ITEM_CREATED', details);
});

locusEmitter.on('itemDeleted', ({ itemId, title, userEmail }) => {
  const details = `Item "${title}" (ID: ${itemId}) deleted by ${userEmail}`;
  console.log(`[EVENT] Item deleted: ${details}`);
  logActivity('ITEM_DELETED', details);
});

locusEmitter.on('claimSubmitted', ({ claimId, itemTitle, itemId, claimantEmail }) => {
  const details = `Claim (ID: ${claimId}) submitted for "${itemTitle}" (Item ID: ${itemId}) by ${claimantEmail}`;
  console.log(`[EVENT] Claim submitted: ${details}`);
  logActivity('CLAIM_SUBMITTED', details);
});

locusEmitter.on('claimApproved', ({ claimId, itemTitle, itemId, ownerEmail }) => {
  const details = `Claim (ID: ${claimId}) approved for "${itemTitle}" (Item ID: ${itemId}) by ${ownerEmail}`;
  console.log(`[EVENT] Claim approved: ${details}`);
  logActivity('CLAIM_APPROVED', details);
});

locusEmitter.on('claimRejected', ({ claimId, itemTitle, itemId, ownerEmail }) => {
  const details = `Claim (ID: ${claimId}) rejected for "${itemTitle}" (Item ID: ${itemId}) by ${ownerEmail}`;
  console.log(`[EVENT] Claim rejected: ${details}`);
  logActivity('CLAIM_REJECTED', details);
});

locusEmitter.on('itemResolved', ({ item, userEmail }) => {
  const details = `Item "${item.title}" (ID: ${item._id}) marked as RESOLVED by ${userEmail}`;
  console.log(`[EVENT] Item resolved: ${details}`);
  logActivity('ITEM_RESOLVED', details);
});

// Initialize directory on module load
ensureLogDirectory();

module.exports = { locusEmitter, logActivity, logFilePath };
