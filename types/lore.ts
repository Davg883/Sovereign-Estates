export interface LoreRecord {
  loreId: string;
  sourceDocument: string;
  topic: string;
  content: string;
  associatedPlaceIds: string[];
  tags: string[];
  category?: string | null;
  summary?: string | null;
  createdAt?: string | null;
}

export type LoreRecordInput = Omit<LoreRecord, 'loreId'> & {
  loreId?: string;
};
