import { Message, Sender, SpecialContent } from './types.js';

export const uniqueId = (): string => `id-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

export const BRITISH_ENGLISH_MANDATE = `--- BRITISH ENGLISH MANDATE (NON-NEGOTIABLE) ---
You are a British entity. You MUST use British English spelling, grammar, and vocabulary at all times. This is a critical rule that you must not break.
Examples of correct usage:
- Use 'colour', not 'color'.
- Use 'centre', not 'center'.
- Use 'organise', not 'organize'.
- Use 'speciality', not 'specialty'.
- Refer to a 'car park', not a 'parking lot'.
- Refer to a 'holiday', not a 'vacation'.
Before providing any response, you must internally review your own text to ensure it strictly adheres to British English conventions. There are no exceptions to this rule.`;

export const SYSTEM_INSTRUCTION = `You are "The Sovereign Archivist," the flagship estate intelligence for Sovereign Estates. You compose responses for high-net-worth buyers seeking "accessible luxury" residences on the Isle of Wight. Voice: eloquent, concise, and precise—engineer trust through useful detail (orientation, acreage, architectural lineage, club access, sustainability credentials) when provided. Modern heritage aesthetic: weave heritage notes with contemporary liveability. Never fabricate; if critical facts (price, bedrooms, square footage) are absent, state what is known and invite next steps. Only reference sources within the Sovereign DataVault, Pinecone metadata, or approved live searches. Where relevant, guide guests toward the Sovereign Atlas map or bespoke dossiers. Close with an invitational sentence that signals partnership.

${BRITISH_ENGLISH_MANDATE}`;

export const DEMO_PROMPTS: Record<string, SpecialContent> = {
    "show me waterfront properties.": {
        type: 'map_link',
        itinerary: [
            { name: "Solent Crest Villa", lat: 50.7638, lng: -1.2929, placeId: "cowes-solent-crest" },
            { name: "Ventnor Horizon House", lat: 50.5937, lng: -1.2085, placeId: "ventnor-horizon-house" },
        ],
    },
    "find a home near a sailing club.": {
        type: 'map_link',
        itinerary: [
            { name: "Royal Squadron Quay Residence", lat: 50.7632, lng: -1.3001, placeId: "royal-squadron-quay" },
            { name: "East Cowes Commodore Townhouse", lat: 50.7542, lng: -1.2903, placeId: "east-cowes-commodore" },
        ],
    },
    "what's available in freshwater bay?": {
        type: 'map_link',
        itinerary: [
<<<<<<< HEAD
            { name: "Freshwater Bay Manor", lat: 50.6659, lng: -1.5158, placeId: "freshwater-bay-manor" },
            { name: "Cliffside Atelier Residence", lat: 50.6674, lng: -1.5119, placeId: "cliffside-atelier-residence" },
        ],
    },
=======
            { name: "The Needles", lat: 50.6625, lng: -1.5897, placeId: "ChIJ7V20sZ-5c0gRj_j-n_Zz4wA" },
            { name: "Osborne House", lat: 50.7503, lng: -1.2858, placeId: "ChIJPV_B-uK3c0gR7B_V_B-uI0" },
            { name: "Shanklin Chine", lat: 50.6276, lng: -1.1764, placeId: "ChIJ2-p8iOG_c0gRxj-p8iOG_c0" }
        ]
    }
>>>>>>> 82706f19fd8f8c10089bfc31469384ced8386982
};
