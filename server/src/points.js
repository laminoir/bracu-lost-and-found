import mongoose from 'mongoose';
import Reward from './models/Reward.js';

export const POINTS_PER_RETURN = 10;

// A user's total is always worked out from the reward rows, so there is no
// separate counter that could drift.
export async function pointsFor(userId) {
  const [row] = await Reward.aggregate([
    { $match: { finder: new mongoose.Types.ObjectId(String(userId)) } },
    { $group: { _id: null, total: { $sum: '$points' } } },
  ]);
  return row ? row.total : 0;
}
