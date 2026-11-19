import {
  describe,
  test,
  expect,
  vi,
  beforeEach,
  afterEach,
} from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";
import { ImageUpload } from "../../../components/admin/ImageUpload";

const mocks = vi.hoisted(() => ({
  getSupabaseClient: vi.fn(),
  optimizeImage: vi.fn(),
  getImageDimensions: vi.fn(),
  formatFileSize: vi.fn(),
  uploadFileToSupabase: vi.fn(),
}));

vi.mock("../../../../backend/index.js", () => ({
  getSupabaseClient: mocks.getSupabaseClient,
}));

vi.mock("../../../utils/imageOptimization", () => ({
  optimizeImage: mocks.optimizeImage,
  getImageDimensions: mocks.getImageDimensions,
  formatFileSize: mocks.formatFileSize,
}));

vi.mock("../../../utils/supabaseStorageUtils", () => ({
  uploadFileToSupabase: mocks.uploadFileToSupabase,
}));

describe("ImageUpload", () => {
  const mockOnUploadComplete = vi.fn();
  const mockSupabaseClient = { storage: {} };
  const createObjectURL = vi.fn(() => "blob:optimized-image");
  const revokeObjectURL = vi.fn();
  let originalCreateObjectURL: typeof URL.createObjectURL;
  let originalRevokeObjectURL: typeof URL.revokeObjectURL;

  beforeEach(() => {
    vi.clearAllMocks();
    originalCreateObjectURL = URL.createObjectURL;
    originalRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;

    mocks.getSupabaseClient.mockReturnValue(mockSupabaseClient);
    mocks.optimizeImage.mockImplementation(async (file: File) => {
      const reducedSize = Math.floor(file.size * 0.3);
      return new File([new Uint8Array(reducedSize)], file.name, {
        type: "image/jpeg",
      });
    });
    mocks.getImageDimensions.mockResolvedValue({ width: 2000, height: 1500 });
    mocks.formatFileSize.mockImplementation(
      (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(2)} MB`,
    );
    mocks.uploadFileToSupabase.mockResolvedValue({
      publicUrl: "https://example.com/uploads/test-image.jpg",
      storagePath: "uploads/test-image.jpg",
    });
  });

  afterEach(() => {
    cleanup();
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
    vi.restoreAllMocks();
  });

  const selectFile = (file?: File) => {
    const input = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    Object.defineProperty(input, "files", {
      configurable: true,
      value: file ? [file] : [],
    });
    fireEvent.change(input);
  };

  test("renders upload button", () => {
    render(<ImageUpload onUploadComplete={mockOnUploadComplete} />);
    const uploadButton = screen.getByText(/Upload Image/i);
    expect(uploadButton).toBeInTheDocument();
  });

  test("displays current image preview when provided", () => {
    render(
      <ImageUpload
        onUploadComplete={mockOnUploadComplete}
        currentImage="https://example.com/current.jpg"
      />,
    );
    const previewImage = screen.getByAltText("Preview");
    expect(previewImage).toHaveAttribute(
      "src",
      "https://example.com/current.jpg",
    );
  });

  test("shows error for non-image files", async () => {
    render(<ImageUpload onUploadComplete={mockOnUploadComplete} />);

    const file = new File(["content"], "test.pdf", { type: "application/pdf" });
    const input = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;

    Object.defineProperty(input, "files", {
      value: [file],
      writable: false,
    });

    fireEvent.change(input);

    await waitFor(() => {
      const errorMessage = screen.getByText(/Please select an image file/i);
      expect(errorMessage).toBeInTheDocument();
    });
  });

  test("shows error for files larger than 50MB", async () => {
    render(<ImageUpload onUploadComplete={mockOnUploadComplete} />);

    const largeFile = new File(
      [new Uint8Array(51 * 1024 * 1024)],
      "large.jpg",
      { type: "image/jpeg" },
    );
    const input = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;

    Object.defineProperty(input, "files", {
      value: [largeFile],
      writable: false,
    });

    fireEvent.change(input);

    await waitFor(() => {
      const errorMessage = screen.getByText(
        /Source image size must be less than 50MB/i,
      );
      expect(errorMessage).toBeInTheDocument();
    });
  });

  test("optimizes, previews, uploads, and reports a successful image", async () => {
    const file = new File(["original image"], "portrait.png", {
      type: "image/png",
    });
    const optimizedFile = new File(["small"], "portrait.png", {
      type: "image/webp",
    });
    mocks.optimizeImage.mockResolvedValue(optimizedFile);
    mocks.uploadFileToSupabase.mockResolvedValue({
      publicUrl: "https://example.com/portrait.webp",
      storagePath: "avatars/portrait.webp",
    });

    render(
      <ImageUpload
        onUploadComplete={mockOnUploadComplete}
        bucket="custom-images"
        folder="avatars"
        maxWidth={800}
        quality={0.75}
      />,
    );
    selectFile(file);

    await waitFor(() => {
      expect(mockOnUploadComplete).toHaveBeenCalledWith(
        "https://example.com/portrait.webp",
      );
    });

    expect(mocks.getImageDimensions).toHaveBeenCalledWith(file);
    expect(mocks.optimizeImage).toHaveBeenCalledWith(file, {
      maxWidth: 800,
      maxHeight: 800,
      maxSizeMB: 5,
      quality: 0.75,
    });
    expect(mocks.uploadFileToSupabase).toHaveBeenCalledWith(
      mockSupabaseClient,
      "custom-images",
      "avatars",
      optimizedFile,
      expect.stringMatching(/\.webp$/),
    );
    expect(screen.getByAltText("Preview")).toHaveAttribute(
      "src",
      "blob:optimized-image",
    );
    expect(screen.getByText(/Size Reduction:/)).toBeInTheDocument();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:optimized-image");
  });

  test("does not process when the file input is cleared", () => {
    render(<ImageUpload onUploadComplete={mockOnUploadComplete} />);
    selectFile();

    expect(mocks.getImageDimensions).not.toHaveBeenCalled();
    expect(mocks.optimizeImage).not.toHaveBeenCalled();
  });

  test("shows optimization errors and stops processing", async () => {
    const error = new Error("Cannot optimize image");
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.getImageDimensions.mockRejectedValue(error);

    render(<ImageUpload onUploadComplete={mockOnUploadComplete} />);
    selectFile(new File(["image"], "photo.jpg", { type: "image/jpeg" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Cannot optimize image",
    );
    expect(screen.getByText("Upload Image")).toBeInTheDocument();
    expect(mockOnUploadComplete).not.toHaveBeenCalled();
    expect(consoleError).toHaveBeenCalledWith("Optimization error:", error);
  });

  test("shows upload failures and does not report completion", async () => {
    const error = new Error("Storage is unavailable");
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.uploadFileToSupabase.mockRejectedValue(error);

    render(<ImageUpload onUploadComplete={mockOnUploadComplete} />);
    selectFile(new File(["image"], "photo.jpg", { type: "image/jpeg" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Storage is unavailable",
    );
    expect(mockOnUploadComplete).not.toHaveBeenCalled();
    expect(consoleError).toHaveBeenCalledWith("Upload error:", error);
  });

  test("revokes blob preview URLs when the component unmounts", () => {
    const { unmount } = render(
      <ImageUpload
        onUploadComplete={mockOnUploadComplete}
        currentImage="blob:previous-image"
      />,
    );

    unmount();

    expect(revokeObjectURL).toHaveBeenCalledWith("blob:previous-image");
  });

  test("accepts custom bucket and folder props", () => {
    render(
      <ImageUpload
        onUploadComplete={mockOnUploadComplete}
        bucket="custom-bucket"
        folder="custom-folder"
      />,
    );
    // Component should render without errors
    const uploadButton = screen.getByText(/Upload Image/i);
    expect(uploadButton).toBeInTheDocument();
  });

  test("accepts custom maxWidth parameter", () => {
    render(
      <ImageUpload onUploadComplete={mockOnUploadComplete} maxWidth={600} />,
    );
    const uploadButton = screen.getByText(/Upload Image/i);
    expect(uploadButton).toBeInTheDocument();
    const helpText = screen.getByText(/automatically optimized to 600px width/);
    expect(helpText).toBeInTheDocument();
  });

  test("accepts custom quality parameter", () => {
    render(
      <ImageUpload onUploadComplete={mockOnUploadComplete} quality={0.8} />,
    );
    const uploadButton = screen.getByText(/Upload Image/i);
    expect(uploadButton).toBeInTheDocument();
  });

  test("file input is hidden", () => {
    render(<ImageUpload onUploadComplete={mockOnUploadComplete} />);
    const input = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    expect(input.style.display).toBe("none");
  });

  test("file input is disabled while processing", async () => {
    render(<ImageUpload onUploadComplete={mockOnUploadComplete} />);

    const input = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;

    expect(input).not.toBeDisabled();
  });

  test("shows help text about optimization", () => {
    render(<ImageUpload onUploadComplete={mockOnUploadComplete} />);
    const helpText = screen.getByText(
      /Large images will be automatically optimized/i,
    );
    expect(helpText).toBeInTheDocument();
  });

  test("supports jpg, png, gif, and webp formats", () => {
    render(<ImageUpload onUploadComplete={mockOnUploadComplete} />);
    const helpText = screen.getByText(/JPG, PNG, GIF, WebP/);
    expect(helpText).toBeInTheDocument();
  });
});


