import { syncPull } from '../lib/handlers.js';
import { deps } from '../lib/deps.js';

export default (req) => syncPull(req, deps());
export const config = { path: '/api/sync-pull' };
