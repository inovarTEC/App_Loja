import { confirmEmail } from '../lib/handlers.js';
import { deps } from '../lib/deps.js';

export default (req) => confirmEmail(req, deps());
export const config = { path: '/api/confirm-email' };
