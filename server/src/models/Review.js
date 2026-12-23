import mongoose from 'mongoose';

// A student's rating of the app itself, never of another student. The unique
// index on `user` keeps it to one review each; sending again edits it.
const reviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    stars: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: '' },
    showPublicly: { type: Boolean, default: false },
    // Set by an admin to take an abusive comment off the home page.
    hidden: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export default mongoose.model('Review', reviewSchema);
