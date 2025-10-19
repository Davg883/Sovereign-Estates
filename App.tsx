import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Chat } from './components/Chat';
import { FutureMemberPage } from './components/FutureMemberPage';
import { MapComponent } from './components/Map';
import { VisionaryFolio } from './components/VisionaryFolio';
import { AdminPanel } from './components/AdminPanel';
import { ThemeProvider } from './ThemeContext';

// Visionary Folio pieces
const sovereignEstatesPieces = [
  {
    title: 'Coastal Vistas',
    imageUrl: 'https://res.cloudinary.com/dptqxjhb8/image/upload/v1760013261/GPT_Outside_seaview_gr9ltv.png',
    downloadUrl: 'https://res.cloudinary.com/dptqxjhb8/image/upload/v1760013261/GPT_Outside_seaview_gr9ltv.png',
    aspect: 'landscape' as const,
  },
  {
    title: 'Architectural Excellence',
    imageUrl: 'https://res.cloudinary.com/dptqxjhb8/image/upload/v1760013260/GPT_close_up_outside_i5qkbs.png',
    downloadUrl: 'https://res.cloudinary.com/dptqxjhb8/image/upload/v1760013260/GPT_close_up_outside_i5qkbs.png',
    aspect: 'landscape' as const,
  },
  {
    title: 'Interior Refinement',
    imageUrl: 'https://res.cloudinary.com/dptqxjhb8/image/upload/v1760013261/GPT_Marble_flooring_lb2bsv.png',
    downloadUrl: 'https://res.cloudinary.com/dptqxjhb8/image/upload/v1760013261/GPT_Marble_flooring_lb2bsv.png',
    aspect: 'portrait' as const,
  },
  {
    title: 'Leisure & Lifestyle',
    imageUrl: 'https://res.cloudinary.com/dptqxjhb8/image/upload/v1760013261/GPT_Outside_pool_jrbvey.png',
    downloadUrl: 'https://res.cloudinary.com/dptqxjhb8/image/upload/v1760013261/GPT_Outside_pool_jrbvey.png',
    aspect: 'landscape' as const,
  },
  {
    title: "The Architect's Vision",
    imageUrl: 'https://res.cloudinary.com/dptqxjhb8/image/upload/v1760013260/GPT_Architectual_drawing_xorzpv.png',
    downloadUrl: 'https://res.cloudinary.com/dptqxjhb8/image/upload/v1760013260/GPT_Architectual_drawing_xorzpv.png',
    aspect: 'portrait' as const,
  },
];

const backgroundImages = [
  'https://res.cloudinary.com/dptqxjhb8/image/upload/v1760013261/GPT_Outside_seaview_gr9ltv.png',
  'https://res.cloudinary.com/dptqxjhb8/image/upload/v1760013261/GPT_Marble_flooring_lb2bsv.png',
  'https://res.cloudinary.com/dptqxjhb8/image/upload/v1760013261/GPT_Outside_pool_jrbvey.png',
  'https://res.cloudinary.com/dptqxjhb8/image/upload/v1760013260/GPT_close_up_outside_i5qkbs.png',
  'https://res.cloudinary.com/dptqxjhb8/image/upload/v1760013260/GPT_Architectual_drawing_xorzpv.png',
];

type View = 'chat' | 'member' | 'map' | 'folio' | 'admin';

const validViews: ReadonlyArray<View> = ['chat', 'member', 'map', 'folio', 'admin'];

const isAdminEnabled = (import.meta as any).env?.VITE_ENABLE_ADMIN === 'true';

// CRITICAL: Memoized Map Container to prevent WebGL context loss
// Wraps MapComponent with React.memo to maintain stable DOM references
// and prevent re-renders from tearing down the WebGL context during
// unrelated application state changes (e.g., background image carousel)
interface MapContainerProps {
  onMapSelect: (prompt: string) => void;
  itinerary: any;
}

const MemoizedMapContainer = React.memo<MapContainerProps>(
  ({ onMapSelect, itinerary }) => (
    <div className="w-full h-[calc(100vh-2rem)] min-h-[600px]">
      <MapComponent onMapSelect={onMapSelect} itinerary={itinerary} />
    </div>
  ),
  (prevProps, nextProps) => {
    return prevProps.itinerary === nextProps.itinerary && 
           prevProps.onMapSelect === nextProps.onMapSelect;
  }
);

MemoizedMapContainer.displayName = 'MemoizedMapContainer';

const getInitialView = (): View => {
  if (typeof window === 'undefined') {
    return 'chat';
  }

  const params = new URLSearchParams(window.location.search);
  const viewParam = params.get('view');

  if (viewParam && validViews.includes(viewParam as View)) {
    if (viewParam === 'admin' && !isAdminEnabled) {
      return 'chat';
    }
    return viewParam as View;
  }

  return 'chat';
};

