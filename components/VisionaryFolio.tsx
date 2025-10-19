// file: components/VisionaryFolio.tsx (Refactored for Sovereign Estates)

import React, { useState } from 'react';

// This is the data structure for a single piece in the gallery.
type FolioPiece = {
  title: string;
  imageUrl: string;
  downloadUrl?: string;
  aspect?: 'portrait' | 'landscape';
};

// The component now accepts an array of `pieces` as a prop.
interface VisionaryFolioProps {
  onBack: () => void;
  pieces: FolioPiece[];
}

export const VisionaryFolio: React.FC<VisionaryFolioProps> = ({ onBack, pieces }) => {
  const [selectedPiece, setSelectedPiece] = useState<FolioPiece | null>(null);

  return (
    // CHANGED: Updated background and text colors for the light "Sovereign Estates" theme.
    <div className="flex h-full flex-col bg-[#F9F6F2] text-[#1D2A38]">
      <header className="flex items-center justify-between px-6 py-4 border-b border-[#E1D9CE] backdrop-blur-md bg-[#F9F6F2]/80">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            // CHANGED: Button styles updated for the new theme.
            className="inline-flex items-center gap-2 rounded-full border border-[#1D2A38]/20 bg-white/50 px-4 py-2 text-xs font-medium uppercase tracking-widest text-[#1D2A38] hover:bg-white transition"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back to the Sanctuary
          </button>
          <div>
            {/* CHANGED: Messaging updated for the real estate vertical. */}
            <p className="uppercase text-[11px] tracking-[0.4em] text-[#4A5B6E]">The Visionary's Folio</p>
            <h1 className="font-serif-elegant text-2xl md:text-3xl text-[#1D2A38]">A Curated Gallery of Architectural Distinction</h1>
          </div>
        </div>
        <p className="hidden md:block text-sm text-[#4A5B6E] max-w-sm text-right">
          A collection of architectural moments, captured to inspire your next chapter.
        </p>
      </header>

      <main className="flex-1 overflow-y-auto px-4 py-6 md:px-8">
        <div className="columns-1 sm:columns-2 xl:columns-3 gap-6 space-y-6">
          {/* The component now maps over the `pieces` prop. */}
          {pieces.map((piece, index) => (
            <figure
              key={piece.title + index}
              // CHANGED: Border and background colors updated.
              className="relative break-inside-avoid cursor-pointer overflow-hidden rounded-2xl border border-[#E1D9CE] bg-white transition hover:border-[#D4AF37] group"
              onClick={() => setSelectedPiece(piece)}
            >
              <img
                src={piece.imageUrl}
                alt={piece.title}
                className="w-full object-cover transition duration-700 ease-out group-hover:scale-[1.03]"
              />
              <figcaption className="absolute inset-0 flex items-end bg-gradient-to-t from-black/80 via-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-5">
                <span className="font-serif-elegant text-lg text-white">{piece.title}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </main>

      {/* The modal/lightbox view - styles updated for the new theme */}
      {selectedPiece && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm px-4 py-8">
          <button
            onClick={() => setSelectedPiece(null)}
            aria-label="Close detail view"
            className="absolute top-6 right-6 text-white/70 hover:text-white transition"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          <div className="max-h-full w-full max-w-5xl">
            <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#1D2A38] shadow-2xl">
              <img
                src={selectedPiece.imageUrl}
                alt={selectedPiece.title}
                className="w-full max-h-[70vh] object-contain bg-black"
              />
              <div className="flex items-center justify-between px-6 py-4 border-t border-white/10 bg-[#1D2A38]/80">
                <div>
                  <p className="font-serif-elegant text-xl text-white">{selectedPiece.title}</p>
                  <p className="text-xs tracking-[0.35em] uppercase text-white/50">The Sovereign Estates Collection</p>
                </div>
                <a
                  href={selectedPiece.downloadUrl ?? selectedPiece.imageUrl}
                  download
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/50 bg-[#D4AF37]/20 px-4 py-2 text-sm font-semibold text-[#FFD700] transition hover:bg-[#D4AF37]/30"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5m0 0l5-5m-5 5V4" />
                  </svg>
                  Download
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// This array will now live in the PARENT component that renders the VisionaryFolio.

const sovereignEstatesPieces: FolioPiece[] = [
  {
    title: 'Coastal Vistas',
    imageUrl: 'https://res.cloudinary.com/dptqxjhb8/image/upload/v1760013261/GPT_Outside_seaview_gr9ltv.png',
    downloadUrl: 'https://res.cloudinary.com/dptqxjhb8/image/upload/v1760013261/GPT_Outside_seaview_gr9ltv.png',
    aspect: 'landscape',
  },
  {
    title: 'Architectural Excellence',
    imageUrl: 'https://res.cloudinary.com/dptqxjhb8/image/upload/v1760013260/GPT_close_up_outside_i5qkbs.png',
    downloadUrl: 'https://res.cloudinary.com/dptqxjhb8/image/upload/v1760013260/GPT_close_up_outside_i5qkbs.png',
    aspect: 'landscape',
  },
  {
    title: 'Interior Refinement',
    imageUrl: 'https://res.cloudinary.com/dptqxjhb8/image/upload/v1760013261/GPT_Marble_flooring_lb2bsv.png',
    downloadUrl: 'https://res.cloudinary.com/dptqxjhb8/image/upload/v1760013261/GPT_Marble_flooring_lb2bsv.png',
    aspect: 'portrait',
  },
  {
    title: 'Leisure & Lifestyle',
    imageUrl: 'https://res.cloudinary.com/dptqxjhb8/image/upload/v1760013261/GPT_Outside_pool_jrbvey.png',
    downloadUrl: 'https://res.cloudinary.com/dptqxjhb8/image/upload/v1760013261/GPT_Outside_pool_jrbvey.png',
    aspect: 'landscape',
  },
  {
    title: "The Architect's Vision",
    imageUrl: 'https://res.cloudinary.com/dptqxjhb8/image/upload/v1760013260/GPT_Architectual_drawing_xorzpv.png',
    downloadUrl: 'https://res.cloudinary.com/dptqxjhb8/image/upload/v1760013260/GPT_Architectual_drawing_xorzpv.png',
    aspect: 'portrait',
  },
];

// How you would use the component:
// <VisionaryFolio onBack={() => ...} pieces={sovereignEstatesPieces} />
