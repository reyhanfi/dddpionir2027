import { supabase } from './supabase';
import { createPrivatePhotoLoader } from '../utils/privatePhoto';

export const loadPrivatePhoto = createPrivatePhotoLoader({
  getAccessToken: async () => {
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  },
  downloadStorage: async (bucket, path) => {
    if (!supabase) throw new Error('Masuk terlebih dahulu.');
    const { data, error } = await supabase.storage.from(bucket).download(path);
    if (error || !data) throw new Error('Foto tidak tersedia atau akses tidak diizinkan.');
    return data;
  },
  origin: () => window.location.origin,
});
