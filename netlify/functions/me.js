import { me } from '../lib/handlers.js';
import { deps } from '../lib/deps.js';

export default (req) => me(req, deps());
export const config = { path: '/api/me' };
