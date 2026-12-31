import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import { compressImageFile } from '../utils/imageCompress';

interface CameraCaptureProps {
  label: string;
  photoUrl: string;
  onPhotoReady: (dataUrl: string) => void;
  onClear: () => void;
  preferredFacing?: 'environment' | 'user';
  imageFormat?: 'image/jpeg' | 'image/webp';
  aspectRatio?: 'square';
  autoStart?: boolean;
  minimal?: boolean;
}

export const CameraCapture: React.FC<CameraCaptureProps> = ({
  label,
  photoUrl,
  onPhotoReady,
  onClear,
  preferredFacing = 'environment',
  imageFormat = 'image/jpeg',
  aspectRatio,
  autoStart = false,
  minimal = false,
}) => {
  const isSquare = aspectRatio === 'square';
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraRequest = useRef(0);
  const nativeCameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>(preferredFacing);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);

  const stopStream = useCallback(() => {
    cameraRequest.current++;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  // Ensure camera hardware is always released on unmount
  useEffect(() => {
    return () => {
      cameraRequest.current++;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  // Attach active MediaStream to <video> element once mounted
  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {
        // autoplay handled by muted+playsInline
      });
    }
  }, [cameraActive]);

  const startLiveCamera = async (preferredFacing: 'environment' | 'user' = facingMode) => {
    setErrorMsg(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg('Browser tidak mendukung kamera langsung. Gunakan tombol Kamera HP / Galeri.');
      return;
    }

    stopStream();
    const requestId = cameraRequest.current;
    setStarting(true);

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: preferredFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      } catch {
        if (requestId !== cameraRequest.current) return;
        // Fallback to any available camera (e.g. laptop webcam without facingMode)
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      if (requestId !== cameraRequest.current) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      streamRef.current = stream;
      const actualFacing = stream.getVideoTracks()[0]?.getSettings().facingMode;
      setFacingMode(actualFacing === 'user' || actualFacing === 'environment' ? actualFacing : preferredFacing);
      setCameraActive(true);
    } catch (err) {
      if (requestId !== cameraRequest.current) return;
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setErrorMsg('Izin kamera ditolak. Izinkan akses kamera di browser atau gunakan Galeri.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setErrorMsg('Kamera tidak ditemukan di perangkat ini. Gunakan Galeri untuk unggah foto.');
      } else if (!window.isSecureContext) {
        setErrorMsg('Kamera langsung butuh HTTPS. Setelah deploy akan otomatis aktif.');
      } else {
        setErrorMsg('Kamera gagal dibuka. Coba lagi atau gunakan Kamera HP / Galeri.');
      }
    } finally {
      if (requestId === cameraRequest.current) setStarting(false);
    }
  };

  useEffect(() => {
    if (!autoStart || photoUrl || cameraActive || starting || errorMsg) return;
    void startLiveCamera(preferredFacing);
    // Only auto-open once per idle/capture cycle; errors stop automatic retries.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart, photoUrl, cameraActive, starting, errorMsg]);

  const handleToggleFacing = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    startLiveCamera(next);
  };

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

    const maxWidth = 960;
    const srcSize = Math.min(video.videoWidth, video.videoHeight);
    const sx = isSquare ? (video.videoWidth - srcSize) / 2 : 0;
    const sy = isSquare ? (video.videoHeight - srcSize) / 2 : 0;
    const sw = isSquare ? srcSize : video.videoWidth;
    const sh = isSquare ? srcSize : video.videoHeight;

    let width = sw;
    let height = sh;
    const scale = Math.min(1, maxWidth / Math.max(width, height));
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (facingMode === 'user') {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, width, height);
    const dataUrl = canvas.toDataURL(imageFormat, 0.72);
    if (!dataUrl.startsWith(`data:${imageFormat};base64,`)) {
      setErrorMsg('Browser belum mendukung konversi foto. Coba Chrome atau Safari terbaru.');
      return;
    }
    stopStream();
    onPhotoReady(dataUrl);
  };

  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 25 * 1024 * 1024) {
      setErrorMsg('Pilih gambar berukuran maksimal 25 MB.');
      e.target.value = '';
      return;
    }
    setErrorMsg(null);
    setCompressing(true);
    try {
      const compressed = await compressImageFile(file, 960, 0.72, imageFormat, isSquare);
      stopStream();
      onPhotoReady(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses file gambar.');
    } finally {
      setCompressing(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-2">
      {!minimal && (
        <div className="flex items-center justify-between">
          <label className="text-[12px] font-semibold text-[var(--ink)]">{label} *</label>
        </div>
      )}

      {/* Fallback native file inputs */}
      <input
        ref={nativeCameraInputRef}
        type="file"
        accept="image/*"
        capture={preferredFacing}
        onChange={handleFileInput}
        className="hidden"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileInput}
        className="hidden"
      />

      {/* State 1: Captured Photo Preview */}
      {photoUrl ? (
        <div className={`relative overflow-hidden ${isSquare ? 'rounded-[24px] max-w-[360px] mx-auto aspect-square bg-black shadow-lg' : 'rounded-[14px] border border-[var(--line)] bg-black/5'}`}>
          <img src={photoUrl} alt="Preview Foto" className={isSquare ? 'w-full h-full object-cover' : 'w-full max-h-56 object-contain'} />
          {!minimal && (
            <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-md text-white text-[10px] font-semibold flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" />
              Foto Siap
            </div>
          )}
          <button
            type="button"
            onClick={onClear}
            title="Hapus & foto ulang"
            aria-label="Hapus foto"
            className="absolute top-3 right-3 p-1.5 rounded-full bg-black/50 backdrop-blur-md text-white hover:bg-black/75 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : cameraActive ? (
        /* State 2: Live Active Camera Viewfinder */
        <div className={`overflow-hidden bg-black ${isSquare ? 'relative rounded-[24px] max-w-[360px] mx-auto aspect-square shadow-lg' : 'rounded-[14px]'}`}>
          <div className={isSquare ? 'relative w-full h-full' : 'relative'}>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`w-full object-cover bg-black ${isSquare ? 'h-full' : 'h-60'}`}
              style={{ transform: facingMode === 'user' ? 'scaleX(-1)' : undefined }}
            />
            {!minimal && (
              <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-md text-white text-[10px] font-semibold">
                <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                Kamera Aktif
              </div>
            )}
            <div className="absolute top-3 right-3 flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleToggleFacing}
                title="Ganti Kamera Depan/Belakang"
                aria-label="Ganti kamera"
                className="p-2 rounded-full bg-black/45 hover:bg-black/70 text-white backdrop-blur-md cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              {!minimal && (
                <button
                  type="button"
                  onClick={stopStream}
                  title="Tutup Kamera"
                  aria-label="Tutup kamera"
                  className="p-2 rounded-full bg-black/45 hover:bg-black/70 text-white backdrop-blur-md cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            {isSquare && (
              <div
                className="absolute inset-x-0 bottom-0 pt-10 pb-4 flex items-center justify-center pointer-events-none"
                style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.48) 0%, rgba(0,0,0,0) 100%)' }}
              >
                <button
                  type="button"
                  onClick={handleCaptureFrame}
                  aria-label="Ambil Foto"
                  className="pointer-events-auto w-14 h-14 rounded-full bg-white/95 border-4 border-white/40 shadow-lg active:scale-95 transition-transform cursor-pointer"
                />
              </div>
            )}
          </div>

          {!isSquare && (
            <div className="p-3 bg-black flex items-center justify-center">
              <button
                type="button"
                onClick={handleCaptureFrame}
                className="btn btn-primary"
              >
                <span className="w-3 h-3 rounded-full bg-[var(--accent-ink)]" />
                Ambil Foto
              </button>
            </div>
          )}
        </div>
      ) : (
        /* State 3: Idle Capture Box */
        <div className="rounded-[14px] border-2 border-dashed border-[var(--border)] bg-[var(--surface-2)] p-4 text-center space-y-3">
          <p className="text-[12px] font-semibold text-[var(--ink-2)]">
            {starting
              ? 'Mengaktifkan kamera...'
              : compressing
                ? 'Mengompres foto...'
                : preferredFacing === 'user' ? 'Ambil foto wajah untuk absen hari ini' : 'Ambil Foto Kondisi Alat'}
          </p>

          {!autoStart && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                disabled={starting || compressing}
                onClick={() => startLiveCamera(preferredFacing)}
                className="btn btn-primary btn-sm"
              >
                <Camera className="w-3.5 h-3.5" />
                Buka Kamera
              </button>

              <button
                type="button"
                disabled={starting || compressing}
                onClick={() => galleryInputRef.current?.click()}
                className="btn btn-secondary btn-sm"
              >
                <Upload className="w-3.5 h-3.5" />
                Galeri
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="text-left p-2.5 rounded-[12px] bg-[var(--warn-bg)] text-[11px] text-[var(--warn-ink)] space-y-1.5">
              <div className="flex items-start gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {autoStart && (
                  <button
                    type="button"
                    onClick={() => { setErrorMsg(null); }}
                    className="underline font-semibold cursor-pointer"
                  >
                    Coba Lagi
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => nativeCameraInputRef.current?.click()}
                  className="underline font-semibold cursor-pointer"
                >
                  Coba Kamera Bawaan HP
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
