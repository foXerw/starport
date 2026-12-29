import { z } from 'zod';
const link = z
  .string()
  .url()
  .max(4096)
  .refine((v) => {
    try {
      const u = new URL(v);
      return /^https?:$/.test(u.protocol) && !u.password && !u.username && !/[\s\\]/.test(v);
    } catch {
      return false;
    }
  });
const payload = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('text'), text: z.string().min(1).max(65536) }),
  z.object({ kind: z.literal('image'), url: link, name: z.string().max(256) }),
  z.object({ kind: z.literal('link'), url: link }),
  z.object({
    kind: z.literal('file'),
    file: z.custom<File>((v) => typeof File !== 'undefined' && v instanceof File && v.size <= 5242880),
  }),
  z.object({ kind: z.literal('command'), action: z.string().regex(/^[a-z][a-z0-9.-]{0,63}$/) }),
]);
export const incoming = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ready') }),
  z.object({ type: z.literal('notify'), text: z.string().min(1).max(180) }),
  z.object({ type: z.literal('share'), payload }),
  z.object({ type: z.literal('pick-image') }),
  z.object({ type: z.literal('palette') }),
  z.object({ type: z.literal('suggest-theme'), accent: z.string().regex(/^#[a-f0-9]{6}$/i) }),
]);
export type Packet = z.infer<typeof incoming>;
