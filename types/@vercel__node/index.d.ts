declare module "@vercel/node" {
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
