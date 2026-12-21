import type { MapType } from '../engine/types.ts';

// Tiny cartouches intentionally depict map families, not a particular generated seed.
const outlines: Record<MapType, string> = {
  continents:
    'M4 9L10 5L22 7L19 15L14 17L11 27L6 23L7 15Z M29 4L39 10L35 15L39 22L27 26L24 17L29 13L25 8Z',
  pangaea: 'M4 14L10 7L19 9L25 4L37 8L39 17L35 21L28 20L24 27L11 25L13 20L7 19Z',
  archipelago:
    'M4 8L14 6L11 13L6 14Z M16 10L23 5L26 8L22 13Z M30 9L37 11L35 18L31 15Z M10 19L16 16L18 22L12 26Z M23 18L27 16L31 24L24 26Z',
  'inland-sea': 'M4 7L22 4L39 8L36 25L20 27L6 24Z M12 12L15 19L21 18L26 22L32 14L23 10Z',
  highlands: 'M4 24L14 9L17 14L23 4L29 15L32 12L39 24Z M11 21L19 17L23 10L27 18L24 16L21 21Z',
  random: 'M21 2L24 12L37 16L24 19L21 29L18 19L5 16L18 12Z M21 8V16H30L21 18V24L19 16H12L21 14Z',
};

export function MapPlate({ type }: { type: MapType }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 42 32" className="map-plate">
      <path
        d={outlines[type]}
        fillRule="evenodd"
        fill="#efd299"
        stroke="#82541e"
        strokeWidth=".8"
      />
    </svg>
  );
}
