declare module "next" {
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
