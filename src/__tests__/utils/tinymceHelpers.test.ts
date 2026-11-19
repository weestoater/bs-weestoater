import { describe, test, expect, vi, beforeEach, afterEach } from "vitest";
import {
  tinymceImageUploadHandler,
  createTinyMCEConfig,
} from "../../utils/tinymceHelpers";
import { IMAGE_UPLOAD_CONFIG } from "../../config/imageUploadConfig";

const mocks = vi.hoisted(() => ({
  getSupabaseClient: vi.fn(),
  optimizeImage: vi.fn(),
  uploadFileToSupabase: vi.fn(),
}));

vi.mock("../../../backend/index.js", () => ({
  getSupabaseClient: mocks.getSupabaseClient,
}));

vi.mock("../../utils/imageOptimization", () => ({
  optimizeImage: mocks.optimizeImage,
}));

vi.mock("../../utils/supabaseStorageUtils", () => ({
  uploadFileToSupabase: mocks.uploadFileToSupabase,
}));

describe("tinymceHelpers", () => {
  const mockSupabaseClient = { storage: {} };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSupabaseClient.mockReturnValue(mockSupabaseClient);
    mocks.optimizeImage.mockImplementation(async (file: File) => file);
    mocks.uploadFileToSupabase.mockResolvedValue({
      publicUrl: "https://example.com/editor/test-image.jpg",
      storagePath: "editor/test-image.jpg",
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("tinymceImageUploadHandler", () => {
    const mockBlobInfo = {
      blob: () => new Blob(["test"], { type: "image/jpeg" }),
      filename: () => "test-image.jpg",
    };
    const mockProgress = vi.fn();

    test("uploads image successfully", async () => {
      const result = await tinymceImageUploadHandler(
        mockBlobInfo,
        mockProgress,
      );

      expect(mocks.uploadFileToSupabase).toHaveBeenCalledWith(
        mockSupabaseClient,
        IMAGE_UPLOAD_CONFIG.supabase.bucket,
        "editor",
        expect.any(File),
        expect.stringMatching(/\.jpg$/),
      );
      expect(result).toBe("https://example.com/editor/test-image.jpg");
      expect(mockProgress.mock.calls.map(([progress]) => progress)).toEqual([
        30,
        60,
        90,
        100,
      ]);
    });

    test("uses custom folder", async () => {
      await tinymceImageUploadHandler(
        mockBlobInfo,
        mockProgress,
        "custom-folder",
      );

      expect(mocks.uploadFileToSupabase.mock.calls[0][2]).toBe("custom-folder");
    });

    test("uses the configured storage bucket", async () => {
      await tinymceImageUploadHandler(mockBlobInfo, mockProgress);

      expect(mocks.uploadFileToSupabase.mock.calls[0][1]).toBe(
        IMAGE_UPLOAD_CONFIG.supabase.bucket,
      );
    });

    test("generates unique filenames", async () => {
      await tinymceImageUploadHandler(mockBlobInfo, mockProgress);
      await tinymceImageUploadHandler(mockBlobInfo, mockProgress);

      const call1 = mocks.uploadFileToSupabase.mock.calls[0][4];
      const call2 = mocks.uploadFileToSupabase.mock.calls[1][4];

      expect(call1).not.toBe(call2);
    });

    test("preserves file extension", async () => {
      const pngBlobInfo = {
        blob: () => new Blob(["test"], { type: "image/png" }),
        filename: () => "test-image.png",
      };

      await tinymceImageUploadHandler(pngBlobInfo, mockProgress);

      const filename = mocks.uploadFileToSupabase.mock.calls[0][4];
      expect(filename).toMatch(/\.png$/);
    });

    test("handles upload error", async () => {
      const error = new Error("Upload failed");
      const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
      mocks.uploadFileToSupabase.mockRejectedValue(error);

      await expect(
        tinymceImageUploadHandler(mockBlobInfo, mockProgress),
      ).rejects.toThrow(error);
      expect(consoleError).toHaveBeenCalledWith("Image upload failed:", error);
    });

    test("handles image optimization errors", async () => {
      const error = new Error("Optimization failed");
      const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
      mocks.optimizeImage.mockRejectedValue(error);

      await expect(
        tinymceImageUploadHandler(mockBlobInfo, mockProgress),
      ).rejects.toThrow(error);
      expect(consoleError).toHaveBeenCalledWith("Image upload failed:", error);
    });

    test("handles filename without extension", async () => {
      const noExtBlobInfo = {
        blob: () => new Blob(["test"], { type: "image/png" }),
        filename: () => "test-image",
      };

      await tinymceImageUploadHandler(noExtBlobInfo, mockProgress);

      const [supabase, bucket, folder, , filename] =
        mocks.uploadFileToSupabase.mock.calls[0];
      expect(supabase).toBe(mockSupabaseClient);
      expect(bucket).toBe(IMAGE_UPLOAD_CONFIG.supabase.bucket);
      expect(folder).toBe("editor");
      expect(filename).toContain(".test-image");
    });
  });

  describe("createTinyMCEConfig", () => {
    test("returns config object with required properties", () => {
      const config = createTinyMCEConfig();

      expect(config).toHaveProperty("height");
      expect(config).toHaveProperty("menubar");
      expect(config).toHaveProperty("plugins");
      expect(config).toHaveProperty("toolbar");
      expect(config).toHaveProperty("images_upload_handler");
    });

    test("sets correct height", () => {
      const config = createTinyMCEConfig();
      expect(config.height).toBe(500);
    });

    test("disables menubar", () => {
      const config = createTinyMCEConfig();
      expect(config.menubar).toBe(false);
    });

    test("includes required plugins", () => {
      const config = createTinyMCEConfig();
      const requiredPlugins = [
        "image",
        "link",
        "code",
        "lists",
        "table",
        "help",
      ];

      requiredPlugins.forEach((plugin) => {
        expect(config.plugins).toContain(plugin);
      });
    });

    test("includes image toolbar buttons", () => {
      const config = createTinyMCEConfig();
      expect(config.toolbar).toContain("image");
      expect(config.toolbar).toContain("link");
    });

    test("enables automatic uploads", () => {
      const config = createTinyMCEConfig();
      expect(config.automatic_uploads).toBe(true);
    });

    test("configures file picker for images only", () => {
      const config = createTinyMCEConfig();
      expect(config.file_picker_types).toBe("image");
    });

    test("enables image properties", () => {
      const config = createTinyMCEConfig();
      expect(config.image_title).toBe(true);
      expect(config.image_description).toBe(true);
      expect(config.image_dimensions).toBe(true);
    });

    test("provides image class options", () => {
      const config = createTinyMCEConfig();
      expect(config.image_class_list).toHaveLength(3);
      expect(config.image_class_list[0]).toEqual({
        title: "Responsive",
        value: "img-fluid",
      });
    });

    test("creates upload handler with custom folder", () => {
      const config = createTinyMCEConfig("custom-folder");
      expect(config.images_upload_handler).toBeDefined();
      expect(typeof config.images_upload_handler).toBe("function");
    });

    test("upload handler is a function", () => {
      const config = createTinyMCEConfig();
      expect(typeof config.images_upload_handler).toBe("function");
    });
  });
});
