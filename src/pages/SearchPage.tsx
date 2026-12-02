import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Search, TrendingUp } from 'lucide-react';
import { Button } from '../components/ui/button';
import { WorkCard } from '../components/WorkCard';
import { ErrorState, SkeletonCard } from '../components/States';
import { MainTopBar } from '../components/MainTopBar';
import { getTopWorks } from '../services/ao3';
import type { Work } from '../types/work';
import { isCancelError } from '../services/cancel';
import { notifyError } from '../lib/notify';
import { useScreenActive } from '../navigation/screen-scroll';

function Ranking({ started }: { started: boolean }) {
  const { t } = useTranslation();
  const [works, setWorks] = useState<Work[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown | null>(null);
  const ctrlRef = useRef<AbortController | null>(null);
  const aliveRef = useRef(true);
  const load = useCallback(async () => {
    ctrlRef.current?.abort();
    const ctrl = new AbortController();
    ctrlRef.current = ctrl;
    setError(null);
    setLoading(true);
    try {
      const w = await getTopWorks({ signal: ctrl.signal });
      if (aliveRef.current) setWorks(w);
    } catch (e: unknown) {
      if (!aliveRef.current || isCancelError(e)) return;
      setError(e);
      notifyError(e);
    } finally {
      if (aliveRef.current) setLoading(false);
    }
  }, []);
  /* eslint-disable react-hooks/set-state-in-effect -- busca de dados na montagem */
  useEffect(() => {
    if (!started) return;
    aliveRef.current = true;
    void load();
    return () => {
      aliveRef.current = false;
      ctrlRef.current?.abort();
    };
  }, [load, started]);
  /* eslint-enable react-hooks/set-state-in-effect */
  return (
    <div className="mt-2">
      <h2 className="mb-2.5 flex items-center gap-2 text-[17px] font-bold">
        <TrendingUp size={20} /> {t('search.ranking')}
      </h2>
      {loading && <div className="space-y-2.5"><SkeletonCard /><SkeletonCard /></div>}
      {!loading && error !== null && <ErrorState error={error} onRetry={() => void load()} retryLabel={t('search.retry')} />}
      {!loading && !error && (
        <div className="space-y-5">
          {works.map((item, i) => <WorkCard key={item.id} work={item} rank={i + 1} />)}
        </div>
      )}
    </div>
  );
}

export function SearchPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  // A aba Explorar fica montada desde o início, mas o ranking só é buscado
  // quando ela aparece pela primeira vez. Isso tira uma requisição de rede
  // (e o trabalho de parse) do caminho crítico da abertura do app.
  const active = useScreenActive();
  const [started, setStarted] = useState(active);
  /* eslint-disable react-hooks/set-state-in-effect -- inicia o ranking na primeira aparição da aba */
  useEffect(() => {
    if (active) setStarted(true);
  }, [active]);
  /* eslint-enable react-hooks/set-state-in-effect */
  return (
    <>
      <MainTopBar
        title={t('search.title')}
        right={
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate('/search/q')}
            aria-label={t('search.find_works')}
          >
            <Search size={20} />
          </Button>
        }
      />
      <div className="content-col px-4 pb-[var(--nav-bottom-space)] pt-4">
        <Ranking started={started} />
      </div>
    </>
  );
}
