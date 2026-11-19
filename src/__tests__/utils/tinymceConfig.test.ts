import { afterEach, describe, expect, it, vi } from "vitest";
import { createTinyMCEConfig } from "../../utils/tinymceConfig";

const mocks = vi.hoisted(() => ({
  tinymceImageUploadHandler: vi.fn(),
}));

vi.mock("../../utils/tinymceUpload", () => mocks);

interface IconDialogApi {
  getData: () => { iconClass?: string };
  close: () => void;
}

interface IconDialogConfig {
  title: string;
  body: { items: unknown[] };
  onSubmit: (api: IconDialogApi) => void;
}

interface IconButton {
  onAction: () => void;
}

function createEditor() {
  const buttons = new Map<string, IconButton>();
  const dialogs: IconDialogConfig[] = [];
  const dialogApi: IconDialogApi = {
    getData: vi.fn(() => ({ iconClass: "" })),
    close: vi.fn(),
  };
  const editor = {
    execCommand: vi.fn(),
    notificationManager: { open: vi.fn() },
    ui: {
      registry: {
        addButton: vi.fn((name: string, button: IconButton) =>
          buttons.set(name, button),
        ),
      },
    },
    windowManager: {
      open: vi.fn((config: IconDialogConfig) => {
        dialogs.push(config);
        return dialogApi;
      }),
    },
  };

  return { editor, buttons, dialogs, dialogApi };
}

describe("createTinyMCEConfig", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("provides editor settings and forwards image uploads with the selected folder", async () => {
    const config = createTinyMCEConfig("article-images");

    expect(config.height).toBe(500);
    expect(config.menubar).toBe(false);
    expect(config.plugins).toContain("image");
    expect(config.toolbar).toContain("media_library");
    expect(config.automatic_uploads).toBe(true);
    expect(config.file_picker_types).toBe("image");
    expect(config.image_class_list).toHaveLength(3);

    const blobInfo = { blob: () => new Blob(), filename: () => "image.jpg" };
    const progress = vi.fn();
    await config.images_upload_handler(blobInfo, progress);

    expect(mocks.tinymceImageUploadHandler).toHaveBeenCalledWith(
      blobInfo,
      progress,
      "article-images",
    );
  });

  it("registers the media picker only when a callback is supplied", () => {
    const { editor, buttons } = createEditor();
    const onMediaPicker = vi.fn();

    createTinyMCEConfig("editor", onMediaPicker).setup(editor);

    expect(buttons.has("media_library")).toBe(true);
    buttons.get("media_library")?.onAction();
    expect(onMediaPicker).toHaveBeenCalledOnce();

    const editorWithoutPicker = createEditor();
    createTinyMCEConfig().setup(editorWithoutPicker.editor);
    expect(editorWithoutPicker.buttons.has("media_library")).toBe(false);
  });

  it("opens icon dialogs and inserts normalized Bootstrap and Phosphor classes", () => {
    const { editor, buttons, dialogs, dialogApi } = createEditor();
    createTinyMCEConfig().setup(editor);

    buttons.get("bootstrapicon")?.onAction();
    expect(dialogs[0].title).toBe("Insert Bootstrap Icon");
    dialogApi.getData = () => ({ iconClass: "heart" });
    dialogs[0].onSubmit(dialogApi);
    expect(editor.execCommand).toHaveBeenLastCalledWith(
      "mceInsertContent",
      false,
      '<i class="bi bi-heart"></i>&nbsp;',
    );
    expect(dialogApi.close).toHaveBeenCalledOnce();

    buttons.get("phosphoricon")?.onAction();
    expect(dialogs[1].title).toBe("Insert Phosphor Icon");
    dialogApi.getData = () => ({ iconClass: "ph-star" });
    dialogs[1].onSubmit(dialogApi);
    expect(editor.execCommand).toHaveBeenLastCalledWith(
      "mceInsertContent",
      false,
      '<i class="ph ph-star"></i>&nbsp;',
    );
  });

  it("warns when either icon dialog is submitted without an icon", () => {
    const { editor, buttons, dialogs, dialogApi } = createEditor();
    createTinyMCEConfig().setup(editor);
    dialogApi.getData = () => ({ iconClass: "  " });

    buttons.get("bootstrapicon")?.onAction();
    dialogs[0].onSubmit(dialogApi);
    buttons.get("phosphoricon")?.onAction();
    dialogs[1].onSubmit(dialogApi);

    expect(editor.notificationManager.open).toHaveBeenNthCalledWith(1, {
      text: "Please select an icon or enter an icon class",
      type: "warning",
    });
    expect(editor.notificationManager.open).toHaveBeenCalledTimes(2);
    expect(editor.execCommand).not.toHaveBeenCalled();
  });

  it("supports inserting icons from the icon grids and closes their dialogs", () => {
    const { editor, buttons, dialogApi } = createEditor();
    createTinyMCEConfig().setup(editor);

    const insertBootstrapIcon = Reflect.get(
      window,
      "insertBootstrapIcon",
    ) as (iconClass: string) => void;
    const insertPhosphorIcon = Reflect.get(
      window,
      "insertPhosphorIcon",
    ) as (iconClass: string) => void;

    insertBootstrapIcon("bi-star");
    insertPhosphorIcon("ph-heart");
    expect(dialogApi.close).not.toHaveBeenCalled();

    buttons.get("bootstrapicon")?.onAction();
    insertBootstrapIcon("bi-star");
    buttons.get("phosphoricon")?.onAction();
    insertPhosphorIcon("ph-heart");

    expect(editor.execCommand).toHaveBeenNthCalledWith(
      1,
      "mceInsertContent",
      false,
      '<i class="bi bi-star"></i>&nbsp;',
    );
    expect(editor.execCommand).toHaveBeenNthCalledWith(
      2,
      "mceInsertContent",
      false,
      '<i class="ph ph-heart"></i>&nbsp;',
    );
    expect(dialogApi.close).toHaveBeenCalledTimes(2);
  });

  it("logs editor insertion failures from dialog submissions and grid actions", () => {
    const { editor, buttons, dialogs, dialogApi } = createEditor();
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    editor.execCommand.mockImplementation(() => {
      throw new Error("Editor unavailable");
    });
    createTinyMCEConfig().setup(editor);

    buttons.get("bootstrapicon")?.onAction();
    dialogApi.getData = () => ({ iconClass: "heart" });
    dialogs[0].onSubmit(dialogApi);
    buttons.get("phosphoricon")?.onAction();
    dialogApi.getData = () => ({ iconClass: "star" });
    dialogs[1].onSubmit(dialogApi);

    const insertBootstrapIcon = Reflect.get(
      window,
      "insertBootstrapIcon",
    ) as (iconClass: string) => void;
    const insertPhosphorIcon = Reflect.get(
      window,
      "insertPhosphorIcon",
    ) as (iconClass: string) => void;
    insertBootstrapIcon("bi-star");
    insertPhosphorIcon("ph-star");

    expect(consoleError).toHaveBeenCalledTimes(4);
  });
});
