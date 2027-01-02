import { health } from '../lib/server.js';
export const GET = (request) => health(request, process.env);
