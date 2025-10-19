declare namespace google {
  namespace maps {
    interface MapOptions {
      center?: any;
      zoom?: number;
      disableDefaultUI?: boolean;
      zoomControl?: boolean;
      mapId?: string;
      styles?: any;
    }

    class Map {
      constructor(element: Element, options: MapOptions);
      setCenter(latLng: any): void;
      setZoom(zoom: number): void;
      fitBounds(bounds: any, padding?: number): void;
      panTo(latLng: any): void;
    }

    class InfoWindow {
      constructor(options?: any);
      setContent(content: any): void;
      setPosition(position: any): void;
      open(options: { map: Map }): void;
      close(): void;
    }

    class LatLngBounds {
      constructor(sw?: any, ne?: any);
      extend(latLng: any): void;
    }

    namespace event {
      function clearInstanceListeners(instance: any): void;
    }

    namespace marker {
      class AdvancedMarkerElement {
        constructor(options: Record<string, any>);
        addListener(event: string, handler: (...args: any[]) => void): void;
        map: Map | null;
      }
    }
  }
}
