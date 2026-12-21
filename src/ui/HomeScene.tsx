import './home.css';

const art = import.meta.env.BASE_URL + 'sprites/home/';

/**
 * The painted valley behind the title and the setup pages. The painting fills the window; the
 * fire, the sparks, the light on the sea and the birds are pinned to places in it, so they stay
 * put at every window shape. All of it is decoration: still with reduced motion.
 */
export function HomeScene({ dim }: { dim?: boolean }) {
  return (
    <div className={dim ? 'home-scene dim' : 'home-scene'} aria-hidden="true">
      <div className="home-frame">
        <picture>
          <source media="(max-aspect-ratio: 4/5)" srcSet={art + 'valley-tall.webp'} />
          <img src={art + 'valley.webp'} alt="" decoding="async" />
        </picture>
        <i className="home-sun" />
        <i className="home-fire" />
        {[0, 1, 2, 3, 4, 5].map(i => (
          <i key={i} className="home-ember" style={{ '--i': i } as React.CSSProperties} />
        ))}
        <svg className="home-birds" viewBox="0 0 120 40">
          <path d="M8 22q7-8 12 0q5-8 12 0M44 10q6-7 10 0q4-7 10 0M58 30q5-6 9 0q4-6 9 0M88 16q5-6 8 0q4-6 8 0" />
        </svg>
      </div>
      <div className="home-shade" />
    </div>
  );
}