const App: React.FC = () => {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [view, setView] = useState<View>(getInitialView());
  const [mapPrompt, setMapPrompt] = useState<string | null>(null);
  const [locationTitle, setLocationTitle] = useState<string | null>(null);
  const [mapItinerary, setMapItinerary] = useState<any>(null);
  const [isLegendVisible, setIsLegendVisible] = useState(false);
  const [customQuery, setCustomQuery] = useState<string>('');

  // Debug logging
  console.log('App rendered with view:', view);
  console.log('mapItinerary:', mapItinerary);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentImageIndex((prevIndex) => (prevIndex + 1) % backgroundImages.length);
    }, 7000); // Change image every 7 seconds

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const params = new URLSearchParams(window.location.search);

    if (view === 'chat') {
      params.delete('view');
    } else {
      if (view === 'admin' && !isAdminEnabled) {
        params.delete('view');
      } else {
        params.set('view', view);
      }
    }

    const search = params.toString();
    const newUrl = `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', newUrl);
  }, [view]);

  const handleMapSelect = useCallback((prompt: string) => {
    setMapPrompt(prompt);
    setView('chat');
  }, []);

  const handleOpenMap = useCallback((itinerary?: any) => {
    console.log('handleOpenMap called with itinerary:', itinerary);
    setMapItinerary(itinerary);
    setView('map');
    console.log('View set to map');
  }, []);

  const handleEnterFolio = useCallback(() => {
    setView('folio');
  }, []);

  const mapContainerProps = useMemo(() => ({
    onMapSelect: handleMapSelect,
    itinerary: mapItinerary,
  }), [handleMapSelect, mapItinerary]);

  const renderAdminButton = view === 'admin'
    ? (
        <button
          onClick={() => setView('chat')}
          className="px-4 py-2 bg-white/5 border border-white/10 rounded-full text-white font-medium hover:bg-white/20 transition-colors duration-200 backdrop-blur-sm text-sm"
          aria-label="Return to Chat"
        >
          Return to Chat
        </button>
      )
    : (
        <button
          onClick={() => setView('admin')}
          className="px-4 py-2 bg-white/5 border border-white/10 rounded-full text-white font-medium hover:bg-white/20 transition-colors duration-200 backdrop-blur-sm text-sm"
          aria-label="Open Isabella Admin"
        >
          Isabella Admin
        </button>
      );

  return (
    <ThemeProvider>
      <main className="relative w-screen min-h-screen overflow-y-auto bg-black">
      {/* Background */}
      <div className="absolute inset-0 z-0">
        {backgroundImages.map((src, index) => (
          <img
            key={index}
            src={src}
            alt="Scenic view of the Isle of Wight"
            className={`
              absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ease-in-out
              ${currentImageIndex === index ? 'opacity-60' : 'opacity-0'}
            `}
            aria-hidden={currentImageIndex !== index}
          />
        ))}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/20"></div>
      </div>

      {/* Header Buttons */}
      <div className="absolute top-4 right-4 z-20 flex gap-2">
        {view !== 'chat' && view !== 'admin' && (
          <button
            onClick={() => setView('chat')}
            className="px-4 py-2 bg-white/5 border border-white/10 rounded-full text-white font-medium hover:bg-white/20 transition-colors duration-200 backdrop-blur-sm text-sm"
            aria-label="Return to Chat"
          >
            Return to Chat
          </button>
        )}
        {view === 'chat' && (
          <>
            <button
              onClick={() => setView('map')}
              className="px-4 py-2 bg-white/5 border border-white/10 rounded-full text-white font-medium hover:bg-white/20 transition-colors duration-200 backdrop-blur-sm text-sm"
              aria-label="Explore the map"
            >
              Explore the Map
            </button>
            <button
              onClick={() => setView('member')}
              className="px-4 py-2 bg-white/5 border border-white/10 rounded-full text-white font-medium hover:bg-white/20 transition-colors duration-200 backdrop-blur-sm text-sm"
              aria-label="View Sovereign Membership details"
            >
              Sovereign Membership
            </button>
          </>
        )}
        {isAdminEnabled && renderAdminButton}
      </div>

      {/* Main Content */}
      <div className="relative z-10 flex min-h-screen items-center justify-start flex-col p-4">
        <div className="flex min-h-screen w-full max-w-6xl flex-col transition-filter duration-300">
          {view === 'chat' && (
<<<<<<< HEAD
            <div className="flex-grow flex flex-col w-full">
              <Chat mapPrompt={mapPrompt} onPromptSent={() => setMapPrompt(null)} onOpenMap={handleOpenMap} />
            </div>
=======
            <>
              <header className="py-8 text-center text-white flex-shrink-0">
                <div className="relative mx-auto flex max-w-3xl items-center justify-center gap-3 text-center">
                  <h1 className="font-serif-elegant text-4xl md:text-5xl lg:text-6xl font-semibold leading-tight tracking-wide">
                    I am Isabella. The last true Sovereign of this Isle.
                  </h1>
                  <button
                    type="button"
                    onMouseEnter={() => setIsLegendVisible(true)}
                    onMouseLeave={() => setIsLegendVisible(false)}
                    onFocus={() => setIsLegendVisible(true)}
                    onBlur={() => setIsLegendVisible(false)}
                    onClick={() => setIsLegendVisible((prev) => !prev)}
                    className="hidden md:inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/30 bg-white/10 text-sm font-semibold text-white/80 transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                    aria-label="Who is Isabella?"
                    aria-expanded={isLegendVisible}
                  >
                    i
                  </button>
                  {isLegendVisible && (
                    <div
                      className="absolute top-full left-1/2 z-20 mt-4 w-full max-w-md -translate-x-1/2 rounded-2xl border border-white/15 bg-black/85 p-4 text-left text-sm leading-relaxed text-gray-200 shadow-2xl backdrop-blur"
                      onMouseEnter={() => setIsLegendVisible(true)}
                      onMouseLeave={() => setIsLegendVisible(false)}
                    >
                      <p className="font-serif-elegant text-lg text-white">The Legend of Isabella</p>
                      <p className="mt-2">
                        Isabella de Fortibus was the last feudal Queen of the Isle of Wight in the 13th century - a ruler renowned for her wisdom and vision. Today her sovereign spirit animates this guide, an AI trained on centuries of stories, secrets, and local lore to help you begin your own unforgettable chapter.
                      </p>
                    </div>
                  )}
                </div>
                <p className="font-serif-elegant text-2xl md:text-3xl lg:text-4xl mt-4">
                  How can I help you begin your story?
                </p>
                <button
                  type="button"
                  onClick={() => setIsLegendVisible((prev) => !prev)}
                  className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium uppercase tracking-[0.35em] text-white/80 transition hover:bg-white/20 md:hidden"
                  aria-expanded={isLegendVisible}
                >
                  Who is Isabella?
                </button>
                {isLegendVisible && (
                  <div
                    className="mt-3 w-full rounded-2xl border border-white/15 bg-black/80 p-4 text-left text-sm leading-relaxed text-gray-200 shadow-xl backdrop-blur md:hidden"
                    onMouseEnter={() => setIsLegendVisible(true)}
                    onMouseLeave={() => setIsLegendVisible(false)}
                  >
                    <p className="font-serif-elegant text-lg text-white">The Legend of Isabella</p>
                    <p className="mt-2">
                      Isabella de Fortibus was the last feudal Queen of the Isle of Wight in the 13th century - a ruler renowned for her wisdom and vision. Today her sovereign spirit animates this guide, an AI trained on centuries of stories, secrets, and local lore to help you begin your own unforgettable chapter.
                    </p>
                  </div>
                )}
              </header>
              <div className="flex-grow overflow-hidden">
                <Chat 
                  mapPrompt={mapPrompt} 
                  locationTitle={locationTitle}
                  onPromptSent={() => {
                    setMapPrompt(null);
                    setLocationTitle(null);
                  }} 
                  onOpenMap={handleOpenMap} 
                />
              </div>
            </>
>>>>>>> 82706f19fd8f8c10089bfc31469384ced8386982
          )}
          {view === 'member' && (
            <div className="w-full">
              <FutureMemberPage onBack={() => setView('chat')} onEnterFolio={handleEnterFolio} />
            </div>
          )}
          {view === 'map' && (
<<<<<<< HEAD
            <MemoizedMapContainer {...mapContainerProps} />
=======
            <div className="w-full h-[calc(100vh-2rem)] min-h-[600px]">
              <MapComponent 
                onMapSelect={handleMapSelect} 
                onLocationSelect={(title) => setLocationTitle(title)}
                itinerary={mapItinerary} 
              />
            </div>
>>>>>>> 82706f19fd8f8c10089bfc31469384ced8386982
          )}
          {view === 'folio' && <VisionaryFolio onBack={() => setView('member')} pieces={sovereignEstatesPieces} />}
          {view === 'admin' && isAdminEnabled && (
            <div className="flex-grow py-12">
              <AdminPanel />
            </div>
          )}
        </div>
      </div>
      </main>
    </ThemeProvider>
  );
};

export default App;
