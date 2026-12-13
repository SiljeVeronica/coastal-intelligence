export interface SavedAreaBounds {
  southWest: {
    lat: number;
    lon: number;
  };
  northEast: {
    lat: number;
    lon: number;
  };
}

export interface SavedArea {
  id: string;
  name: string;
  bounds: SavedAreaBounds;
  createdAt: number;
}
