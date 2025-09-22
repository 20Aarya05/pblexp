const mongoose = require('mongoose');

const ProductSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true, trim: true },
  description: { type: String, trim: true },
  price: { type: Number, required: true, default: 0 },
  inventory: { type: Number, default: 0 },
  likesCount: { type: Number, default: 0 },
  bookingsCount: { type: Number, default: 0 },
  isAvailable: { type: Boolean, default: true },
  category: { type: String, trim: true },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Product', ProductSchema);
