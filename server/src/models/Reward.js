import mongoose from 'mongoose';

// One row per returned item. The unique index on `item` is what makes sure an
// item can only ever award points once, even if two requests arrive together.
const rewardSchema = new mongoose.Schema(
  {
    item: { type: mongoose.Schema.Types.ObjectId, ref: 'Item', required: true, unique: true },
    finder: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    points: { type: Number, required: true },
  },
  { timestamps: true },
);

export default mongoose.model('Reward', rewardSchema);
