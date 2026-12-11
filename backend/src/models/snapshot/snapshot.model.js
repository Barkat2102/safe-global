import mongoose from 'mongoose';
import { Schema } from '../_base.js';

// Collection: snapshots (only used to migrate very old MongoDB data)
export const LegacySnapshot = mongoose.models.Snapshot || mongoose.model(
  'Snapshot',
  new Schema({ _id: String, data: Schema.Types.Mixed }, { collection: 'snapshots', versionKey: false, minimize: false }),
);