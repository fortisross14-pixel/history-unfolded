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

function Compass() {
  return (
    <svg
      className="atlas-rose"
      viewBox="-64 -64 128 128"
      fill="none"
      stroke="currentColor"
      aria-hidden
    >
      <circle r="42" strokeDasharray="1.2 3.2" strokeWidth="6" />
      <circle r="47" />
      <circle r="37" />
      {Array.from({ length: 8 }, (_, i) => (
        <g key={i} transform={`rotate(${45 * i}) scale(${i % 2 ? 0.61 : 1})`}>
          <path fill="#163840" d="M-8 -8L0 -62L8 -8L0 0Z" />
          <path fill="currentColor" d="M0 0L0 -62L8 -8Z" />
        </g>
      ))}
      <circle r="8" fill="#962f21" strokeWidth="2" />
    </svg>
  );
}

// A portolan frontispiece. All parts are decorative so the title remains searchable text.
export function Atlas() {
  const art = import.meta.env.BASE_URL + 'sprites/art/';
  return (
    <div className="atlas-front">
      <svg className="atlas-chart" viewBox="0 0 600 800" preserveAspectRatio="none" aria-hidden>
        <defs>
          <pattern id="graticule" width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M0 60V0H60" fill="none" stroke="#ecd696" strokeOpacity=".29" />
          </pattern>
          <pattern id="waves" width="39" height="24" patternUnits="userSpaceOnUse">
            <path
              d="M1 7q4 4 8 0q4 4 8 0M20 17q4 4 8 0q4 4 8 0"
              fill="none"
              stroke="#98c7bd"
              strokeOpacity=".16"
            />
          </pattern>
          <path
            id="peninsula"
            d="M-8 398L20 409L33 424L48 419L60 431L53 452L85 472L92 467L121 475L129 496L156 502L159 517L145 526L162 531L158 550L116 558L91 550L53 554L40 570L35 583L42 595L23 615L-8 611Z M36 632L50 613L64 618L57 641L41 650Z M184 526L196 521L199 530L188 534Z M615 440L593 460L596 477L571 497L554 487L522 499L529 513L518 529L536 532L548 520L577 532L585 560L562 592L535 593L519 609L473 622L448 648L428 645L423 659L437 664L431 675L407 685L371 682L347 708L362 716L348 724L346 745L316 758L306 777L282 777L257 804H615Z M381 644L397 637L410 640L402 660L387 666L378 656Z"
          />
        </defs>
        <path d="M0 0H600V800H0Z" fill="url(#graticule)" />
        <path d="M0 400H600V800H0Z" fill="url(#waves)" />
        <g stroke="#e3c486" strokeOpacity=".27">
          {Array.from({ length: 12 }, (_, i) => (
            <path
              key={i}
              d="M-680 145H1280"
              transform={`rotate(${15 * i} 300 145)`}
              strokeWidth=".7"
            />
          ))}
        </g>
        <g stroke="#b8d7bd" fill="none" strokeLinejoin="round">
          {[30, 19, 9].map(n => (
            <use href="#peninsula" key={n} strokeWidth={n} opacity=".1" />
          ))}
          <use href="#peninsula" stroke="#efcc83" strokeWidth="2" fill="#978853" />
          <use href="#peninsula" stroke="#533313" strokeDasharray="2 4" fill="url(#graticule)" />
        </g>
        <path
          d="M124 536C70 701 405 483 482 671"
          stroke="#fbdfa3"
          strokeWidth="2"
          strokeDasharray="6 6"
          fill="none"
        />
      </svg>
      <Compass />
      <h1>
        History <span>Unfolded</span>
      </h1>
      <img className="atlas-west" alt="" src={art + 'city/port-city.webp'} />
      <img className="atlas-east" alt="" src={art + 'wonder/hanging-gardens.webp'} />
      <img className="atlas-fleet" alt="" src={art + 'ship/galleon.webp'} />
    </div>
  );
}
