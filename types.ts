export interface Place {
  uri: string;
  title: string;
}

export interface DataVaultSource {
  id: string;
  title: string;
  url: string | null;
  summary: string | null;
  source: string | null;
  score: number | null;
<<<<<<< HEAD
  brain?: string | null;
  placeId?: string | null;
  loreSnippet?: string | null;
  liveFacts?: string | null;
=======
  startDate?: string | null;
  endDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
>>>>>>> 82706f19fd8f8c10089bfc31469384ced8386982
}

export enum Sender {
  User = 'user',
  AI = 'ai',
}

export type SpecialContentType = 'image' | 'video' | 'itineraries_button' | 'map_link';

export interface SpecialContent {
  type: SpecialContentType;
  src?: string;
  alt?: string;
  title?: string;
  // For map_link type, we can include itinerary data
  itinerary?: Array<{ name: string; lat: number; lng: number; placeId: string }>;
}

export interface Message {
  id: string;
  sender: Sender;
  text: string;
  specialContent?: SpecialContent;
  places?: Place[];
  sources?: DataVaultSource[];
<<<<<<< HEAD
  status?: 'pending' | 'sent' | 'error';
  error?: string | null;
=======
>>>>>>> 82706f19fd8f8c10089bfc31469384ced8386982
}
