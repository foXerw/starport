import { z } from 'zod';
export const service = z.object({
  name: z.string().min(1).max(100),
  host: z
    .string()
    .max(253)
    .regex(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i),
  status: z.enum(['running', 'stopped']),
  version: z
    .string()
    .regex(/^[a-f0-9]{7,40}$/i)
    .nullable(),
  update: z.boolean(),
  failed: z.boolean(),
});
export const report = z.object({ generated: z.number().int(), services: z.array(service).max(1000) });
export type Service = z.infer<typeof service>;
export type Report = z.infer<typeof report>;
