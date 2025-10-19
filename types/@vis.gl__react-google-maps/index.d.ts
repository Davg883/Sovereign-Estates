declare module "@vis.gl/react-google-maps" {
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
