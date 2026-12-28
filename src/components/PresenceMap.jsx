import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { FaEarthAfrica, FaPlane } from 'react-icons/fa6';
import { internationalReach } from '../data/nav';
import Reveal from './Reveal';
import { useT } from '../i18n/LanguageContext';
import './PresenceMap.css';

const PresenceMapCanvas = lazy(() => import('./PresenceMapCanvas'));

export default function PresenceMap() {
  const t = useT();
  const mapRef = useRef(null);
  const [near, setNear] = useState(false);

  // The map is only downloaded when the visitor gets close to it.
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        observer.disconnect();
      },
      { rootMargin: '600px 0px' }
    );
    observer.observe(mapRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <Reveal className="presence-map-wrap">
      <div className="presence-map-shell">
        <div className="presence-map-leaflet" ref={mapRef}>
          {near && (
            <Suspense fallback={null}>
              <PresenceMapCanvas />
            </Suspense>
          )}
        </div>

        <div className="presence-intl-panel">
          <div className="presence-intl-head">
            <FaEarthAfrica size={16} />
            <span>{t('presence.intlTitle')}</span>
          </div>
          <p className="presence-intl-sub">{t('presence.intlSub')}</p>
          <div className="presence-intl-list">
            {internationalReach.map((r) => (
              <div className="presence-intl-card" key={r.region}>
                <span className="presence-intl-line" aria-hidden="true" />
                <FaPlane size={13} className="presence-intl-icon" />
                <div>
                  <strong>{r.key ? t(`presence.regions.${r.key}.name`) : r.region}</strong>
                  <small>{r.key ? t(`presence.regions.${r.key}.desc`) : r.desc}</small>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Reveal>
  );
}
