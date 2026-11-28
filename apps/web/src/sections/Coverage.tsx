import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { api, ApiError, formatNumber, formatUsd, type Coverage as CoverageData, type LatLng, type TravelEstimate } from '../api';
import { ui } from '../i18n';
import { content } from '../content';
import { ApiWakingNotice } from '../components/ApiWakingNotice';

const MapView = lazy(() => import('../components/MapView'));

interface Props {
  /** false: solo zona de cobertura (cotizador oculto): sin clic, sin distancia ni viático. */
  interactive: boolean;
  point: LatLng | null;
  onPointChange: (point: LatLng | null) => void;
}

/** Hook: true cuando el elemento se acerca al viewport (carga diferida del mapa). */
function useNearViewport<T extends Element>(margin = '300px') {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near || !ref.current) return;
    if (typeof IntersectionObserver === 'undefined') {
      setNear(true);
      return;
    }
    const obs = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setNear(true), {
      rootMargin: margin,
    });
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, [near, margin]);
  return { ref, near };
}

export function Coverage({ interactive, point, onPointChange }: Props) {
  const { coverage } = content;
  const { ref, near } = useNearViewport<HTMLDivElement>();
  const [base, setBase] = useState<CoverageData | null>(null);
  const [estimate, setEstimate] = useState<TravelEstimate | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!near) return;
    api.coverage().then(setBase).catch(() => setBase(null));
  }, [near]);

  useEffect(() => {
    if (!interactive || !point) {
      setEstimate(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .travelEstimate(point)
      .then((r) => !cancelled && setEstimate(r))
      .catch((e: unknown) => {
        if (cancelled) return;
        setEstimate(null);
        setError(e instanceof ApiError ? e.message : ui.coverage.cannotCalc);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [interactive, point]);

  return (
    <section id="cobertura" className="section bg-background" aria-labelledby="cobertura-titulo">
      <div className="container-page grid gap-10 lg:grid-cols-[1fr_2fr]">
        <div>
          <p className="eyebrow">{coverage.eyebrow}</p>
          <h2 id="cobertura-titulo" className="heading">
            {coverage.title}
          </h2>
          <p className="mt-4 text-lg text-text-secondary">{coverage.text}</p>

          {/* Distancia y viático: solo con el cotizador visible (Ajustes → "Mostrar cotizador"). */}
          {interactive && (
            <>
            <div className="mt-8 rounded-lg border border-border bg-surface p-5" aria-live="polite">
              <ApiWakingNotice />
              {!point && !error && <p className="text-text-secondary">{ui.coverage.notChosen}</p>}
              {loading && <p>{ui.coverage.calculating}</p>}
              {error && (
                <p className="font-semibold text-error" role="alert">
                  <span aria-hidden="true">⚠ </span>
                  {error}
                </p>
              )}
              {estimate && !loading && (
                <dl className="grid grid-cols-2 gap-4" data-testid="travel-estimate">
                  <div>
                    <dt className="text-sm text-text-secondary">{ui.coverage.distance}</dt>
                    <dd className="text-2xl font-bold">{formatNumber(estimate.distanceKm)} km</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-text-secondary">{ui.coverage.travelPerVisit}</dt>
                    <dd className="text-2xl font-bold">{formatUsd(estimate.travelCostPerVisit)}</dd>
                  </div>
                </dl>
              )}
              {point && (
                <div className="mt-4 flex flex-wrap gap-3">
                  <a href="#cotizador" className="btn-primary">
                    {ui.coverage.useInQuoter}
                  </a>
                  <button type="button" className="btn-secondary" onClick={() => onPointChange(null)}>
                    {ui.coverage.clearLocation}
                  </button>
                </div>
              )}
            </div>
            <p className="mt-4 text-sm text-text-secondary">{coverage.viaticoNote}</p>
            <p className="mt-2 text-sm text-text-secondary">
              {ui.coverage.cantUseMapBefore}{' '}
              <a href="#contacto" className="font-semibold text-primary underline">{ui.coverage.cantUseMapLink}</a>{' '}
              {ui.coverage.cantUseMapAfter}
            </p>
            </>
          )}
        </div>

        <div ref={ref}>
          {near ? (
            <Suspense fallback={<MapPlaceholder text={ui.coverage.mapLoading} />}>
              {interactive ? (
                <MapView
                  base={base}
                  point={point}
                  onPick={(p) => {
                    setError(null);
                    onPointChange(p);
                  }}
                  onOutside={() => setError(ui.coverage.outside)}
                />
              ) : (
                <MapView base={base} point={null} />
              )}
            </Suspense>
          ) : (
            <MapPlaceholder text={ui.coverage.mapLater} />
          )}
        </div>
      </div>
    </section>
  );
}

function MapPlaceholder({ text }: { text: string }) {
  return (
    <div className="flex h-[420px] items-center justify-center rounded-lg border border-border bg-surface text-text-secondary md:h-[520px]">
      {text}
    </div>
  );
}
