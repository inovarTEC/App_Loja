import { forgotPassword } from '../lib/handlers.js';
import { deps } from '../lib/deps.js';

export default (req) => forgotPassword(req, deps());
export const config = { path: '/api/forgot-password' };
