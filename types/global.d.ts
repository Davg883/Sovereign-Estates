declare module '@vis.gl/react-google-maps' {
  export const APIProvider: any;
  export const useApiIsLoaded: any;
  export const useMapsLibrary: (...args: any[]) => any;
  export namespace marker {
    export class AdvancedMarkerElement {
      constructor(options: Record<string, any>);
      addListener(event: string, handler: (...args: any[]) => void): void;
      map: any;
    }
  }
}

declare module '@vercel/node' {
  export interface VercelRequest {
    method?: string;
    body?: any;
    headers: Record<string, string | string[] | undefined>;
  }

  export interface VercelResponse {
    status: (code: number) => VercelResponse;
    json: (body: any) => VercelResponse;
    send?: (body: any) => VercelResponse;
    end: (body?: any) => void;
    setHeader: (name: string, value: string | readonly string[]) => void;
  }
}

declare module '@pinecone-database/pinecone' {
  export class Pinecone {
    constructor(options: Record<string, any>);
    index(name: string): {
      query: (params: any) => Promise<any>;
      deleteMany?: (ids: string[]) => Promise<any>;
      upsert?: (vectors: any[]) => Promise<any>;
    };
  }
}

declare module 'openai' {
  export default class OpenAI {
    constructor(options: Record<string, any>);
    embeddings: { create: (options: any) => Promise<any> };
  }
}

declare module 'next' {
  export interface NextApiRequest {
    method?: string;
    body?: any;
    headers: Record<string, string | string[] | undefined>;
  }

  export interface NextApiResponse<T = any> {
    status: (code: number) => NextApiResponse<T>;
    json: (body: T) => NextApiResponse<T>;
    setHeader: (name: string, value: string | readonly string[]) => void;
  }
}
declare module 'vite' {
  export interface UserConfig {
    plugins?: any[];
    define?: Record<string, any>;
    resolve?: Record<string, any>;
  }
  export type PluginOption = any;
  export function defineConfig<T extends UserConfig = UserConfig>(config: T): T;
  export function loadEnv(mode: string, root: string, prefix?: string): Record<string, string>;
}

declare module '*.module.css';

declare global {
  interface Window {
    google: any;
  }
  const google: any;
}

export {};

declare namespace google {
  const maps: any;
}
