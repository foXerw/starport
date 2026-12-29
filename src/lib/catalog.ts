import { z } from 'zod';

export const icons = [
  'orbit',
  'feather',
  'picture',
  'book',
  'leaf',
  'note',
  'palette',
  'camera',
  'tree',
  'terminal',
  'music',
  'cloud',
  'heart',
  'globe',
  'code',
  'game',
] as const;
export type IconName = (typeof icons)[number];

const id = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);
const url = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return (
        /^https?:\/\//i.test(value) && !parsed.username && !parsed.password && !/[\s\\]/.test(value)
      );
    } catch {
      return false;
    }
  }, '请填写有效的 HTTP 或 HTTPS 网址，不能包含账号密码');

const image = z
  .string()
  .max(100_000)
  .regex(/^data:image\/webp;base64,UklGR[A-Za-z0-9+/]+=*$/);
const app = z
  .object({
    id,
    name: z.string().trim().min(1).max(40),
    url,
    description: z.string().trim().max(100),
    category: id.nullable(),
    icon: z.union([z.enum(icons), image]),
    published: z.boolean(),
    // Catalogs saved before the workspace existed keep their original external links.
    openMode: z.enum(['external', 'workspace']).optional(),
    pinned: z.boolean().optional(),
    embedParams: z.string().trim().max(512).optional(),
    allowClipboard: z.boolean().optional(),
    keepAlive: z.boolean().optional(),
    bridge: z.boolean().optional(),
    private: z.boolean().optional(),
    members: z.array(z.string().trim().email().max(254).toLowerCase()).max(100).optional(),
  })
  .strict();
const category = z.object({ id, name: z.string().trim().min(1).max(18) }).strict();
export const catalogSchema = z
  .object({
    revision: z.number().int().nonnegative(),
    categories: z.array(category).max(50),
    apps: z.array(app).max(300),
  })
  .strict()
  .superRefine(({ apps, categories }, ctx) => {
    const ids = new Set(categories.map((c) => c.id));
    const names = new Set(categories.map((c) => c.name.toLowerCase()));
    if (
      ids.has('all') ||
      ids.has('none') ||
      ids.size !== categories.length ||
      names.size !== categories.length ||
      names.has('全部应用') ||
      names.has('未分类')
    ) {
      ctx.addIssue({ code: 'custom', message: '分类名称重复或已被占用' });
    }
    if (
      new Set(apps.map((a) => a.id)).size !== apps.length ||
      apps.some((a) => a.category && !ids.has(a.category))
    ) {
      ctx.addIssue({ code: 'custom', message: '应用标识或分类无效' });
    }
  });

export type Catalog = z.infer<typeof catalogSchema>;
export type App = Catalog['apps'][number];
export type Category = Catalog['categories'][number];

export function publishedCatalog(
  catalog: Catalog,
  viewer?: { admin: boolean; email?: string } | null,
): Catalog {
  const apps = catalog.apps
    .filter(
      (a) =>
        a.published &&
        (!a.private ||
          viewer?.admin ||
          (viewer?.email && (!a.members?.length || a.members.includes(viewer.email)))),
    )
    .map(({ members, ...app }) => app);
  return {
    revision: catalog.revision,
    apps,
    categories: catalog.categories.filter((c) => apps.some((a) => a.category === c.id)),
  };
}
