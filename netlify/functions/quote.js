import { quote } from '../lib/handlers.js';
import { deps } from '../lib/deps.js';

export default (req) => quote(req, deps());
export const config = { path: '/api/quote' };
