import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { uploadFileToSupabase } from "../../utils/supabaseStorageUtils";

describe("uploadFileToSupabase", () => {
  it("uploads to the requested folder and returns the public URL", async () => {
    const upload = vi.fn().mockResolvedValue({
      data: { path: "editor/image.jpg" },
      error: null,
    });
    const getPublicUrl = vi.fn().mockReturnValue({
      data: { publicUrl: "https://example.com/editor/image.jpg" },
    });
    const from = vi.fn(() => ({ upload, getPublicUrl }));
    const supabase = { storage: { from } } as unknown as SupabaseClient;
    const file = new File(["image"], "image.jpg", { type: "image/jpeg" });

    await expect(
      uploadFileToSupabase(supabase, "images", "editor", file, "image.jpg"),
    ).resolves.toEqual({
      publicUrl: "https://example.com/editor/image.jpg",
      storagePath: "editor/image.jpg",
    });

    expect(from).toHaveBeenCalledWith("images");
    expect(upload).toHaveBeenCalledWith("editor/image.jpg", file, {
      cacheControl: "3600",
      upsert: false,
    });
    expect(getPublicUrl).toHaveBeenCalledWith("editor/image.jpg");
  });

  it("logs and throws storage upload errors", async () => {
    const error = { message: "Storage unavailable" };
    const upload = vi.fn().mockResolvedValue({ data: null, error });
    const from = vi.fn(() => ({ upload }));
    const supabase = { storage: { from } } as unknown as SupabaseClient;
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(
      uploadFileToSupabase(
        supabase,
        "images",
        "editor",
        new File(["image"], "image.jpg"),
        "image.jpg",
      ),
    ).rejects.toThrow("Storage unavailable");

    expect(consoleError).toHaveBeenCalledWith("Upload error:", error);
    consoleError.mockRestore();
  });
});
