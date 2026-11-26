import { useEffect, useRef, useState } from 'react';
import { Move, RefreshCw, RotateCcw, Upload, X, ZoomIn, ZoomOut } from 'lucide-react';
import { motion } from 'motion/react';

interface AvatarCropModalProps {
  open: boolean;
  file: File | null;
  uploading: boolean;
  progress: number;
  error: string;
  onCancelUpload: () => void;
  onClose: () => void;
  onConfirmUpload: (preparedFile: File) => Promise<void>;
}

const STAGE_SIZE = 240;
const EXPORT_SIZE = 512;

export function AvatarCropModal({
  open,
  file,
  uploading,
  progress,
  error,
  onCancelUpload,
  onClose,
  onConfirmUpload,
}: AvatarCropModalProps) {
  const [previewUrl, setPreviewUrl] = useState('');
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 1, h: 1 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [preserveGif, setPreserveGif] = useState(true);
  const [dragging, setDragging] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragStartRef = useRef<{ pointerX: number; pointerY: number; baseX: number; baseY: number } | null>(null);

  const isGif = Boolean(file && (file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif')));

  useEffect(() => {
    if (!open || !file) {
      setPreviewUrl('');
      return;
    }
    const objUrl = URL.createObjectURL(file);
    setPreviewUrl(objUrl);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setPreserveGif(true);
    return () => {
      URL.revokeObjectURL(objUrl);
    };
  }, [open, file]);

  if (!open || !file) return null;

  // Compute base cover dimensions inside STAGE_SIZE square
  const baseScale = Math.max(STAGE_SIZE / naturalSize.w, STAGE_SIZE / naturalSize.h);
  const renderedWidth = naturalSize.w * baseScale * zoom;
  const renderedHeight = naturalSize.h * baseScale * zoom;
  const maxOffsetX = Math.max(0, (renderedWidth - STAGE_SIZE) / 2);
  const maxOffsetY = Math.max(0, (renderedHeight - STAGE_SIZE) / 2);

  const clampOffset = (x: number, y: number, z = zoom) => {
    const rw = naturalSize.w * baseScale * z;
    const rh = naturalSize.h * baseScale * z;
    const mx = Math.max(0, (rw - STAGE_SIZE) / 2);
    const my = Math.max(0, (rh - STAGE_SIZE) / 2);
    return {
      x: Math.max(-mx, Math.min(mx, x)),
      y: Math.max(-my, Math.min(my, y)),
    };
  };

  const handleZoomChange = (nextZoom: number) => {
    const clampedZoom = Math.max(1, Math.min(3, nextZoom));
    setZoom(clampedZoom);
    setOffset((prev) => clampOffset(prev.x, prev.y, clampedZoom));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (uploading || (isGif && preserveGif)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      baseX: offset.x,
      baseY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.pointerX;
    const dy = e.clientY - dragStartRef.current.pointerY;
    setOffset(clampOffset(dragStartRef.current.baseX + dx, dragStartRef.current.baseY + dy));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragging) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
    setDragging(false);
    dragStartRef.current = null;
  };

  const buildCroppedFile = async (): Promise<File> => {
    if (isGif && preserveGif) {
      return file;
    }

    const imgEl = imgRef.current;
    if (!imgEl || !naturalSize.w || !naturalSize.h) {
      return file;
    }

    const canvas = document.createElement('canvas');
    canvas.width = EXPORT_SIZE;
    canvas.height = EXPORT_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    const factor = EXPORT_SIZE / STAGE_SIZE;
    const drawW = renderedWidth * factor;
    const drawH = renderedHeight * factor;
    const drawX = (EXPORT_SIZE - drawW) / 2 + offset.x * factor;
    const drawY = (EXPORT_SIZE - drawH) / 2 + offset.y * factor;

    ctx.clearRect(0, 0, EXPORT_SIZE, EXPORT_SIZE);
    ctx.drawImage(imgEl, drawX, drawY, drawW, drawH);

    const outMime =
      file.type === 'image/jpeg'
        ? 'image/jpeg'
        : file.type === 'image/webp'
        ? 'image/webp'
        : 'image/png';
    const ext = outMime === 'image/jpeg' ? 'jpg' : outMime === 'image/webp' ? 'webp' : 'png';

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, outMime, 0.92)
    );
    if (!blob) return file;

    const cleanStem = file.name.replace(/\.[^.]+$/, '') || 'avatar';
    return new File([blob], `${cleanStem}-cropped.${ext}`, { type: outMime });
  };

  const handleSaveAndUpload = async () => {
    const prepared = await buildCroppedFile();
    await onConfirmUpload(prepared);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md rounded-2xl bg-[#141419] border border-[#26262E] p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#F5F5F7]">Adjust Profile Picture</h2>
            <p className="text-xs text-[#91919E]">
              {isGif && preserveGif
                ? 'Animated GIF ready to upload with original frames preserved.'
                : 'Drag to reposition and adjust zoom before uploading.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (uploading) onCancelUpload();
              onClose();
            }}
            className="text-[#91919E] hover:text-[#F5F5F7] cursor-pointer p-1"
            aria-label="Close cropper"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Circular Crop Stage */}
        <div className="flex flex-col items-center gap-3">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ width: STAGE_SIZE, height: STAGE_SIZE }}
            className={`relative rounded-2xl overflow-hidden bg-[#08080B] border border-[#26262E] select-none touch-none ${
              isGif && preserveGif ? 'cursor-default' : dragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            {previewUrl && (
              <img
                ref={imgRef}
                src={previewUrl}
                alt="Avatar preview"
                draggable={false}
                onLoad={(e) => {
                  const el = e.currentTarget;
                  setNaturalSize({
                    w: el.naturalWidth || STAGE_SIZE,
                    h: el.naturalHeight || STAGE_SIZE,
                  });
                }}
                style={{
                  width: isGif && preserveGif ? STAGE_SIZE : renderedWidth,
                  height: isGif && preserveGif ? STAGE_SIZE : renderedHeight,
                  maxWidth: 'none',
                  maxHeight: 'none',
                  left: '50%',
                  top: '50%',
                  transform:
                    isGif && preserveGif
                      ? 'translate(-50%, -50%)'
                      : `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                  objectFit: isGif && preserveGif ? 'cover' : undefined,
                }}
                className="absolute pointer-events-none"
              />
            )}

            {/* Circular aperture mask */}
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none rounded-full border-2 border-[#9B87F5]"
              style={{ boxShadow: '0 0 0 9999px rgba(8, 8, 11, 0.62)' }}
            />
          </div>

          {!isGif || !preserveGif ? (
            <div className="flex items-center gap-2 text-[11px] text-[#91919E]">
              <Move className="w-3.5 h-3.5 text-[#9B87F5]" />
              <span>
                {maxOffsetX > 0 || maxOffsetY > 0
                  ? 'Drag image to reposition'
                  : 'Zoom in to pan around your photo'}
              </span>
            </div>
          ) : null}
        </div>

        {/* GIF Animation Toggle */}
        {isGif && (
          <label className="flex items-center justify-between gap-3 rounded-xl bg-[#101014] border border-[#26262E] px-3.5 py-2.5 text-xs cursor-pointer">
            <div>
              <p className="font-medium text-[#F5F5F7]">Preserve GIF animation</p>
              <p className="text-[11px] text-[#91919E]">Uncheck to crop a static frame instead</p>
            </div>
            <input
              type="checkbox"
              checked={preserveGif}
              disabled={uploading}
              onChange={(e) => setPreserveGif(e.target.checked)}
              className="accent-[#9B87F5]"
            />
          </label>
        )}

        {/* Zoom Controls */}
        {(!isGif || !preserveGif) && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#91919E]">Zoom</span>
              <span className="font-mono-data tabular-nums text-[#F5F5F7]">{zoom.toFixed(2)}x</span>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={uploading}
                onClick={() => handleZoomChange(zoom - 0.15)}
                className="p-1.5 rounded-lg bg-[#101014] border border-[#26262E] hover:border-[#3A3A46] cursor-pointer"
                aria-label="Zoom out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                disabled={uploading}
                value={zoom}
                onChange={(e) => handleZoomChange(Number(e.target.value))}
                className="flex-1 accent-[#9B87F5] cursor-pointer"
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => handleZoomChange(zoom + 0.15)}
                className="p-1.5 rounded-lg bg-[#101014] border border-[#26262E] hover:border-[#3A3A46] cursor-pointer"
                aria-label="Zoom in"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={() => {
                  setZoom(1);
                  setOffset({ x: 0, y: 0 });
                }}
                className="px-2 py-1.5 rounded-lg bg-[#101014] border border-[#26262E] text-[11px] text-[#91919E] hover:text-[#F5F5F7] inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>
          </div>
        )}

        {/* Upload Progress */}
        {uploading && (
          <div className="rounded-xl bg-[#101014] border border-[#26262E] p-3 space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-[#F5F5F7] font-medium">Uploading avatar...</span>
              <span className="font-mono-data text-[#9B87F5] tabular-nums">{progress}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#1B1B22] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#6366F1] to-[#9B87F5] transition-all duration-150"
                style={{ width: `${Math.min(100, Math.max(4, progress))}%` }}
              />
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          {uploading ? (
            <button
              type="button"
              onClick={onCancelUpload}
              className="px-4 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs font-semibold text-rose-300 cursor-pointer"
            >
              Cancel Upload
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-[#1B1B22] border border-[#26262E] text-xs font-medium text-[#91919E] hover:text-[#F5F5F7] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveAndUpload}
                className="px-4 py-2 rounded-xl bg-[#9B87F5] hover:bg-[#AA99F8] text-[#08080B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {error ? <RefreshCw className="w-3.5 h-3.5" /> : <Upload className="w-3.5 h-3.5" />}
                {error ? 'Retry Upload' : 'Save & Upload Avatar'}
              </button>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}
