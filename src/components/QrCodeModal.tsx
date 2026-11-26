import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, QrCode, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

interface QrCodeModalProps {
  open: boolean;
  onClose: () => void;
  url: string;
  username: string;
  accentColor?: string;
}

export function QrCodeModal({ open, onClose, url, username, accentColor = '#9B87F5' }: QrCodeModalProps) {
  const [pngUrl, setPngUrl] = useState('');
  const [svgMarkup, setSvgMarkup] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open || !url) return;
    let active = true;
    Promise.all([
      QRCode.toDataURL(url, {
        width: 320,
        margin: 2,
        color: { dark: '#08080B', light: '#F5F5F7' },
      }),
      QRCode.toString(url, {
        type: 'svg',
        margin: 2,
        color: { dark: '#08080B', light: '#F5F5F7' },
      }),
    ])
      .then(([png, svg]) => {
        if (!active) return;
        setPngUrl(png);
        setSvgMarkup(svg);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [open, url]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  const downloadPng = () => {
    if (!pngUrl) return;
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = `void-lol-${username}-qr.png`;
    a.click();
  };

  const downloadSvg = () => {
    if (!svgMarkup) return;
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml' });
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = `void-lol-${username}-qr.svg`;
    a.click();
    URL.revokeObjectURL(blobUrl);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[#141419] border border-[#26262E] p-6 space-y-5 text-[#F5F5F7] shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <QrCode className="w-4 h-4" style={{ color: accentColor }} />
                <h2 className="text-sm font-semibold">Profile QR Code</h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close QR modal"
                className="p-1.5 rounded-lg text-[#91919E] hover:text-[#F5F5F7] hover:bg-[#1B1B22] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#F5F5F7] p-4 flex items-center justify-center mx-auto w-56 h-56">
              {pngUrl ? (
                <img src={pngUrl} alt={`QR code for void.lol/${username}`} className="w-full h-full object-contain" />
              ) : (
                <div className="w-full h-full animate-pulse bg-black/10 rounded-xl" />
              )}
            </div>

            <div className="rounded-xl bg-[#101014] border border-[#26262E] px-3 py-2 flex items-center justify-between gap-2">
              <span className="text-xs font-mono-data text-[#91919E] truncate">{url}</span>
              <button
                type="button"
                onClick={copyLink}
                className="text-xs font-medium text-[#9B87F5] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={downloadPng}
                className="py-2.5 px-3 rounded-xl bg-[#9B87F5] text-[#08080B] text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#AA99F8] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download PNG
              </button>
              <button
                type="button"
                onClick={downloadSvg}
                className="py-2.5 px-3 rounded-xl bg-[#1B1B22] border border-[#26262E] text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#23232D] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#9B87F5]" />
                Download SVG
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
