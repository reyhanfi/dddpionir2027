export function authFeedback(error: unknown): string {
  const detail = error as { code?: string; status?: number; message?: string };
  const code = detail?.code ?? '';
  const message = detail?.message?.toLowerCase() ?? '';
  if (code === 'over_email_send_rate_limit' || message.includes('email rate limit')) return 'Batas pengiriman email sedang tercapai. Jangan kirim berulang kali. Tunggu kuota tersedia atau hubungi pengelola.';
  if (detail?.status === 429 || code.includes('rate_limit')) return 'Terlalu banyak percobaan. Tunggu beberapa saat sebelum mencoba lagi.';
  if (code === 'email_not_confirmed') return 'Email belum dikonfirmasi. Buka email konfirmasi atau gunakan Kirim ulang konfirmasi.';
  if (code === 'invalid_credentials' || message.includes('invalid login')) return 'Email atau kata sandi belum cocok. Periksa kembali atau pilih Lupa kata sandi.';
  if (code === 'weak_password') return 'Kata sandi belum cukup kuat. Gunakan minimal 8 karakter dengan kombinasi huruf dan angka.';
  if (code === 'user_already_exists') return 'Akun sudah terdaftar. Gunakan Masuk atau Lupa kata sandi.';
  if (message.includes('expired') || message.includes('otp')) return 'Tautan sudah tidak berlaku atau sudah dipakai. Minta email baru dari halaman masuk.';
  if (message.includes('fetch') || message.includes('network')) return 'Koneksi ke layanan akun terganggu. Periksa sambungan lalu coba lagi.';
  return 'Permintaan akun belum berhasil. Coba lagi; jika tetap gagal, hubungi pengelola.';
}
