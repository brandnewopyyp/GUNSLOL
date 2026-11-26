import { useRef, useState } from 'react';
import {
  AlertCircle,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Music2,
  RefreshCw,
  UploadCloud,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';

interface UploadDropzoneProps {
  accept: string;
  multiple?: boolean;
  title: string;
  subtitle: string;
  browseLabel?: string;
  uploading?: boolean;
  progress?: number;
  activeFileName?: string;
  queueStatus?: string;
  error?: string;
  canRetry?: boolean;
  compact?: boolean;
  icon?: 'image' | 'video' | 'audio' | 'upload';
  onFiles: (files: FileList) => void;
  onCancel?: () => void;
  onRetry?: () => void;
  onClearError?: () => void;
}

export function UploadDropzone({
  accept,
  multiple = false,
  title,
  subtitle,
  browseLabel = 'Browse Files',
  uploading = false,
  progress = 0,
  activeFileName,
  queueStatus,
  error,
  canRetry = false,
  compact = false,
  icon = 'upload',
  onFiles,
  onCancel,
  onRetry,
  onClearError,
}: UploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const IconComp =
    icon === 'image'
      ? ImageIcon
      : icon === 'video'
      ? Film
      : icon === 'audio'
      ? Music2
      : UploadCloud;

  const triggerPicker = () => {
    if (uploading) return;
    inputRef.current?.click();
  };

  return (
    <div className="space-y-2.5">
      <div
        role="button"
        tabIndex={0}
        onClick={triggerPicker}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            triggerPicker();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!uploading) setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (!uploading && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            onFiles(e.dataTransfer.files);
          }
        }}
        className={`relative rounded-2xl border-2 border-dashed transition-all cursor-pointer select-none ${
          compact ? 'p-4' : 'p-5 sm:p-6'
        } ${
          dragOver
            ? 'border-[#9B87F5] bg-[#9B87F5]/12 scale-[1.01]'
            : 'border-[#26262E] bg-[#101014] hover:border-[#3A3A46] hover:bg-[#131319]'
        } ${uploading ? 'cursor-wait' : ''}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={uploading}
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onFiles(e.target.files);
              e.target.value = '';
            }
          }}
          className="hidden"
        />

        {uploading ? (
          <div
            onClick={(e) => e.stopPropagation()}
            className="space-y-3 text-left"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#F5F5F7] truncate">
                  {activeFileName ? `Uploading ${activeFileName}` : 'Uploading media...'}
                </p>
                {queueStatus && (
                  <p className="text-[11px] text-[#91919E] mt-0.5">{queueStatus}</p>
                )}
              </div>
              <span className="text-xs font-mono-data text-[#9B87F5] tabular-nums shrink-0">
                {Math.min(100, Math.max(0, Math.round(progress)))}%
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-[#1B1B22] overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, Math.max(2, progress))}%` }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className="h-full rounded-full bg-gradient-to-r from-[#6366F1] to-[#9B87F5]"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#91919E]">
                {progress >= 90 ? 'Saving hosted reference...' : 'Transferring & verifying file signature'}
              </span>
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-[11px] font-medium text-rose-300 hover:bg-rose-500/25 inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  Cancel
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#9B87F5]/12 border border-[#9B87F5]/25 flex items-center justify-center">
              <IconComp className="w-5 h-5 text-[#9B87F5]" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-semibold text-[#F5F5F7]">{title}</p>
              <p className="text-[11px] text-[#91919E] mt-0.5">{subtitle}</p>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                triggerPicker();
              }}
              className="mt-0.5 px-3.5 py-2 rounded-xl bg-[#1B1B22] hover:bg-[#24242E] border border-[#26262E] text-xs font-semibold text-[#F5F5F7] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#9B87F5]" />
              {browseLabel}
            </button>
          </div>
        )}
      </div>

      {error && (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2.5 flex items-start justify-between gap-2 text-xs text-rose-300"
        >
          <div className="flex items-start gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
            <span className="break-words">{error}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {canRetry && onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                Retry
              </button>
            )}
            {onClearError && (
              <button
                type="button"
                onClick={onClearError}
                className="p-1 rounded hover:bg-rose-500/20 cursor-pointer"
                aria-label="Dismiss error"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </motion.div>
      )}
    </div>
  );
}
