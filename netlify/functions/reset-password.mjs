import { resetPassword } from '../lib/handlers.js';
import { deps } from '../lib/deps.js';

export default (req) => resetPassword(req, deps());
export const config = { path: '/api/reset-password' };
