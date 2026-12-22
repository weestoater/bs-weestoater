import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearDataFetchCache,
  clearDataFetchCacheKey,
  useDataFetch,
} from "../../hooks/useDataFetch";

describe("useDataFetch", () => {
  beforeEach(() => {
    clearDataFetchCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("loads data, calls success handlers, and supports manual data changes", async () => {
    const data = [{ id: 1 }];
    const fetchFn = vi.fn().mockResolvedValue(data);
    const onSuccess = vi.fn();
    const { result } = renderHook(() => useDataFetch(fetchFn, { onSuccess }));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.data).toEqual(data);
    expect(onSuccess).toHaveBeenCalledWith(data);

    await act(async () => {
      await result.current.refetch();
    });
    expect(fetchFn).toHaveBeenCalledTimes(2);
    act(() => result.current.setData(null));
    expect(result.current.data).toBeNull();
  });

  it("can skip the initial request and clear a handled error", async () => {
    const error = new Error("Request failed");
    const fetchFn = vi.fn().mockRejectedValue(error);
    const onError = vi.fn();
    const { result } = renderHook(() =>
      useDataFetch(fetchFn, { skip: true, onError }),
    );

    expect(result.current.loading).toBe(false);
    expect(fetchFn).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.refetch();
    });

    expect(result.current.error).toBe("Request failed");
    expect(result.current.data).toBeNull();
    expect(onError).toHaveBeenCalledWith(error);

    act(() => result.current.clearError());
    expect(result.current.error).toBeNull();
  });

  it("converts non-Error rejections into a generic Error", async () => {
    const onError = vi.fn();
    const { result } = renderHook(() =>
      useDataFetch(vi.fn().mockRejectedValue("bad response"), { onError }),
    );

    await waitFor(() => {
      expect(result.current.error).toBe("An error occurred");
    });

    expect(onError).toHaveBeenCalledWith(new Error("An error occurred"));
  });

  it("uses cached data until its TTL expires and supports cache clearing", async () => {
    let now = 1000;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    const firstFetch = vi.fn().mockResolvedValue("cached");
    const secondFetch = vi.fn().mockResolvedValue("fresh");
    const options = { cacheKey: "test-entry", cacheTTL: 100 };
    const first = renderHook(() => useDataFetch(firstFetch, options));

    await waitFor(() => expect(first.result.current.data).toBe("cached"));
    first.unmount();

    now = 1050;
    const cached = renderHook(() => useDataFetch(secondFetch, options));
    await waitFor(() => expect(cached.result.current.loading).toBe(false));
    expect(cached.result.current.data).toBe("cached");
    expect(secondFetch).not.toHaveBeenCalled();
    cached.unmount();

    now = 1100;
    const expired = renderHook(() => useDataFetch(secondFetch, options));
    await waitFor(() => expect(expired.result.current.data).toBe("fresh"));
    expect(secondFetch).toHaveBeenCalledOnce();
    expired.unmount();

    clearDataFetchCacheKey("test-entry");
    clearDataFetchCache();
  });

  it("uses the latest fetch function after rerender", async () => {
    const firstFetch = vi.fn().mockResolvedValue("first");
    const nextFetch = vi.fn().mockResolvedValue("next");
    const { result, rerender } = renderHook(
      ({ fetchFn }: { fetchFn: () => Promise<string> }) =>
        useDataFetch(fetchFn, { skip: true }),
      { initialProps: { fetchFn: firstFetch } },
    );

    rerender({ fetchFn: nextFetch });
    await act(async () => {
      await result.current.refetch();
    });

    expect(firstFetch).not.toHaveBeenCalled();
    expect(nextFetch).toHaveBeenCalledOnce();
    expect(result.current.data).toBe("next");
  });

  it("continues updating after fetch effect dependencies change", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce("initial")
      .mockResolvedValueOnce("updated");
    const firstOnSuccess = vi.fn();
    const nextOnSuccess = vi.fn();
    const { result, rerender } = renderHook(
      ({ onSuccess }: { onSuccess: (data: string) => void }) =>
        useDataFetch(fetchFn, { onSuccess }),
      { initialProps: { onSuccess: firstOnSuccess } },
    );

    await waitFor(() => expect(result.current.data).toBe("initial"));

    rerender({ onSuccess: nextOnSuccess });

    await waitFor(() => expect(result.current.data).toBe("updated"));
    expect(nextOnSuccess).toHaveBeenCalledWith("updated");
  });

  it("ignores results from the first StrictMode effect after cleanup", async () => {
    let resolveFirst!: (value: string) => void;
    const fetchFn = vi.fn()
      .mockReturnValueOnce(new Promise<string>((resolve) => { resolveFirst = resolve; }))
      .mockResolvedValueOnce("current");
    const onSuccess = vi.fn();
    const { result } = renderHook(() => useDataFetch(fetchFn, { onSuccess }), {
      reactStrictMode: true,
    });

    expect(fetchFn).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(result.current.data).toBe("current"));
    await act(async () => resolveFirst("stale"));
    expect(result.current.data).toBe("current");
    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(onSuccess).toHaveBeenCalledWith("current");
  });
});
