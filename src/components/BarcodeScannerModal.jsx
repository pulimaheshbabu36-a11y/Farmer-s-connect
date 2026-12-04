import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, Upload, Barcode, X, CheckCircle2, Sparkles } from 'lucide-react';
import { apiFetch } from '../api';

export default function BarcodeScannerModal({ onClose, onDetected }) {
  const [mode, setMode] = useState('manual'); // 'camera' | 'manual'
  const [manualCode, setManualCode] = useState('');
  const [catalog, setCatalog] = useState([]);
  const [cameraError, setCameraError] = useState('');
  const [scanningFile, setScanningFile] = useState(false);
  const scannerRef = useRef(null);
  const readerId = 'fc-barcode-reader';

  useEffect(() => {
    apiFetch('/api/barcode-catalog')
      .then((res) => setCatalog(res.items || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    if (mode !== 'camera') return undefined;

    const startScanner = async () => {
      setCameraError('');
      try {
        const html5Qr = new Html5Qrcode(readerId);
        scannerRef.current = html5Qr;
        await html5Qr.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 260, height: 140 } },
          async (decodedText) => {
            if (!active) return;
            await stopCamera();
            handleResolveBarcode(decodedText);
          },
          () => {}
        );
      } catch (err) {
        if (active) {
          setCameraError(
            'Camera access unavailable or permission denied. You can upload a barcode photo, type/scan with a USB scanner, or pick a sample product below.'
          );
        }
      }
    };

    startScanner();
    return () => {
      active = false;
      stopCamera();
    };
  }, [mode]);

  async function stopCamera() {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        await scannerRef.current.clear();
      } catch {
        // ignore cleanup errors
      }
      scannerRef.current = null;
    }
  }

  async function handleResolveBarcode(code) {
    const clean = String(code || '').trim();
    if (!clean) return;
    try {
      const res = await apiFetch(`/api/barcode/${encodeURIComponent(clean)}`);
      onDetected(clean, res.found ? res.product : null);
    } catch {
      onDetected(clean, null);
    }
  }

  async function handleImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanningFile(true);
    setCameraError('');
    try {
      const html5Qr = new Html5Qrcode('fc-file-barcode-reader');
      const result = await html5Qr.scanFile(file, true);
      await html5Qr.clear();
      await handleResolveBarcode(result);
    } catch {
      setCameraError('Could not detect a clear barcode in that image. Try typing the barcode digits printed under the lines.');
    } finally {
      setScanningFile(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl border border-emerald-200">
        <div className="flex items-center justify-between bg-emerald-800 px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <Barcode className="h-5 w-5 text-emerald-200" />
            <div>
              <h3 className="font-bold text-base">Scan Product Barcode</h3>
              <p className="text-xs text-emerald-100">Auto-fills product name, brand, category &amp; net weight</p>
            </div>
          </div>
          <button
            onClick={async () => {
              await stopCamera();
              onClose();
            }}
            className="rounded-lg p-1.5 hover:bg-emerald-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[82vh] overflow-y-auto">
          <div className="flex gap-2 border-b border-stone-200 pb-3">
            <button
              type="button"
              onClick={() => setMode('manual')}
              className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                mode === 'manual' ? 'bg-emerald-700 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              <Barcode className="h-4 w-4" />
              USB Scanner / Manual / Photo
            </button>
            <button
              type="button"
              onClick={() => setMode('camera')}
              className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                mode === 'camera' ? 'bg-emerald-700 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              <Camera className="h-4 w-4" />
              Live Camera Scan
            </button>
          </div>

          {mode === 'camera' ? (
            <div className="space-y-3">
              <div id={readerId} className="w-full overflow-hidden rounded-xl border border-stone-200 bg-stone-900 min-h-[240px]" />
              {cameraError && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">{cameraError}</div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleResolveBarcode(manualCode);
                }}
                className="flex flex-col sm:flex-row gap-2"
              >
                <input
                  type="text"
                  autoFocus
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  placeholder="Scan with handheld scanner or enter barcode (e.g. 8901234567001)"
                  className="flex-1 rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
                >
                  Lookup Barcode
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-emerald-300 bg-emerald-50/60 p-3.5">
                <Upload className="h-5 w-5 text-emerald-700 shrink-0" />
                <div className="flex-1 text-xs text-stone-700">
                  <strong>Scan from product barcode photo:</strong> Upload a photo of the company barcode label.
                </div>
                <label className="cursor-pointer rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 border border-emerald-300 hover:bg-emerald-100">
                  {scanningFile ? 'Scanning...' : 'Choose Image'}
                  <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                </label>
                <div id="fc-file-barcode-reader" className="hidden" />
              </div>

              {cameraError && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">{cameraError}</div>
              )}
            </div>
          )}

          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-stone-500">
              <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
              Quick-Scan Company Barcodes in Catalog (1-Click Test)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
              {catalog.map((item) => (
                <button
                  key={item.barcode}
                  type="button"
                  onClick={() => handleResolveBarcode(item.barcode)}
                  className="flex items-start justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50 p-2.5 text-left hover:border-emerald-500 hover:bg-emerald-50 transition"
                >
                  <div>
                    <div className="text-xs font-bold text-stone-800">{item.name}</div>
                    <div className="text-[11px] text-stone-500">
                      {item.brand} • {item.net_weight} • <span className="capitalize">{item.category}</span>
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-emerald-700">{item.barcode}</div>
                  </div>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
