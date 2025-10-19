// components/campaigns/HauntedHub.tsx

import React from 'react';
import { HauntedLocation } from '../../lib/campaign-types';

// --- MOCK DATA SOURCE (Simulates fetching campaign data) ---
// In production, this would be a custom API call (e.g., /api/campaign/halloween)
const fetchCampaignData = async (): Promise<HauntedLocation[]> => {
  return [
    {
      campaignId: 'h1',
      entity: { type: 'Venue', title: 'Appuldurcombe House', url: '' },
      location: {
        coordinates: { lat: 50.62, lng: -1.25 },
        googlePlaceId: 'ChIJabc123'
      },
      folkloreSummary: 'Reportedly haunted by a former groundskeeper who walks the ruins at dusk.',
      isPartnerVenue: true,
      priorityRank: 100,
      affiliateLink: 'https://english-heritage.org.uk/visit/places/appuldurcombe-house'
    },
    {
      campaignId: 'h2',
      entity: { type: 'Event', title: 'Fiesta of the Dead', url: '' },
      location: {
        coordinates: { lat: 50.59, lng: -1.45 },
        googlePlaceId: 'ChIJdef456'
      },
      folkloreSummary: "Blackgang Chine's major Halloween event featuring haunted mazes and live entertainment.",
      isPartnerVenue: true,
      priorityRank: 90,
      affiliateLink: 'https://blackgang.com/tickets'
    },
    {
      campaignId: 'h3',
      entity: { type: 'Pub', title: 'Hare and Hounds, Arreton', url: '' },
      location: {
        coordinates: { lat: 50.67, lng: -1.21 },
        googlePlaceId: 'ChIJghi789'
      },
      folkloreSummary: 'Home to the ghost of Michael Morey, a murderer hanged in 1736.',
      isPartnerVenue: false,
      priorityRank: 10
    },
    {
      campaignId: 'h4',
      entity: { type: 'Attraction', title: 'Carisbrooke Castle', url: '' },
      location: {
        coordinates: { lat: 50.687, lng: -1.308 },
        googlePlaceId: 'ChIJjkl012'
      },
      folkloreSummary: 'The ghost of Princess Elizabeth is said to haunt the castle grounds.',
      isPartnerVenue: false,
      priorityRank: 8
    },
    {
      campaignId: 'h5',
      entity: { type: 'Venue', title: 'Osborne House', url: '' },
      location: {
        coordinates: { lat: 50.747, lng: -1.208 },
        googlePlaceId: 'ChIJmno345'
      },
      folkloreSummary: "Queen Victoria's former summer residence, with reports of spectral sightings.",
      isPartnerVenue: false,
      priorityRank: 7
    }
  ] as HauntedLocation[];
};
// --------------------------------------------------------

/**
 * Interactive Map Placeholder Component
 * In production, this would integrate with Google Maps or Mapbox
 */
const InteractiveHauntedMap: React.FC<{ markers: any[] }> = ({ markers }) => {
  const partnerCount = markers.filter(m => m.isPriority).length;
  const regularCount = markers.length - partnerCount;

  return (
    <div className="bg-gradient-to-br from-gray-900 to-gray-800 shadow-2xl rounded-lg h-[500px] p-8 flex flex-col items-center justify-center border-2 border-amber-600">
      <div className="text-center">
        <h3 className="font-display text-3xl text-amber-500 mb-4">
          🎃 Interactive Haunted Map
        </h3>
        <p className="text-lg text-gray-300 mb-6">
          Rendering {markers.length} haunted locations across the Isle of Wight
        </p>
        <div className="flex gap-6 justify-center text-sm">
          <div className="bg-amber-600/20 px-4 py-2 rounded-lg border border-amber-600">
            <span className="text-amber-400 font-bold">{partnerCount}</span>
            <span className="text-gray-300"> Partner Venues (Glowing Pins)</span>
          </div>
          <div className="bg-gray-700/50 px-4 py-2 rounded-lg border border-gray-600">
            <span className="text-gray-400 font-bold">{regularCount}</span>
            <span className="text-gray-300"> Historic Sites</span>
          </div>
        </div>
        <p className="text-xs text-gray-500 mt-4 italic">
          Partner pins will feature platinum glow effect and priority placement
        </p>
      </div>
    </div>
  );
};

/**
 * Isle of Fright Campaign Hub
 * React Server Component for Halloween seasonal content
 */
