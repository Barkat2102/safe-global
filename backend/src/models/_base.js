import mongoose from 'mongoose';

export const { Schema } = mongoose;

// Sub-document (no own _id) with strict fields.
export const embedded = (definition) => new Schema(definition, { _id: false, id: false, strict: true });

// One place that builds every collection model, so all datasets behave the same way.
// strict:false keeps any extra field the app/seed scripts add (e.g. seed, demo, paymentCheck).
export const defineModel = (name, collection, definition, indexes = []) => {
  const schema = new Schema(definition, { collection, strict: false, versionKey: false, minimize: false });
  for (const index of indexes) schema.index(...index);
  return mongoose.models[name] || mongoose.model(name, schema);
};