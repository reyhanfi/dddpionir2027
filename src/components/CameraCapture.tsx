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
}

export const CameraCapture: React.FC<CameraCaptureProps> = ({
  label,
  photoUrl,
  onPhotoReady,
  onClear,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);

  const stopStream = useCallback(() => {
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
        // Fallback to any available camera (e.g. laptop webcam without facingMode)
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      streamRef.current = stream;
      setFacingMode(preferredFacing);
      setCameraActive(true);
    } catch (err) {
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
      setStarting(false);
    }
  };

  const handleToggleFacing = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    startLiveCamera(next);
  };

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

    const maxWidth = 960;
    let width = video.videoWidth;
    let height = video.videoHeight;
    if (width > maxWidth) {
      height = Math.round((height * maxWidth) / width);
      width = maxWidth;
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.76);
    stopStream();
    onPhotoReady(dataUrl);
  };

  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setCompressing(true);
    try {
      const compressed = await compressImageFile(file);
      stopStream();
      onPhotoReady(compressed);
    } catch {
      setErrorMsg('Gagal memproses file gambar.');
    } finally {
      setCompressing(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-bold text-zinc-800">{label} *</label>
        {!photoUrl && <span className="text-[11px] font-bold text-rose-600">Wajib foto</span>}
      </div>

      {/* Fallback native file inputs */}
      <input
        ref={nativeCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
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
        <div className="relative rounded-2xl overflow-hidden border-2 border-emerald-400 bg-zinc-950">
          <img src={photoUrl} alt="Preview Foto" className="w-full max-h-56 object-contain" />
          <div className="absolute top-2 left-2 px-2.5 py-0.5 rounded-lg bg-emerald-600 text-white text-[10px] font-bold flex items-center gap-1 shadow-sm">
            <CheckCircle2 className="w-3 h-3" />
            Foto Siap
          </div>
          <button
            type="button"
            onClick={onClear}
            title="Hapus & foto ulang"
            className="absolute top-2 right-2 p-1.5 rounded-lg bg-zinc-950/80 text-white hover:bg-rose-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : cameraActive ? (
        /* State 2: Live Active Camera Viewfinder */
        <div className="rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800 space-y-0">
          <div className="relative">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-60 object-cover bg-black"
            />
            <div className="absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-950/70 backdrop-blur-xs text-white text-[10px] font-bold">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Kamera Aktif
            </div>
            <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleToggleFacing}
                title="Ganti Kamera Depan/Belakang"
                className="p-2 rounded-xl bg-zinc-950/70 hover:bg-zinc-900 text-white backdrop-blur-xs cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={stopStream}
                title="Tutup Kamera"
                className="p-2 rounded-xl bg-zinc-950/70 hover:bg-rose-600 text-white backdrop-blur-xs cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-3 bg-zinc-950 flex items-center justify-center">
            <button
              type="button"
              onClick={handleCaptureFrame}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-zinc-100 text-zinc-950 text-xs font-extrabold shadow-md active:scale-95 transition-transform cursor-pointer"
            >
              <span className="w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-emerald-200" />
              Ambil Foto
            </button>
          </div>
        </div>
      ) : (
        /* State 3: Idle Capture Box */
        <div className="rounded-2xl border-2 border-dashed border-zinc-200 bg-zinc-50 p-4 text-center space-y-3">
          <p className="text-xs font-bold text-zinc-700">
            {starting
              ? 'Mengaktifkan kamera...'
              : compressing
                ? 'Mengompres foto...'
                : 'Ambil Foto Kondisi Alat'}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              disabled={starting || compressing}
              onClick={() => startLiveCamera('environment')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              Buka Kamera
            </button>

            <button
              type="button"
              disabled={starting || compressing}
              onClick={() => galleryInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-zinc-100 border border-zinc-200 text-zinc-700 text-xs font-bold cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Galeri
            </button>
          </div>

          {errorMsg && (
            <div className="text-left p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 space-y-1.5">
              <div className="flex items-start gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => nativeCameraInputRef.current?.click()}
                className="underline font-bold text-amber-950 cursor-pointer"
              >
                Coba Kamera Bawaan HP
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
