import { expect, it, vi } from "vitest";
import { jar } from "../../../test/next-mocks";
import { GET } from "./route";

vi.mock("next/headers", async () => (await import("../../../test/next-mocks")).headersMock());
vi.mock("next/navigation", async () => (await import("../../../test/next-mocks")).navigationMock());

it("switches to English and opens the home page", async () => {
  await expect(GET()).rejects.toThrow("redirect:/");
  expect(jar.get("lang")).toBe("en");
});
