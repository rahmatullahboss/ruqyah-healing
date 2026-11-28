import { drizzle } from 'drizzle-orm/d1';

// Explicit D1 binding; no fallback to an unrelated or empty database.
export function createD1Db(binding) {
  if (!binding || typeof binding.prepare !== 'function' || typeof binding.batch !== 'function') {
    throw new Error('D1 DB binding is not configured');
  }
  // All runtime consumers use explicit select/insert/update/delete builders.
  // Avoid reconstructing the 22-table relational schema on every request.
  return drizzle(binding);
}
