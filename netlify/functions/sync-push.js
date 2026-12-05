import { syncPush } from '../lib/handlers.js';
import { deps } from '../lib/deps.js';

export default (req) => syncPush(req, deps());
export const config = { path: '/api/sync-push' };
