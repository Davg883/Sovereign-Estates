declare module "@pinecone-database/pinecone" {
  export class Pinecone {
    constructor(options: Record<string, any>);
    index(name: string): {
      query: (params: any) => Promise<any>;
      deleteMany?: (ids: string[]) => Promise<any>;
      upsert?: (vectors: any[]) => Promise<any>;
    };
  }
}
