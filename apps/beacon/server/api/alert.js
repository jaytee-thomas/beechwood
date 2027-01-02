import { alert } from '../lib/server.js';
export const POST = (request) => alert(request, process.env);
