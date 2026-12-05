import { register } from '../lib/handlers.js';
import { deps } from '../lib/deps.js';

export default (req) => register(req, deps());
export const config = { path: '/api/register' };
