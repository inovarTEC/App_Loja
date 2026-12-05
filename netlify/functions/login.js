import { login } from '../lib/handlers.js';
import { deps } from '../lib/deps.js';

export default (req) => login(req, deps());
export const config = { path: '/api/login' };
