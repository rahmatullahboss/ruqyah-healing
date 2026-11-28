import { drizzle } from 'drizzle-orm/d1';
import * as schema from './schema.d1.js';

// Explicit D1 binding; no fallback to an unrelated or empty database.
export function createD1Db(binding) {
  if (!binding || typeof binding.prepare !== 'function' || typeof binding.batch !== 'function') {
    throw new Error('D1 DB binding is not configured');
  }
  return drizzle(binding, { schema });
}
