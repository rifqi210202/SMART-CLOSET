import { X } from 'lucide-react';
import type { CameraPresetId } from '../types/smartCloset';

interface ReferenceGalleryModalProps {
  open: boolean;
  onClose: () => void;
  onInspectView: (preset: CameraPresetId) => void;
}

const REFERENCE_ITEMS: ReadonlyArray<{
  title: string;
  src: string;
  preset: CameraPresetId;
}> = [
  {
    title: 'Tampak Atas (Top View)',
    src: '/assets/aistudio/1797177960908_6ff80511.jpg',
    preset: 'top',
  },
  {
    title: 'Tampak Depan (Front View)',
    src: '/assets/aistudio/1797177949282_332e47d4.jpg',
    preset: 'front',
  },
  {
    title: 'Samping Kiri & Wall Remote',
    src: '/assets/aistudio/1797177952519_cd094b75.jpg',
    preset: 'left',
  },
  {
    title: 'Samping Kanan & Sensor Kaki',
    src: '/assets/aistudio/1797177955075_e21f672c.jpg',
    preset: 'right',
  },
  {
    title: 'Tampak Belakang (Teknis)',
    src: '/assets/aistudio/1797177956567_d2e3ce62.jpg',
    preset: 'rear',
  },
  {
    title: 'Detail Nozzle & Sensor Dalam',
    src: '/assets/aistudio/IMG_20261213_230505_58844bf0.jpg',
    preset: 'nozzle',
  },
  {
    title: 'Detail Digital LED Display',
    src: '/assets/aistudio/IMG_20261213_230425_4bf99abc.jpg',
    preset: 'led',
  },
  {
    title: 'Detail Wall Remote Control',
    src: '/assets/aistudio/IMG_20261213_230444_d6a63635.jpg',
    preset: 'remote',
  },
  {
    title: 'Detail Side Rotary Dial / Knob',
    src: '/assets/aistudio/IMG_20261213_230353_1c524659.jpg',
    preset: 'knob',
  },
  {
    title: 'Detail Foot Kick Sensor',
    src: '/assets/aistudio/IMG_20261213_230333_ca2ba35c.jpg',
    preset: 'foot',
  },
];

export function ReferenceGalleryModal({
  open,
  onClose,
  onInspectView,
}: ReferenceGalleryModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Referensi Mockup 2D Smart Closet"
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/45 p-4"
    >
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[82vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Referensi Mockup Smart Closet (10 Sudut & Detail)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Klik kartu mana pun untuk mengarahkan kamera 3D langsung ke sudut tersebut.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup galeri referensi"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto studio-scroll grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {REFERENCE_ITEMS.map((item) => (
            <button
              key={item.title}
              type="button"
              onClick={() => {
                onInspectView(item.preset);
                onClose();
              }}
              className="group text-left bg-slate-50 border border-slate-200 rounded-xl overflow-hidden hover:border-sky-400 transition-colors cursor-pointer"
            >
              <div className="aspect-square bg-slate-100 overflow-hidden">
                <img
                  src={item.src}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="p-2 text-[11px] font-medium text-slate-700 group-hover:text-sky-800 truncate">
                {item.title}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