export async function HauntedHub() {
  // RSC data fetching - No hooks, direct server-side data access
  const locations = await fetchCampaignData();

  // Separate partners for priority rendering
  const partnerVenues = locations
    .filter(l => l.isPartnerVenue)
    .sort((a, b) => b.priorityRank - a.priorityRank);

  const regularContent = locations
    .filter(l => !l.isPartnerVenue)
    .sort((a, b) => b.priorityRank - a.priorityRank);

  // --- Monetization Logic: Premium Pin Styling ---
  // Partners get custom, glowing pins. Regular content gets standard pins.
  const mapMarkers = locations.map(l => ({
    ...l.location.coordinates,
    title: l.entity.title,
    // Custom prop to control map pin look (Platinum glow for partners)
    isPriority: l.isPartnerVenue
  }));

  return (
    <div className="container mx-auto py-12 px-4 max-w-7xl">
      {/* Header Section */}
      <header className="text-center mb-12">
        <h1 className="font-display text-5xl md:text-6xl text-gray-900 dark:text-gray-100 mb-4">
          🎃 Isle of Fright
        </h1>
        <p className="font-sans text-xl text-gray-700 dark:text-gray-300 max-w-3xl mx-auto">
          The Definitive Guide to Haunted Locations & Halloween Events
        </p>
        <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">
          Leverage the island's rich folklore to plan your ultimate autumn short break
        </p>
      </header>

      {/* The Hero Asset: Interactive Map */}
      <div className="mb-16">
        <InteractiveHauntedMap markers={mapMarkers} />
      </div>

      {/* Monetization Section: Partner Features */}
      <section className="mb-16">
        <h2 className="font-display text-4xl text-amber-600 dark:text-amber-500 mb-8 border-b-2 border-amber-600 pb-3 flex items-center gap-3">
          <span>👻</span>
          <span>Headline Partners & Featured Events</span>
        </h2>

        <div className="grid gap-6">
          {partnerVenues.map(venue => (
            <div
              key={venue.campaignId}
              className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 p-6 rounded-lg border-2 border-amber-500 shadow-lg hover:shadow-xl transition-shadow"
            >
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="bg-amber-500 text-white text-xs font-bold px-3 py-1 rounded-full">
                      PARTNER
                    </span>
                    <span className="text-sm text-gray-600 dark:text-gray-400">
                      {venue.entity.type}
                    </span>
                  </div>
                  <h3 className="font-sans text-2xl font-bold text-gray-900 dark:text-gray-100 mb-2">
                    {venue.entity.title}
                  </h3>
                  <p className="text-gray-700 dark:text-gray-300 italic leading-relaxed">
                    {venue.folkloreSummary}
                  </p>
                </div>

                {/* Affiliate/Premium CTA: Direct Transaction Opportunity */}
                {venue.affiliateLink && (
                  <a
                    href={venue.affiliateLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-amber-600 hover:bg-amber-700 text-white font-bold py-3 px-6 rounded-lg shadow-md hover:shadow-lg transition-all whitespace-nowrap"
                  >
                    {venue.entity.type === 'Event' ? '🎟️ Buy Tickets' : '✨ View Premium Details'}
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Standard Content Section */}
      <section>
        <h2 className="font-display text-4xl text-gray-900 dark:text-gray-100 mb-8 border-b-2 border-gray-300 dark:border-gray-700 pb-3 flex items-center gap-3">
          <span>🏰</span>
          <span>Explore All Haunted Locations</span>
        </h2>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {regularContent.map(venue => (
            <div
              key={venue.campaignId}
              className="bg-white dark:bg-gray-800 p-5 rounded-lg shadow-md hover:shadow-lg transition-shadow border border-gray-200 dark:border-gray-700"
            >
              <div className="flex items-start gap-2 mb-2">
                <span className="text-2xl">👻</span>
                <div className="flex-1">
                  <span className="text-xs text-gray-500 dark:text-gray-400 block mb-1">
                    {venue.entity.type}
                  </span>
                  <h3 className="font-sans text-lg font-semibold text-gray-900 dark:text-gray-100">
                    {venue.entity.title}
                  </h3>
                </div>
              </div>
              <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">
                {venue.folkloreSummary}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA Footer */}
      <footer className="mt-16 text-center p-8 bg-gray-100 dark:bg-gray-900 rounded-lg">
        <h3 className="font-display text-2xl text-gray-900 dark:text-gray-100 mb-3">
          Ready to Experience the Isle of Fright?
        </h3>
        <p className="text-gray-600 dark:text-gray-400 mb-6">
          Plan your haunted adventure with our AI-powered concierge
        </p>
        <button className="bg-amber-600 hover:bg-amber-700 text-white font-bold py-3 px-8 rounded-lg shadow-lg hover:shadow-xl transition-all">
          Start Planning Your Visit
        </button>
      </footer>
    </div>
  );
}
