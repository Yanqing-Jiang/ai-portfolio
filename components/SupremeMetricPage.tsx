import { useLocation } from 'react-router-dom';
import React from 'react';
import { PROJECT_DATA } from '../constants';
import { ProjectHelmet } from './ProjectHelmet';
import ProjectExtras from './ProjectExtras';

const SUPREME_METRIC = PROJECT_DATA.flatMap((y) => y.projects).find((p) => p.id === 'supreme-metric');
// Bump when the embedded film changes so returning visitors bypass cached HTML.
const EMBED_SRC = '/embed/supreme-metric/index.html?v=e5c8082';

// Component: SupremeMetricPage - the canonical Supreme Metric page, mounted at
// /supreme-metric inside the site shell (header and project menu stay on top).
// Project cards and the menu open it directly; /project/supreme-metric 301s here.
// The product page itself is a set of static films under public/embed/supreme-metric
// (no build step, noindex), framed full-height. ProjectHelmet owns the canonical
// tags and JSON-LD; the visually hidden H1 and ProjectExtras below the frame give
// crawlers the facts, FAQ and related writing the frame hides from them.
const SupremeMetricPage: React.FC = () => {
  const { hash } = useLocation();
  const frame = React.useRef<HTMLIFrameElement>(null);
  // The server never receives URL fragments. Apply the target after hydration
  // and on load, covering both cached frames and slower first visits.
  const positionFilm = React.useCallback(() => {
    const target = hash === '#margin' ? 'margin' : 'overview';
    const doc = frame.current?.contentDocument;
    const section = doc?.getElementById(target);
    if (section) doc?.defaultView?.scrollTo({ top: section.offsetTop, behavior: 'instant' });
  }, [hash]);
  React.useEffect(positionFilm, [positionFilm]);

  return (
    <>
      {SUPREME_METRIC && <ProjectHelmet project={SUPREME_METRIC} />}
      <h1 className="sr-only">Supreme Metric — governed metric topology</h1>
      <div className="h-full w-full bg-black">
        <iframe
          ref={frame}
          src={EMBED_SRC}
          onLoad={positionFilm}
          title="Supreme Metric"
          className="block h-full w-full border-0"
          allow="fullscreen"
        />
      </div>
      {SUPREME_METRIC && <ProjectExtras project={SUPREME_METRIC} />}
    </>
  );
};

export default SupremeMetricPage;
