import React, { useEffect, useRef, useState } from 'react';
import { Camera, X, MapPin, RefreshCw, CheckCircle2 } from 'lucide-react';

/**
 * Live Camera Capture modal with automatic Date, Time & GPS watermark stamping.
 * Opens device camera directly via getUserMedia (environment-facing when available).
 * Falls back cleanly to native camera input if webcam access is denied/unavailable.
 */
export function CameraCaptureModal({ isOpen, onClose, onCapture, fallbackCoords = null, label = 'Evidence' }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [gps, setGps] = useState(fallbackCoords);
  const [gpsStatus, setGpsStatus] = useState('Detecting GPS...');

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setReady(false);
  };

  const startCamera = async () => {
    setError('');
    stopStream();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError('Live camera API unavailable in this browser. Use the mobile camera button below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setReady(true);
      }
    } catch {
      setError('Camera permission denied or no camera found. You can still use the file/camera fallback below.');
    }
  };

  useEffect(() => {
    if (!isOpen) {
      stopStream();
      return;
    }
    startCamera();
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(5));
          const lng = Number(pos.coords.longitude.toFixed(5));
          setGps([lat, lng]);
          setGpsStatus(`GPS Locked: ${lat}, ${lng}`);
        },
        () => {
          if (fallbackCoords && fallbackCoords.length === 2) {
            setGps(fallbackCoords);
            setGpsStatus(`Using Map Pin: ${fallbackCoords[0]}, ${fallbackCoords[1]}`);
          } else {
            setGpsStatus('GPS Unavailable (Time-stamped only)');
          }
        },
        { enableHighAccuracy: true, timeout: 6000 }
      );
    } else {
      setGpsStatus('GPS Unavailable (Time-stamped only)');
    }
    return () => stopStream();
  }, [isOpen]);

  if (!isOpen) return null;

  const stampAndReturn = (imgSource, width, height) => {
    const canvas = document.createElement('canvas');
    const maxW = 1280;
    const scale = width > maxW ? maxW / width : 1;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(imgSource, 0, 0, canvas.width, canvas.height);

    // Draw crisp dark translucent footer stamp bar
    const barH = Math.max(48, Math.round(canvas.height * 0.1));
    ctx.fillStyle = 'rgba(7, 20, 38, 0.82)';
    ctx.fillRect(0, canvas.height - barH, canvas.width, barH);

    // Green accent strip
    ctx.fillStyle = '#10B981';
    ctx.fillRect(0, canvas.height - barH, 6, barH);

    const timestamp = new Date().toLocaleString();
    const gpsText = gps && gps.length === 2 ? `GPS: ${gps[0]}, ${gps[1]}` : 'GPS: Not Provided';
    const fontSize = Math.max(12, Math.round(barH * 0.28));

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `bold ${fontSize}px Inter, Arial, sans-serif`;
    ctx.fillText(`CIVIC AI LIVE CAPTURE • ${label.toUpperCase()}`, 18, canvas.height - barH + Math.round(barH * 0.42));

    ctx.fillStyle = '#93C5FD';
    ctx.font = `${Math.max(11, fontSize - 1)}px Inter, Arial, sans-serif`;
    ctx.fillText(`${timestamp}   |   ${gpsText}`, 18, canvas.height - Math.round(barH * 0.18));

    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    stopStream();
    onCapture({
      dataUrl,
      capturedAt: new Date().toISOString(),
      gps: gps || null,
      fileName: `live_capture_${Date.now()}.jpg`,
    });
    onClose();
  };

  const handleSnap = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    stampAndReturn(video, video.videoWidth, video.videoHeight);
  };

  const handleNativeCameraFallback = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => stampAndReturn(img, img.naturalWidth || 800, img.naturalHeight || 600);
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-[80] bg-black/75 flex items-center justify-center p-4">
      <div className="bg-slate-950 text-white rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl border border-white/15">
        <div className="px-5 py-3.5 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-emerald-400" />
            <div>
              <div className="text-sm font-bold">Live Camera Capture (Watermarked)</div>
              <div className="text-[11px] text-slate-300 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-blue-400" /> {gpsStatus}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopStream();
              onClose();
            }}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {error ? (
            <div className="bg-amber-900/40 border border-amber-500/40 rounded-xl p-4 text-xs text-amber-100 space-y-3">
              <p>{error}</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/15 hover:bg-white/25 font-semibold cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Retry Camera
                </button>
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer">
                  <Camera className="w-3.5 h-3.5" /> Open Device Camera
                  <input type="file" accept="image/*" capture="environment" onChange={handleNativeCameraFallback} className="hidden" />
                </label>
              </div>
            </div>
          ) : (
            <div className="relative rounded-xl overflow-hidden bg-black aspect-video border border-white/10">
              <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
              <div className="absolute bottom-2 left-2 right-2 bg-black/70 px-3 py-1.5 rounded-lg text-[10px] font-mono text-emerald-300 flex items-center justify-between">
                <span>● LIVE STAMP PREVIEW</span>
                <span>{new Date().toLocaleTimeString()}</span>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">
              Date, time &amp; GPS coordinates will be permanently stamped onto the photo.
            </span>
            {ready && (
              <button
                type="button"
                onClick={handleSnap}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" /> Capture &amp; Stamp Photo
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
