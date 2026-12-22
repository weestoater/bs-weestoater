import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDailySteps } from "../../hooks/useDailySteps";
import { useGarminActivities, useGarminActivityStats } from "../../hooks/useGarminActivities";

const mocks = vi.hoisted(() => ({ from: vi.fn() }));

vi.mock("../../../backend/index.js", () => ({
  getSupabaseClient: () => ({ from: mocks.from }),
}));

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => { resolve = settle; });
  return { promise, resolve };
}

function queryFor<T>(promise: Promise<T>) {
  const query = Object.assign(promise, {
    order: () => query,
    limit: () => query,
    eq: () => query,
    gte: () => query,
    lte: () => query,
  });
  return { select: () => query };
}

describe("activity data effects in StrictMode", () => {
  beforeEach(() => {
    mocks.from.mockReset();
  });

  it("ignores an old Garmin response after a newer request succeeds", async () => {
    const first = deferred<{ data: unknown[]; error: null }>();
    const second = deferred<{ data: unknown[]; error: null }>();
    mocks.from.mockReturnValueOnce(queryFor(first.promise)).mockReturnValueOnce(queryFor(second.promise));
    const { result } = renderHook(() => useGarminActivities(), { reactStrictMode: true });

    await act(async () => second.resolve({
      data: [{ id: "new", date: "2026-01-01", type: "walking", distance: "1", duration: 60 }],
      error: null,
    }));
    expect(result.current.activities[0].id).toBe("new");
    await act(async () => first.resolve({ data: [], error: null }));
    expect(result.current.activities[0].id).toBe("new");
    expect(result.current.loading).toBe(false);
  });

  it("keeps daily steps loading until the active request completes", async () => {
    const first = deferred<{ data: unknown[]; error: null }>();
    const second = deferred<{ data: unknown[]; error: null }>();
    mocks.from.mockReturnValueOnce(queryFor(first.promise)).mockReturnValueOnce(queryFor(second.promise));
    const { result } = renderHook(() => useDailySteps(), { reactStrictMode: true });

    await act(async () => first.resolve({ data: [], error: null }));
    expect(result.current.loading).toBe(true);
    await act(async () => second.resolve({
      data: [{ date: "2026-01-01", steps: 1234 }],
      error: null,
    }));
    expect(result.current.dailySteps[0].steps).toBe(1234);
    expect(result.current.loading).toBe(false);
  });

  it("ignores a stale Garmin statistics response", async () => {
    const first = deferred<{ data: unknown[]; error: null }>();
    const second = deferred<{ data: unknown[]; error: null }>();
    mocks.from.mockReturnValueOnce(queryFor(first.promise)).mockReturnValueOnce(queryFor(second.promise));
    const { result } = renderHook(() => useGarminActivityStats(), { reactStrictMode: true });

    await act(async () => second.resolve({ data: ["current"], error: null }));
    await waitFor(() => expect(result.current.stats).toEqual(["current"]));
    await act(async () => first.resolve({ data: ["stale"], error: null }));
    expect(result.current.stats).toEqual(["current"]);
  });
});
