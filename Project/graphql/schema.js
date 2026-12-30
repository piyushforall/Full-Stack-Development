const { buildSchema } = require('graphql');
const Item = require('../models/Item');
const Claim = require('../models/Claim');
const { isValidObjectId } = require('../middleware/auth');

const schema = buildSchema(`
  type User {
    id: ID!
    name: String!
    email: String!
    studentId: String!
  }

  type Item {
    id: ID!
    title: String!
    description: String!
    category: String!
    type: String!
    location: String!
    date: String!
    imageUrl: String
    status: String!
    reportedBy: User
    createdAt: String!
  }

  type Claim {
    id: ID!
    item: Item
    claimant: User
    message: String!
    status: String!
    createdAt: String!
  }

  type Query {
    items(type: String, category: String): [Item!]!
    item(id: ID!): Item
    claimsByItem(itemId: ID!): [Claim!]!
  }
`);

function formatUser(user) {
  if (!user) return null;
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    studentId: user.studentId
  };
}

function formatItem(item) {
  if (!item) return null;
  return {
    id: item._id.toString(),
    title: item.title,
    description: item.description,
    category: item.category,
    type: item.type,
    location: item.location,
    date: item.date ? new Date(item.date).toISOString() : '',
    imageUrl: item.imageUrl || '',
    status: item.status,
    reportedBy: formatUser(item.reportedBy),
    createdAt: item.createdAt ? new Date(item.createdAt).toISOString() : ''
  };
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const rootValue = {
  items: async ({ type, category }) => {
    const filter = {};
    if (type) {
      filter.type = String(type).toUpperCase();
    }
    if (category && String(category).trim()) {
      filter.category = { $regex: `^${escapeRegex(String(category).trim())}$`, $options: 'i' };
    }

    const docs = await Item.find(filter)
      .populate('reportedBy', 'name email studentId')
      .sort({ createdAt: -1 });

    return docs.map(formatItem);
  },

  item: async ({ id }) => {
    if (!isValidObjectId(id)) {
      throw new Error('Invalid item ID.');
    }

    const doc = await Item.findById(id).populate('reportedBy', 'name email studentId');
    return formatItem(doc);
  },

  claimsByItem: async ({ itemId }) => {
    if (!isValidObjectId(itemId)) {
      throw new Error('Invalid item ID.');
    }

    const docs = await Claim.find({ item: itemId })
      .populate({
        path: 'item',
        populate: { path: 'reportedBy', select: 'name email studentId' }
      })
      .populate('claimant', 'name email studentId')
      .sort({ createdAt: -1 });

    return docs.map((claim) => ({
      id: claim._id.toString(),
      item: formatItem(claim.item),
      claimant: formatUser(claim.claimant),
      message: claim.message,
      status: claim.status,
      createdAt: claim.createdAt ? new Date(claim.createdAt).toISOString() : ''
    }));
  }
};

module.exports = { schema, rootValue };
