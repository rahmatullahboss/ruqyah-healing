import { getPlatformProxy } from 'wrangler';
import { createDb } from '../src/db/client.js';

export async function withLocalD1(callback) {
  // Maintenance scripts are local-only. Production changes require the normal Admin UI.
  if (process.argv.includes('--remote')) throw new Error('Remote maintenance is not supported by this script');
  const persist = process.env.RUQYAH_LOCAL_D1_STATE ? { path: process.env.RUQYAH_LOCAL_D1_STATE } : true;
  const platform = await getPlatformProxy({ configPath: 'wrangler.jsonc', persist, remoteBindings: false });
  try {
    return await callback(createDb(platform.env.DB));
  } finally {
    await platform.dispose();
  }
}
