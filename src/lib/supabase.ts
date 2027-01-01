import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabasePublicKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  || import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublicKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabasePublicKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: typeof window !== 'undefined' ? window.localStorage : undefined,
      },
    })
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
 * Uploads only with a signed-in session; stores a private Storage reference.
 */
export async function uploadEquipmentPhoto(
  dataUrl: string,
  prefix: 'pickup' | 'return'
): Promise<string> {
  if (!supabase) throw new Error('Layanan akun belum tersedia.');
  const { data: session } = await supabase.auth.getSession();
  if (!session.session) throw new Error('Masuk terlebih dahulu sebelum mengunggah foto.');
  if (!dataUrl.startsWith('data:')) return dataUrl;

  const blob = dataUrlToBlob(dataUrl);
  const ext = blob.type.includes('png') ? 'png' : 'jpg';
  const filePath = `${session.session.user.id}/${prefix}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(filePath, blob, {
    contentType: blob.type,
    cacheControl: '0',
    upsert: false,
  });

  if (error) {
    throw new Error(`Gagal unggah foto: ${error.message}`);
  }

  return `storage://${PHOTO_BUCKET}/${filePath}`;
}
