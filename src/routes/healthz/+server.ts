import { scanState } from '#lib/server/scan.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = () => Response.json({ scannedAt: scanState().scannedAt });
