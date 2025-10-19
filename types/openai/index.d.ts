declare module "openai" {
  export default class OpenAI {
    constructor(options: Record<string, any>);
    embeddings: { create: (options: any) => Promise<any> };
    chat?: { completions: { create: (options: any) => Promise<any> } };
  }
}
