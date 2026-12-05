import { webhook } from '../lib/handlers.js';
import { deps } from '../lib/deps.js';

export default (req) => webhook(req, deps());
export const config = { path: '/api/mp-webhook' };
