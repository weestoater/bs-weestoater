import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { useAuth } from "../../hooks/useAuth";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn<(callback: (event: string, session: { user: { id: string } } | null) => void) => {
    data: { subscription: { unsubscribe: () => void } };
  }>(),
  unsubscribe: vi.fn(),
}));

vi.mock("../../../backend/index.js", () => ({
  getSupabaseClient: () => ({ auth: mocks }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.onAuthStateChange.mockReturnValue({
    data: { subscription: { unsubscribe: mocks.unsubscribe } },
  });
});

it("ignores an earlier session after cleanup and a newer auth event", async () => {
  let resolveFirst!: (value: { data: { session: { user: { id: string } } } }) => void;
  let resolveSecond!: (value: { data: { session: { user: { id: string } } } }) => void;
  mocks.getSession
    .mockReturnValueOnce(new Promise((resolve) => { resolveFirst = resolve; }))
    .mockReturnValueOnce(new Promise((resolve) => { resolveSecond = resolve; }));

  const { result, unmount } = renderHook(() => useAuth(), { reactStrictMode: true });
  expect(mocks.unsubscribe).toHaveBeenCalledOnce();
  act(() => mocks.onAuthStateChange.mock.calls[1][0]("SIGNED_IN", { user: { id: "current" } }));
  await act(async () => {
    resolveFirst({ data: { session: { user: { id: "old-effect" } } } });
    resolveSecond({ data: { session: { user: { id: "old-session" } } } });
  });

  expect(result.current.user?.id).toBe("current");
  expect(result.current.loading).toBe(false);
  unmount();
  expect(mocks.unsubscribe).toHaveBeenCalledTimes(2);
});
