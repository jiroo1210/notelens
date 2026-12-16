import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Camera,
  CameraOff,
  FileImage,
  Loader2,
  Radio,
  RefreshCw,
  ScanLine,
  Sparkles,
  SwitchCamera,
} from 'lucide-react';
import type {ClefType, ScanApiResponse, ScannedScore} from '../types/music';
import {SAMPLE_SCORES, renderScoreToSheetImage} from '../lib/sampleScores';

interface CameraScannerProps {
  onScoreScanned: (score: ScannedScore, autoPlay: boolean) => void;
  autoPlayOnScan: boolean;
  onAutoPlayChange: (val: boolean) => void;
  isOnline: boolean;
}

export const CameraScanner: React.FC<CameraScannerProps> = ({
  onScoreScanned,
  autoPlayOnScan,
  onAutoPlayChange,
  isOnline,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const motionCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastFramePixelsRef = useRef<Uint8ClampedArray | null>(null);
  const lastScannedPixelsRef = useRef<Uint8ClampedArray | null>(null);
  const inFlightRef = useRef(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [liveScanEnabled, setLiveScanEnabled] = useState(false);
  const [clefHint, setClefHint] = useState<'auto' | ClefType>('auto');
  const [isScanning, setIsScanning] = useState(false);
  const [scanFeedback, setScanFeedback] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [demoIndex, setDemoIndex] = useState(0);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setLiveScanEnabled(false);
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user' = facingMode) => {
      setCameraError(null);
      setPreviewImage(null);
      setScanError(null);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          'Camera access is unavailable in this browser. Upload a sheet music photo or test with a sample sheet below.'
        );
        return;
      }

      stopCamera();

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: {ideal: mode},
            width: {ideal: 1280},
            height: {ideal: 720},
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);
        setScanFeedback('Align a musical staff inside the guide lines, then tap Scan.');
      } catch (err) {
        const error = err as DOMException;
        if (error?.name === 'NotAllowedError') {
          setCameraError(
            'Camera permission was denied. Enable camera access in browser settings or upload a photo of your sheet music.'
          );
        } else if (error?.name === 'NotFoundError') {
          setCameraError(
            'No camera detected on this device. Upload a sheet music image or scan a sample sheet.'
          );
        } else {
          setCameraError(
            'Could not start camera stream. You can upload a sheet music photo or test a sample sheet.'
          );
        }
      }
    },
    [facingMode, stopCamera]
  );

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const sendImageToScanner = useCallback(
    async (
      dataUrl: string,
      mimeType: string,
      source: 'camera' | 'upload' | 'sample',
      isLiveAuto: boolean
    ) => {
      if (inFlightRef.current) return;
      if (!isOnline) {
        setScanError('You are currently offline. Live sheet scanning requires an internet connection; saved scores still play offline.');
        return;
      }

      inFlightRef.current = true;
      setIsScanning(true);
      setScanError(null);
      setScanFeedback(isLiveAuto ? 'Reading live camera frame...' : 'Reading musical notation...');

      try {
        const res = await fetch('/api/scan-score', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            imageBase64: dataUrl,
            mimeType,
            clefHint,
          }),
        });

        const payload = await res.json();
        if (!res.ok) {
          throw new Error(payload?.error || `Scan failed (${res.status})`);
        }

        const data = payload as ScanApiResponse;
        if (!data.detected || !data.notes || data.notes.length === 0) {
          setScanFeedback(
            data.message ||
              'No readable sheet music detected yet. Center the staff horizontally with good light.'
          );
          return;
        }

        const scannedScore: ScannedScore = {
          id: `scan-${Date.now()}`,
          title: data.title,
          scoreFormat: data.scoreFormat || (data.clef === 'satb' ? 'satb' : 'single'),
          clef: data.clef,
          keySignature: data.keySignature,
          timeSignature: data.timeSignature,
          tempo: data.tempo,
          confidence: data.confidence,
          summary: data.summary,
          source,
          createdAt: Date.now(),
          notes: data.notes.map((n, idx) => ({
            id: `sn-${Date.now()}-${idx}`,
            pitch: n.pitch,
            chord: n.chord,
            voices: n.voices,
            duration: n.duration,
            measure: n.measure,
            lyric: n.lyric,
          })),
        };

        setScanFeedback(
          scannedScore.clef === 'satb'
            ? `Detected SATB 4-part score (${scannedScore.notes.length} beats) in ${scannedScore.keySignature}.`
            : `Detected ${scannedScore.notes.length} notes in ${scannedScore.keySignature} (${scannedScore.timeSignature}).`
        );
        onScoreScanned(scannedScore, autoPlayOnScan);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to scan sheet music.';
        setScanError(msg);
        setScanFeedback(null);
      } finally {
        inFlightRef.current = false;
        setIsScanning(false);
      }
    },
    [autoPlayOnScan, clefHint, isOnline, onScoreScanned]
  );

  const captureCurrentVideoFrame = useCallback((): {
    dataUrl: string;
    samplePixels: Uint8ClampedArray;
  } | null => {
    const video = videoRef.current;
    const canvas = captureCanvasRef.current;
    const motionCanvas = motionCanvasRef.current;
    if (!video || !canvas || !motionCanvas || video.readyState < 2) return null;

    const vw = video.videoWidth || 1280;
    const vh = video.videoHeight || 720;
    const targetW = Math.min(1280, vw);
    const targetH = Math.round((vh / vw) * targetW);

    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, targetW, targetH);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);

    motionCanvas.width = 48;
    motionCanvas.height = 27;
    const mCtx = motionCanvas.getContext('2d');
    let samplePixels = new Uint8ClampedArray(0);
    if (mCtx) {
      mCtx.drawImage(video, 0, 0, 48, 27);
      samplePixels = mCtx.getImageData(0, 0, 48, 27).data;
    }

    return {dataUrl, samplePixels};
  }, []);

  const computePixelDiff = (a: Uint8ClampedArray, b: Uint8ClampedArray): number => {
    if (a.length !== b.length || a.length === 0) return 100;
    let total = 0;
    const step = 4;
    for (let i = 0; i < a.length; i += step) {
      total += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
    }
    return total / ((a.length / step) * 3);
  };

  // Real-time continuous camera scanning loop
  useEffect(() => {
    if (!liveScanEnabled || !cameraActive) return;

    const intervalId = window.setInterval(() => {
      if (inFlightRef.current) return;
      const captured = captureCurrentVideoFrame();
      if (!captured) return;

      const prev = lastFramePixelsRef.current;
      lastFramePixelsRef.current = captured.samplePixels;

      if (!prev) return;
      const motionDelta = computePixelDiff(prev, captured.samplePixels);

      // Wait until hand/camera is reasonably steady
      if (motionDelta > 16) {
        setScanFeedback('Hold steady for a moment to scan the staff...');
        return;
      }

      // Avoid re-scanning the exact same static image repeatedly
      if (lastScannedPixelsRef.current) {
        const diffFromLastScan = computePixelDiff(
          lastScannedPixelsRef.current,
          captured.samplePixels
        );
        if (diffFromLastScan < 6.5) {
          return;
        }
      }

      lastScannedPixelsRef.current = captured.samplePixels;
      void sendImageToScanner(captured.dataUrl, 'image/jpeg', 'camera', true);
    }, 2600);

    return () => window.clearInterval(intervalId);
  }, [cameraActive, captureCurrentVideoFrame, liveScanEnabled, sendImageToScanner]);

  const handleManualScan = async () => {
    if (cameraActive) {
      const captured = captureCurrentVideoFrame();
      if (!captured) {
        setScanError('Camera is warming up. Try tapping Scan again.');
        return;
      }
      lastScannedPixelsRef.current = captured.samplePixels;
      await sendImageToScanner(captured.dataUrl, 'image/jpeg', 'camera', false);
      return;
    }

    if (previewImage) {
      await sendImageToScanner(previewImage, 'image/jpeg', 'upload', false);
      return;
    }

    await startCamera();
  };

  const handleFlipCamera = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    if (cameraActive) {
      void startCamera(next);
    }
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : null;
      if (!result) return;
      setPreviewImage(result);
      void sendImageToScanner(result, file.type || 'image/jpeg', 'upload', false);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleTestSampleSheet = () => {
    stopCamera();
    const targetSample = SAMPLE_SCORES[demoIndex % SAMPLE_SCORES.length];
    setDemoIndex((prev) => prev + 1);
    const dataUrl = renderScoreToSheetImage(targetSample);
    if (!dataUrl) return;
    setPreviewImage(dataUrl);
    void sendImageToScanner(dataUrl, 'image/jpeg', 'sample', false);
  };

  return (
    <section className="flex flex-col gap-4">
      {/* Viewfinder Housing */}
      <div className="relative overflow-hidden rounded-2xl bg-[#141413] text-[#F8F7F4] border border-[#2B2926]">
        <div className="relative aspect-[4/3] sm:aspect-[16/10] w-full overflow-hidden bg-[#141413]">
          {/* Live Video Element */}
          <video
            ref={videoRef}
            playsInline
            muted
            className={`h-full w-full object-cover transition-opacity duration-200 ${
              cameraActive ? 'opacity-100' : 'opacity-0 pointer-events-none absolute inset-0'
            }`}
          />

          {/* Uploaded / Demo Preview Image */}
          {!cameraActive && previewImage && (
            <img
              src={previewImage}
              alt="Sheet music frame queued for optical recognition"
              referrerPolicy="no-referrer"
              className="h-full w-full object-contain bg-[#F8F7F4]"
            />
          )}

          {/* Idle Camera Prompt */}
          {!cameraActive && !previewImage && (
            <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-[#F8F7F4]">
                {cameraError ? <CameraOff className="h-6 w-6" /> : <Camera className="h-6 w-6" />}
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-medium tracking-tight text-white">
                Point your camera at sheet music
              </h2>
              <p className="mt-2 max-w-md text-sm text-[#B8B4AC] leading-relaxed">
                {cameraError ||
                  'Frame one or two musical staves inside the viewfinder. Notelens reads the notes, key signature, and rhythm in real time.'}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#2451D6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1D44B8] active:scale-[0.98] transition whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Camera className="h-4 w-4" />
                  Open Camera
                </button>
                <button
                  type="button"
                  onClick={handleTestSampleSheet}
                  disabled={isScanning}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-medium text-[#F8F7F4] hover:bg-white/15 active:scale-[0.98] transition whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="h-4 w-4" />
                  Scan Sample Sheet
                </button>
              </div>
            </div>
          )}

          {/* Musical Staff Alignment Reticle Overlay (when camera active) */}
          {cameraActive && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-5 sm:p-8">
              <div className="relative h-[62%] w-full max-w-[92%]">
                {/* Corner framing brackets */}
                <span className="absolute left-0 top-0 h-5 w-5 border-l-2 border-t-2 border-white/85 rounded-tl-sm" />
                <span className="absolute right-0 top-0 h-5 w-5 border-r-2 border-t-2 border-white/85 rounded-tr-sm" />
                <span className="absolute left-0 bottom-0 h-5 w-5 border-l-2 border-b-2 border-white/85 rounded-bl-sm" />
                <span className="absolute right-0 bottom-0 h-5 w-5 border-r-2 border-b-2 border-white/85 rounded-br-sm" />

                {/* Subtle horizontal staff alignment guide (Grand Staff when SATB hint active) */}
                {clefHint === 'satb' ? (
                  <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 flex flex-col gap-5 opacity-35">
                    <div className="flex flex-col gap-1.5">
                      <div className="h-px w-full bg-white" />
                      <div className="h-px w-full bg-white" />
                      <div className="h-px w-full bg-white" />
                      <div className="h-px w-full bg-white" />
                      <div className="h-px w-full bg-white" />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <div className="h-px w-full bg-white" />
                      <div className="h-px w-full bg-white" />
                      <div className="h-px w-full bg-white" />
                      <div className="h-px w-full bg-white" />
                      <div className="h-px w-full bg-white" />
                    </div>
                  </div>
                ) : (
                  <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 flex flex-col gap-2.5 opacity-30">
                    <div className="h-px w-full bg-white" />
                    <div className="h-px w-full bg-white" />
                    <div className="h-px w-full bg-white" />
                    <div className="h-px w-full bg-white" />
                    <div className="h-px w-full bg-white" />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Scanning Progress Overlay */}
          {isScanning && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/45 backdrop-blur-[2px]">
              <div className="flex items-center gap-2.5 rounded-xl bg-[#171614]/90 px-4 py-2.5 text-sm font-medium text-white border border-white/15">
                <Loader2 className="h-4 w-4 animate-spin text-[#6D92FF]" />
                <span>Reading musical staff...</span>
              </div>
            </div>
          )}

          {/* Top-right compact camera controls overlay */}
          {cameraActive && (
            <div className="absolute top-3 right-3 flex items-center gap-2">
              <button
                type="button"
                onClick={handleFlipCamera}
                aria-label="Switch camera"
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-black/55 text-white backdrop-blur-md hover:bg-black/75 transition cursor-pointer"
              >
                <SwitchCamera className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={stopCamera}
                aria-label="Turn off camera"
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-black/55 text-white backdrop-blur-md hover:bg-black/75 transition cursor-pointer"
              >
                <CameraOff className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Bottom contrast scrim with live feedback text */}
          {(cameraActive || previewImage) && (scanFeedback || scanError) && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-4 pb-3 pt-8">
              <p
                className={`text-xs sm:text-sm font-medium ${
                  scanError ? 'text-amber-300' : 'text-white/95'
                }`}
              >
                {scanError || scanFeedback}
              </p>
            </div>
          )}
        </div>

        {/* Hidden canvases for frame extraction */}
        <canvas ref={captureCanvasRef} className="hidden" />
        <canvas ref={motionCanvasRef} className="hidden" />
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileSelected}
          className="hidden"
        />

        {/* Primary Shutter & Scanner Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#1B1A18] px-4 py-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleManualScan}
              disabled={isScanning}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#2451D6] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D44B8] active:scale-[0.98] transition whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {isScanning ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ScanLine className="h-4 w-4" />
              )}
              {cameraActive ? 'Scan Now' : previewImage ? 'Rescan Image' : 'Start Camera'}
            </button>

            {cameraActive && (
              <button
                type="button"
                onClick={() => {
                  lastScannedPixelsRef.current = null;
                  setLiveScanEnabled((v) => !v);
                }}
                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition whitespace-nowrap shrink-0 cursor-pointer ${
                  liveScanEnabled
                    ? 'bg-[#C87D18] text-white'
                    : 'bg-white/10 text-[#E5E2DA] hover:bg-white/15'
                }`}
              >
                <Radio className="h-4 w-4" />
                {liveScanEnabled ? 'Live Scan On' : 'Live Scan'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isScanning}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-white/10 px-3.5 py-2 text-sm font-medium text-[#E5E2DA] hover:bg-white/15 transition whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <FileImage className="h-4 w-4" />
              Photo
            </button>

            <button
              type="button"
              onClick={handleTestSampleSheet}
              disabled={isScanning}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-white/10 px-3.5 py-2 text-sm font-medium text-[#E5E2DA] hover:bg-white/15 transition whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              title="Render a sheet music page and scan it with Vision AI"
            >
              <RefreshCw className="h-4 w-4" />
              Test Sheet
            </button>
          </div>
        </div>
      </div>

      {/* Scanner Preferences Strip (Clean, unboxed controls) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 border border-[#E6E3DC]">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-[#66635C]">Score Mode</span>
          <div className="flex items-center gap-1 rounded-lg bg-[#F3F1EC] p-1">
            {(
              [
                {id: 'auto', label: 'Auto'},
                {id: 'treble', label: 'Treble'},
                {id: 'bass', label: 'Bass'},
                {id: 'satb', label: 'SATB'},
              ] as const
            ).map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setClefHint(option.id)}
                className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-medium transition whitespace-nowrap shrink-0 cursor-pointer ${
                  clefHint === option.id
                    ? 'bg-white text-[#171614] shadow-xs'
                    : 'text-[#66635C] hover:text-[#171614]'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <label className="flex min-h-[40px] items-center gap-2.5 text-xs font-medium text-[#3A3834] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={autoPlayOnScan}
            onChange={(e) => onAutoPlayChange(e.target.checked)}
            className="h-4 w-4 rounded border-[#CFCAC0] accent-[#2451D6]"
          />
          <span>Auto-play audio after scan</span>
        </label>
      </div>

      {/* Explicit error callout if camera inactive and scan failed */}
      {scanError && !cameraActive && !previewImage && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
        >
          {scanError}
        </div>
      )}
    </section>
  );
};
