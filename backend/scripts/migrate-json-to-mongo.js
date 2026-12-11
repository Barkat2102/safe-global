// One-time import of the OLD json file into MongoDB.
//   node scripts/migrate-json-to-mongo.js --dry-run
//   node scripts/migrate-json-to-mongo.js
//   node scripts/migrate-json-to-mongo.js --with-settings   (also overwrite settings/packages)
import fs from 'node:fs';
import mongoose from 'mongoose';
import { config } from '../src/config/env.js';
import { collections, Settings, Package } from '../src/models/index.js';

const args = process.argv.slice(2);
const flag = (n) => args.includes(`--${n}`);
const fileArg = args.indexOf('--file');
const file = fileArg >= 0 ? args[fileArg + 1] : config.dataFile;
const dry = flag('dry-run');

if (!config.mongoUri) { console.error('MONGO_URI is empty in backend/.env'); process.exit(1); }
if (!fs.existsSync(file)) { console.error(`JSON file not found: ${file}`); process.exit(1); }
const data = JSON.parse(fs.readFileSync(file, 'utf8'));

const SETS = [['users', 'id'], ['stakes', 'id'], ['ledger', 'id'], ['deposits', 'id'], ['withdrawals', 'id'], ['audit', 'id'], ['jobs', 'key']];

await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 });
console.log(`[migrate] connected to MongoDB db "${mongoose.connection.name}"${dry ? '  (DRY RUN - nothing is written)' : ''}`);
let failed = false;
for (const [name, idf] of SETS) {
  const rows = Array.isArray(data[name]) ? data[name].filter((r) => r && r[idf] != null) : [];
  const Model = collections[name];
  const before = await Model.countDocuments();
  if (!dry && rows.length) {
    try {
      await Model.bulkWrite(rows.map((row) => ({ replaceOne: { filter: { [idf]: row[idf] }, replacement: row, upsert: true } })), { ordered: false });
    } catch (e) { failed = true; console.error(`[migrate] ${name} FAILED: ${e.message}`); continue; }
  }
  const after = dry ? before : await Model.countDocuments();
  console.log(`[migrate] ${name.padEnd(12)} file: ${String(rows.length).padStart(5)}   mongo before: ${String(before).padStart(5)}   after: ${String(after).padStart(5)}`);
}
if (flag('with-settings') && data.settings) {
  if (!dry) {
    await Settings.replaceOne({ _id: 'settings' }, { ...data.settings, _id: 'settings' }, { upsert: true });
    const pk = data.settings.packages || [];
    if (pk.length) await Package.bulkWrite(pk.map((p) => ({ replaceOne: { filter: { id: p.id }, replacement: p, upsert: true } })), { ordered: false });
  }
  console.log('[migrate] settings + packages copied from file');
} else console.log('[migrate] settings kept as they are in MongoDB (use --with-settings to overwrite from the file)');
await mongoose.disconnect();
console.log(failed ? '[migrate] finished WITH ERRORS - see above' : '[migrate] done. You can now delete backend/data/*.json');
process.exit(failed ? 1 : 0);