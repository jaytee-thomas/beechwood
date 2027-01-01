import { status } from '../lib/server.js';
export const POST = (request) => status(request, process.env);
