export interface UploadResult {
  publicUrl: string;
  storagePath: string;
}

interface SupabaseStorageClient {
  storage: {
    from: (bucket: string) => {
      upload: (
        path: string,
        file: File,
        options: { cacheControl: string; upsert: boolean },
      ) => Promise<{
        data: { path: string } | null;
        error: { message: string } | null;
      }>;
      getPublicUrl: (path: string) => {
        data: { publicUrl: string };
      };
    };
  };
}

/**
 * Uploads a file to Supabase Storage and returns the public URL
 */
export const uploadFileToSupabase = async (
  supabase: SupabaseStorageClient,
  bucket: string,
  folder: string,
  file: File,
  fileName: string,
): Promise<UploadResult> => {
  const storagePath = `${folder}/${fileName}`;

  const { data, error } = await supabase.storage
    .from(bucket)
    .upload(storagePath, file, {
      cacheControl: "3600",
      upsert: false,
    });

  if (error) {
    console.error("Upload error:", error);
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error("Supabase Storage returned no upload result");
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(bucket).getPublicUrl(data.path);

  return { publicUrl, storagePath };
};
