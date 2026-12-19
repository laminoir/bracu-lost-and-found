import mongoose from 'mongoose';
import { CATEGORIES, ITEM_TYPES } from '../validators.js';

const itemSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ITEM_TYPES, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    category: { type: String, enum: CATEGORIES, required: true },
    location: { type: String, required: true, trim: true },
    date: { type: Date, default: Date.now },
    // For found items: a question only the real owner could answer.
    verificationQuestion: { type: String, trim: true, maxlength: 200 },
    // For lost items: what the owner says they will give the finder.
    reward: { type: String, trim: true, maxlength: 200 },
    // Found items only: how long, and where, the owner can claim from the finder.
    claimBy: { type: Date },
    claimPlace: { type: String, trim: true, maxlength: 120 },
    // Set when the finder gives an unclaimed item to the official desk.
    handedOverAt: { type: Date },
    // Contact and collection details. Only sent by /contact.
    phone: { type: String, trim: true, maxlength: 20 },
    social: { type: String, trim: true, maxlength: 250 },
    pickup: { type: String, trim: true, maxlength: 300 },
    status: { type: String, enum: ['open', 'resolved'], default: 'open' },
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

itemSchema.index({ title: 'text', description: 'text', location: 'text' });

export default mongoose.model('Item', itemSchema);
