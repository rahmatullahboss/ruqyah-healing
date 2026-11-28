import type { APIRoute } from 'astro';
import { env as workerEnv } from 'cloudflare:workers';
import { publicSettingsResponse } from '../../../lib/public-settings-response.js';

export const prerender = false;

export const GET: APIRoute = async () => publicSettingsResponse(workerEnv || process.env);
