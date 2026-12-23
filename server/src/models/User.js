import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    verified: { type: Boolean, default: false },
    verifyTokenHash: { type: String },
    verifyExpires: { type: Date },
    resetTokenHash: { type: String },
    resetExpires: { type: Date },
    passwordChangedAt: { type: Date },
  },
  { timestamps: true },
);

export default mongoose.model('User', userSchema);
