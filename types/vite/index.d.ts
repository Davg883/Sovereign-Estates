declare module "vite" {
  export interface UserConfig {
    plugins?: any[];
    define?: Record<string, any>;
    resolve?: Record<string, any>;
  }
  export type PluginOption = any;
  export function defineConfig<T extends UserConfig = UserConfig>(config: T | ((env: any) => T)): T | ((env: any) => T);
  export function loadEnv(mode: string, root: string, prefix?: string): Record<string, string>;
}
