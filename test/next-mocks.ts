import { vi } from "vitest";

/** Stand-ins for the parts of Next.js that need a running server. Use with vi.mock(), see actions.test.ts. */
export const jar = new Map<string, string>();
export const requestHeaders = new Headers();

export const headersMock = () => ({
  cookies: async () => ({
    get: (k: string) => (jar.has(k) ? { name: k, value: jar.get(k)! } : undefined),
    set: (k: string, v: string) => void jar.set(k, v),
    delete: (k: string) => void jar.delete(k),
  }),
  headers: async () => requestHeaders,
});
export const cacheMock = () => ({ revalidatePath: () => undefined });
/** Like the real one, redirect() stops the action by throwing. */
export const navigationMock = () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
});

export const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};

/** Never show codes on screen, and never use a real database or real owners. */
export function testEnv() {
  vi.stubEnv("DATABASE_URL", "");
  vi.stubEnv("DEMO_OTP", "false");
  vi.stubEnv("ADMIN_PHONES", "9800000000");
  vi.stubEnv("SESSION_SECRET", "test-secret");
}
