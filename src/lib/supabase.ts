import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!)
  : null;

const PHOTO_BUCKET = 'equipment-photos';

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

/**
 * Uploads a compressed image Data URL to Supabase Storage public bucket
 * and returns a permanent public URL accessible by everyone.
 * Falls back to the Data URL if Supabase is not configured (local mode).
 */
export async function uploadEquipmentPhoto(
  dataUrl: string,
  prefix: 'pickup' | 'return'
): Promise<string> {
  if (!supabase || !dataUrl.startsWith('data:')) {
    return dataUrl;
  }

  const blob = dataUrlToBlob(dataUrl);
  const ext = blob.type.includes('png') ? 'png' : 'jpg';
  const filePath = `${prefix}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(filePath, blob, {
    contentType: blob.type,
    cacheControl: '31536000',
    upsert: false,
  });

  if (error) {
    throw new Error(`Gagal unggah foto: ${error.message}`);
  }

  const { data } = supabase.storage.from(PHOTO_BUCKET).getPublicUrl(filePath);
  return data.publicUrl;
}
