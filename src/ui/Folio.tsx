import { ERAS, TECHS, ageOf } from '../data/techs.ts';
import { artUrl } from '../render/art.ts';
import { reducedMotion } from '../render/fx.ts';
import { sceneOf } from './eventScenes.ts';
import { settings } from './settings.ts';
import './folio.css';

const banners: Record<string, string> = {
  land: 'economy',
  harvest: 'economy',
  war: 'war',
  general: 'war',
  bandits: 'war',
  incident: 'war',
  faith: 'religion',
  knowledge: 'knowledge',
  scholars: 'knowledge',
  comet: 'cosmology',
  trade: 'seafaring',
  merchants: 'seafaring',
  founders: 'arts',
  court: 'politics',
  marriage: 'politics',
};

/** A landscape engraved on the page behind the era's painted settlement. */
export function Folio({
  techs,
  subject,
  caption,
  event,
}: {
  techs: string[];
  subject: string;
  caption: string;
  /** the event shown: its own painted scene takes the page, if it has been drawn */
  event?: string;
}) {
  const key = event && sceneOf(event);
  const scene = key && artUrl('scene/' + key);
  const era = ageOf(techs);
  const domain = banners[subject] ?? 'society';
  const port = domain === 'seafaring' ? 'port-' : '';
  const art = artUrl('city/' + port + ['', 'village', 'town', 'city', 'city', 'metropolis'][era]);
  const banner = artUrl('banner/' + domain);
  return (
    <div
      className={scene ? 'folio folio-painted' : 'folio'}
      style={{ animationDuration: reducedMotion() ? '0s' : 300 / settings().animSpeed + 'ms' }}
    >
      {scene && <img className="folio-scene" src={scene} alt="" />}
      {!scene && (
        <svg viewBox="0 0 520 110" preserveAspectRatio="none" aria-hidden="true">
          <circle cx="355" cy="49" r="35" fill="#f6d789" />
          <path
            fill="#b6b397"
            d="M0 55L50 30 100 60 138 42 200 59 300 25 353 56 400 40 450 58 500 28 520 40V110H0Z"
          />
          <path
            fill="#798c7c"
            d="M0 52L50 65 109 50 157 67 225 51 320 70 410 49 465 60 520 40V110H0Z"
          />
          <path fill="#44716d" d="M0 50Q60 46 160 81L302 88Q468 59 520 54V110H0Z" />
          <path fill="#263e42" d="M0 66Q200 58 390 107L520 68V110H0Z" />
          <path
            fill="none"
            stroke="#384c47"
            strokeWidth="1.6"
            d="M242 22q5 0 7 4q2-5 10-6M263 30q5-2 7 2q2-5 8-5M218 31q4-1 6 3q1-5 7-5"
          />
          {Array.from({ length: 10 }, (_, i) => (
            <path
              key={i}
              stroke="#e2bd7c"
              opacity=".5"
              d={`M0 ${66 + i * 5}Q170 ${60 + i * 5} 370 110`}
              fill="none"
            />
          ))}
        </svg>
      )}
      {!scene && art && <img className="folio-city" src={art} alt="" />}
      {banner && <img className="folio-standard" src={banner} alt="" />}
      <span>{caption}</span>
    </div>
  );
}

/** Follow the same localized news strings as the existing report links. */
export function milestone(lines: string[]) {
  const age = lines.find(l => l.startsWith('A new age:'));
  if (age) {
    const name = ERAS.find(n => n && age.includes(n));
    if (name) return { label: 'A new age', name, art: 'era/' + name.toLowerCase() };
  }
  const wonder = lines.find(l => l.includes(' is complete in '));
  if (wonder)
    return { label: 'World wonder', name: wonder.split(' is complete in ')[0], art: 'banner/arts' };
  const discovery = lines.find(l => l.startsWith('Research complete: '));
  if (discovery) {
    const tech = Object.values(TECHS).find(t =>
      discovery.startsWith('Research complete: ' + t.name + '.'),
    );
    if (tech) return { label: 'Research complete', name: tech.name, art: 'tech/' + tech.id };
  }
}

export function Milestone({ entry }: { entry: NonNullable<ReturnType<typeof milestone>> }) {
  const art = artUrl(entry.art);
  return (
    <div className={entry.label === 'Research complete' ? 'milestone' : 'milestone grand'}>
      {art && (
        <span className="milestone-art">
          <img src={art} alt="" />
        </span>
      )}
      <div>
        <small>{entry.label}</small>
        <strong>{entry.name}</strong>
      </div>
    </div>
  );
}

export function ReportHeading({ lines }: { lines: string[] }) {
  const entry = milestone(lines);
  return entry ? <Milestone entry={entry} /> : null;
}
