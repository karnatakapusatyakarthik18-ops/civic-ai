import React, { useEffect, useRef, useState } from 'react';
import { Camera, X, MapPin, RefreshCw, CheckCircle2, ExternalLink } from 'lucide-react';

/**
 * Live Camera Capture modal with automatic Date, Time & GPS watermark stamping.
 * - Opens device camera directly via getUserMedia when permitted.
 * - Always provides a native mobile/device camera input fallback (`capture="environment"`),
 *   so it works reliably even when embedded inside a sandboxed iframe (e.g. HF Spaces wrapper).
 */
export function CameraCaptureModal({ isOpen, onClose, onCapture, fallbackCoords = null, label = 'Evidence' }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [gps, setGps] = useState(fallbackCoords);
  const [gpsStatus, setGpsStatus] = useState('Detecting GPS...');
  const [inIframe, setInIframe] = useState(false);

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setReady(false);
  };

  const detectGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus(
        fallbackCoords?.length === 2
          ? `Using Map Pin: ${fallbackCoords[0]}, ${fallbackCoords[1]}`
          : 'GPS Unavailable (Time-stamped only)'
      );
      return;
    }
    setGpsStatus('Detecting GPS...');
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
          setGpsStatus('GPS Blocked (Time-stamped only)');
        }
      },
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 60000 }
    );
  };

  const startCamera = async () => {
    setError('');
    stopStream();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError('Live browser camera stream is restricted here. Use "Open Device Camera" below to snap & stamp a live photo.');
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
        videoRef.current.onloadedmetadata = async () => {
          try {
            await videoRef.current.play();
            setReady(true);
          } catch {
            setError('Could not start camera preview. Use "Open Device Camera" below.');
          }
        };
      }
    } catch {
      setError('Camera permission was denied or blocked (common inside embedded iframes). Click "Open Device Camera" below or open the direct site URL.');
    }
  };

  useEffect(() => {
    if (!isOpen) {
      stopStream();
      return;
    }
    try {
      setInIframe(window.self !== window.top);
    } catch {
      setInIframe(true);
    }
    startCamera();
    detectGps();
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

    const barH = Math.max(52, Math.round(canvas.height * 0.11));
    ctx.fillStyle = 'rgba(7, 20, 38, 0.85)';
    ctx.fillRect(0, canvas.height - barH, canvas.width, barH);

    ctx.fillStyle = '#10B981';
    ctx.fillRect(0, canvas.height - barH, 6, barH);

    const timestamp = new Date().toLocaleString();
    const gpsText = gps && gps.length === 2 ? `GPS: ${gps[0]}, ${gps[1]}` : 'GPS: Map Pin / Manual';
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
              <div className="text-sm font-bold">Live Camera Capture (Date, Time &amp; GPS Stamp)</div>
              <div className="text-[11px] text-slate-300 flex items-center gap-1.5">
                <MapPin className="w-3 h-3 text-blue-400" />
                <span>{gpsStatus}</span>
                <button type="button" onClick={detectGps} className="underline text-blue-300 hover:text-blue-200 cursor-pointer">
                  Retry GPS
                </button>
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
          {inIframe && (
            <div className="bg-blue-900/40 border border-blue-500/40 rounded-lg px-3 py-2 text-[11px] text-blue-100 flex flex-wrap items-center justify-between gap-2">
              <span>Running inside an embedded frame — open the direct link for full camera &amp; GPS permissions.</span>
              <a
                href={window.location.href}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-bold underline text-white shrink-0"
              >
                Open Direct <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}

          {error ? (
            <div className="bg-amber-900/40 border border-amber-500/40 rounded-xl p-4 text-xs text-amber-100 space-y-3">
              <p>{error}</p>
              <button
                type="button"
                onClick={startCamera}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/15 hover:bg-white/25 font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Retry Live Camera
              </button>
            </div>
          ) : (
            <div className="relative rounded-xl overflow-hidden bg-black aspect-video border border-white/10">
              <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
              <div className="absolute bottom-2 left-2 right-2 bg-black/70 px-3 py-1.5 rounded-lg text-[10px] font-mono text-emerald-300 flex items-center justify-between">
                <span>{ready ? '● LIVE CAMERA READY' : 'Starting camera...'}</span>
                <span>{new Date().toLocaleTimeString()}</span>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {/* Always-available native device camera / photo fallback */}
            <label className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold cursor-pointer">
              <Camera className="w-4 h-4 text-blue-300" />
              <span>Open Device Camera / Capture</span>
              <input type="file" accept="image/*" capture="environment" onChange={handleNativeCameraFallback} className="hidden" />
            </label>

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
