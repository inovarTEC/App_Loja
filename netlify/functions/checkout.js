import { checkout } from '../lib/handlers.js';
import { deps } from '../lib/deps.js';

export default (req) => checkout(req, deps());
export const config = { path: '/api/checkout' };
