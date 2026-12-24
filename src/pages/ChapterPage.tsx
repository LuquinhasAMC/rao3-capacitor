import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft, BookOpen, CaseSensitive, Check, ChevronLeft, ChevronRight, Languages,
  Maximize2, Minimize2, Minus, MoreVertical, Plus, RefreshCw,
} from 'lucide-react';
import { Button } from '../components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { ProgressRing } from '../components/ProgressRing';
import { ChapterNavControl } from '../components/ChapterNavControl';
import { useWideNav } from '../hooks/useWideNav';
import { cn } from '../lib/utils';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '../components/ui/dropdown-menu';
import { Loading, EmptyState, ErrorState } from '../components/States';
import { useChapter } from '../hooks/useChapter';
import { useSettingsStore } from '../store/useSettingsStore';
import { useReaderStore, readerFontStack } from '../store/useReaderStore';
import { useTranslationStore } from '../store/useTranslationStore';
import { useReaderUiStore } from '../store/useReaderUiStore';
import { useWorkStore } from '../store/useWorkStore';
import { prefetchChapter } from '../services/ao3';
import { cache } from '../services/cache';
import { extractRichBlocks } from '../utils/html';
import type { RichOutBlock } from '../services/translator';
import type { ChapterContent } from '../types/chapter';
import type { WorkDetail } from '../types/work';
import { notifyError } from '../lib/notify';
import { ao3LanguageToCode } from '../services/translator';

/** Título da obra + nº do capítulo + idioma via favoritos/detalhe em cache (sem rede). */
function resolveProgressMeta(workId: string, chapterId: string): { workTitle?: string; chapterNumber?: number } {
  try {
    const favTitle = useWorkStore.getState().favoriteWorks[workId]?.title;
    const detail = cache.getWork(workId) as WorkDetail | null;
    const entry = detail?.chapters.find((c) => c.id === chapterId);
    return {
      workTitle: favTitle ?? detail?.title ?? undefined,
      chapterNumber: entry?.index,
    };
  } catch {
    return {};
  }
}

function resolveSourceLang(workId: string): string {
  try {
    const detail = cache.getWork(workId) as WorkDetail | null;
    if (detail?.language) return ao3LanguageToCode(detail.language);
  } catch { /* segue */ }
  return 'en';
}

export function ChapterPage() {
  const { chapterId } = useParams();
  const [params] = useSearchParams();
  const workId = params.get('workId') ?? '';
  const { t } = useTranslation();
  const { chapter, loading, error, reload } = useChapter(workId, chapterId ?? '');

  if (loading) return <div className="content-col px-4 pb-[var(--nav-bottom-space)] pt-6"><Loading /></div>;
  if (error || !chapter) {
    return (
      <div className="content-col px-4 pb-[var(--nav-bottom-space)] pt-6">
        {error ? (
          <ErrorState error={error} onRetry={() => void reload()} retryLabel={t('common.retry')} />
        ) : (
          <EmptyState icon={<RefreshCw size={40} />} message={t('chapter.fail')} actionLabel={t('common.retry')} onAction={() => void reload()} />
        )}
      </div>
    );
  }
  // Remonta tudo ao trocar de capítulo: sem estado vazado entre capítulos.
  return <ChapterReader key={chapter.id} chapter={chapter} workId={workId} />;
}

function ChapterReader({ chapter, workId }: { chapter: ChapterContent; workId: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const updateProgress = useWorkStore((s) => s.updateReadingProgress);
  const history = useWorkStore((s) => s.history);
  const dataSaver = useSettingsStore((s) => s.dataSaverMode);
  const defaultTranslationLanguage = useSettingsStore((s) => s.defaultTranslationLanguage);
  const reader = useReaderStore();
  const translateParagraphs = useTranslationStore((s) => s.translateBlocks);
  const downloadedModels = useTranslationStore((s) => s.downloadedModels);
  const translationTarget = downloadedModels[defaultTranslationLanguage]
    ? defaultTranslationLanguage
    : Object.keys(downloadedModels)[0];
  const hasTranslationModel = Object.keys(downloadedModels).length > 0;
  const fullscreen = useReaderUiStore((s) => s.fullscreen);
  const setFullscreen = useReaderUiStore((s) => s.setFullscreen);
  const wide = useWideNav();

  const saved = history.find((h) => h.workId === workId && h.lastChapterId === chapter.id);
  const workEntry = history.find((h) => h.workId === workId);
  const savedChapterPct = workEntry?.chapterProgress?.[chapter.id];
  const sourceLang = resolveSourceLang(workId);
  // Número do capítulo + se é one-shot (via detalhe em cache; desconhecido = mostra o controle).
  const navDetail = (() => {
    try {
      return cache.getWork(workId) as WorkDetail | null;
    } catch {
      return null;
    }
  })();
  // O detalhe em cache pode não existir (link direto para o capítulo); o
  // próprio capítulo já traz o número, então ele é o fallback.
  const navNumber = navDetail?.chapters.find((c) => c.id === chapter.id)?.index ?? chapter.number;
  const isOneshot = (navDetail?.nChapters ?? 2) <= 1;
  const [progress, setProgress] = useState(0);
  const progressRef = useRef(0);
  // Atualiza o estado só quando o percentual exibido (inteiro) muda. O valor
  // exato continua no ref para salvar o progresso; sem isso, cada pixel de
  // rolagem re-renderizava a árvore inteira do capítulo.
  const commitProgress = useCallback((value: number) => {
    const clamped = Math.min(100, Math.max(0, value));
    progressRef.current = clamped;
    setProgress((current) => (Math.round(current) === Math.round(clamped) ? current : clamped));
  }, []);
  const [showFont, setShowFont] = useState(false);
  const [translatedBlocks, setTranslatedBlocks] = useState<RichOutBlock[] | null>(null);
  const [translating, setTranslating] = useState(false);
  const [trCount, setTrCount] = useState<{ done: number; total: number } | null>(null);
  const [floatVisible, setFloatVisible] = useState(false);
  const [confirmNav, setConfirmNav] = useState<'prev' | 'next' | null>(null);
  const textScrollerRef = useRef<HTMLDivElement>(null);
  const lastSavedRef = useRef(savedChapterPct ?? saved?.progressPercent ?? 0);
  const restoredRef = useRef<string | null>(null);
  const floatTimer = useRef(0);

  // Sai do fullscreen ao sair da tela.
  useEffect(() => () => setFullscreen(false), [setFullscreen]);

  // Grava o avanço com título e nº do capítulo.
  const persistProgress = useCallback(
    (p: number) => {
      if (p < 1) return;
      lastSavedRef.current = p;
      const resolved = resolveProgressMeta(workId, chapter.id);
      updateProgress({
        workId,
        lastChapterId: chapter.id,
        lastReadAt: new Date().toISOString(),
        progressPercent: p,
        workTitle: saved?.workTitle ?? resolved.workTitle,
        chapterNumber: saved?.chapterNumber ?? resolved.chapterNumber,
        chapterProgress: { [chapter.id]: p },
      });
    },
    [updateProgress, workId, chapter.id, saved?.workTitle, saved?.chapterNumber],
  );

  // O histórico inteiro é serializado no localStorage a cada gravação e a
  // atualização re-renderiza tudo o que assina a store — inclusive a aba que
  // ficou montada atrás do leitor. Gravar a cada 1% de rolagem fazia isso
  // várias vezes por segundo, travando a leitura. O valor exato continua no
  // progressRef; aqui a gravação é agrupada (no máximo uma a cada 1,5s) e
  // forçada ao sair do capítulo / mandar o app para segundo plano.
  const saveTimer = useRef(0);
  useEffect(() => {
    if (progressRef.current - lastSavedRef.current < 1) return;
    if (saveTimer.current) return;
    saveTimer.current = window.setTimeout(() => {
      saveTimer.current = 0;
      const p = progressRef.current;
      if (p - lastSavedRef.current >= 1) persistProgress(p);
    }, 1500);
  }, [progress, persistProgress]);

  useEffect(() => {
    const flush = () => {
      if (saveTimer.current) {
        window.clearTimeout(saveTimer.current);
        saveTimer.current = 0;
      }
      const p = progressRef.current;
      if (p - lastSavedRef.current >= 1) persistProgress(p);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      flush();
    };
  }, [persistProgress]);

  // Restaura a posição salva ao abrir o capítulo (1x por capítulo).
  // Sem rolagem possível (texto curto), conta como 100% lido.
  useEffect(() => {
    if (restoredRef.current === chapter.id) return;
    restoredRef.current = chapter.id;
    const savedPct = savedChapterPct ?? saved?.progressPercent ?? 0;
    const id = window.setTimeout(() => {
      const el = textScrollerRef.current;
      if (!el) return;
      const max = el.scrollHeight - el.clientHeight;
      if (max <= 0) {
        commitProgress(100);
        lastSavedRef.current = 100;
        return;
      }
      if (savedPct <= 1) return;
      el.scrollTop = (savedPct / 100) * max;
      commitProgress(savedPct);
      lastSavedRef.current = savedPct;
    }, 80);
    return () => window.clearTimeout(id);
  }, [chapter.id, saved?.progressPercent, savedChapterPct, commitProgress]);

  // Pré-carrega o próximo capítulo em segundo plano (respeita economia de dados).
  // Cancelado se sair da tela antes de terminar.
  useEffect(() => {
    if (!chapter.nextChapterId || dataSaver) return;
    const nextId = chapter.nextChapterId;
    const ctrl = new AbortController();
    const id = window.setTimeout(() => {
      void prefetchChapter(workId, nextId, { signal: ctrl.signal }).catch(() => undefined);
    }, 2500);
    return () => {
      window.clearTimeout(id);
      ctrl.abort();
    };
  }, [chapter.id, chapter.nextChapterId, workId, dataSaver]);

  useEffect(
    () => () => {
      if (floatTimer.current) window.clearTimeout(floatTimer.current);
    },
    [],
  );

  // Mantém a tela ligada durante a leitura (se ativado nos ajustes).
  const keepAwake = useReaderStore((s) => s.keepAwake);
  useEffect(() => {
    if (!keepAwake) return;
    let lock: { release?: () => Promise<void> } | null = null;
    let alive = true;
    (async () => {
      try {
        const wl = (
          navigator as Navigator & {
            wakeLock?: { request: (kind: string) => Promise<{ release?: () => Promise<void> }> };
          }
        ).wakeLock;
        const acquired = await wl?.request('screen');
        if (!alive) {
          await acquired?.release?.();
          return;
        }
        lock = acquired ?? null;
      } catch { /* sem suporte neste aparelho */ }
    })();
    return () => {
      alive = false;
      void lock?.release?.();
    };
  }, [keepAwake]);

  // A % exibida acompanha a fonte atual (recalcula sem precisar rolar).
  useEffect(() => {
    const el = textScrollerRef.current;
    if (!el) return;
    const max = el.scrollHeight - el.clientHeight;
    commitProgress(max > 0 ? (el.scrollTop / max) * 100 : 100);
  }, [reader.fontSize, reader.fontFamily, reader.lineHeight, commitProgress]);

  const enterFullscreen = () => {
    setShowFont(false);
    setFloatVisible(false);
    setFullscreen(true);
  };
  const exitFullscreen = () => {
    if (floatTimer.current) window.clearTimeout(floatTimer.current);
    setFloatVisible(false);
    setFullscreen(false);
  };

  // A rolagem é lida uma única vez por frame, direto do DOM: o evento `scroll`
  // chega acima da taxa de quadros do aparelho e cada leitura de
  // scrollHeight/clientHeight pode forçar um recálculo de layout. Com o
  // listener passivo + rAF, o texto acompanha o dedo e o layout é lido no
  // máximo 60/120 vezes por segundo.
  useEffect(() => {
    const el = textScrollerRef.current;
    if (!el) return;
    let frame = 0;
    let lastTop = -1;
    const read = () => {
      frame = 0;
      const top = el.scrollTop;
      if (top === lastTop) return;
      lastTop = top;
      const max = el.scrollHeight - el.clientHeight;
      commitProgress(max > 0 ? (top / max) * 100 : 100);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    el.addEventListener('scroll', schedule, { passive: true });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      el.removeEventListener('scroll', schedule);
    };
  }, [commitProgress]);

  const pokeFloatButton = () => {
    setFloatVisible(true);
    if (floatTimer.current) window.clearTimeout(floatTimer.current);
    floatTimer.current = window.setTimeout(() => setFloatVisible(false), 3000);
  };

  const onContentClick = (e: React.MouseEvent) => {
    if (fullscreen) {
      pokeFloatButton();
      return;
    }
    const anchor = (e.target as HTMLElement | null)?.closest?.('a');
    if (!anchor) return;
    e.preventDefault();
    e.stopPropagation();
    const href = anchor.getAttribute('href') ?? '';
    // Notas de rodapé/cabeçalho (#id): rola até o trecho em vez de navegar.
    if (href.startsWith('#') && href.length > 1) {
      const target = textScrollerRef.current?.querySelector(`[id="${CSS.escape(href.slice(1))}"]`);
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const onToggleTranslate = async () => {
    if (translatedBlocks) {
      setTranslatedBlocks(null);
      return;
    }
    if (!translationTarget) {
      notifyError(new Error(t('chapter.no_translation_models')));
      return;
    }
    const blocks = extractRichBlocks(chapter.html);
    if (blocks.length === 0) return;
    setTranslating(true);
    setTrCount({ done: 0, total: blocks.length });
    try {
      const out = await translateParagraphs(blocks, translationTarget, sourceLang, (done, total) =>
        setTrCount({ done, total }),
      );
      setTranslatedBlocks(out);
    } catch (e: unknown) {
      notifyError(e);
    } finally {
      setTranslating(false);
      setTrCount(null);
    }
  };

  const goNextChapter = () => {
    if (chapter.nextChapterId) {
      navigate(`/chapter/${chapter.nextChapterId}?workId=${workId}`, { replace: true });
    }
  };
  const goPrevChapter = () => {
    if (chapter.prevChapterId) {
      navigate(`/chapter/${chapter.prevChapterId}?workId=${workId}`, { replace: true });
    }
  };
  // Troca de capítulo: direto só se terminou de ler, senão confirma antes.
  const requestNav = (dir: 'prev' | 'next') => {
    if (progress >= 95) {
      if (dir === 'prev') goPrevChapter();
      else goNextChapter();
    } else {
      setConfirmNav(dir);
    }
  };
  const confirmNavGo = () => {
    if (!confirmNav) return;
    const go = confirmNav === 'prev' ? goPrevChapter : goNextChapter;
    setConfirmNav(null);
    go();
  };

  // Sombreado próprio do visualizador: some no topo ao chegar ao início e
  // embaixo ao chegar ao fim, na cor de fundo do texto e mais leve que o da tela.
  const topFadeRef = useRef<HTMLDivElement>(null);
  const bottomFadeRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = textScrollerRef.current;
    if (!el) return;
    let frame = 0;
    const apply = () => {
      frame = 0;
      const max = el.scrollHeight - el.clientHeight;
      const atTop = el.scrollTop <= 1;
      const atBottom = max <= 0 || el.scrollTop >= max - 1;
      topFadeRef.current?.classList.toggle('opacity-0', atTop);
      bottomFadeRef.current?.classList.toggle('opacity-0', atBottom);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    apply();
    el.addEventListener('scroll', schedule, { passive: true });
    const ro = new ResizeObserver(schedule);
    ro.observe(el);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      el.removeEventListener('scroll', schedule);
      ro.disconnect();
    };
  }, [chapter.id, translatedBlocks]);

  const typo = {
    fontSize: reader.fontSize,
    lineHeight: reader.lineHeight,
    fontFamily: readerFontStack(reader.fontFamily),
    textAlign: reader.textAlign,
    overflowWrap: 'break-word' as const,
  };

  return (
    <div
      className="relative flex h-full flex-col overflow-hidden bg-background text-foreground"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      <div
        className={`overflow-hidden transition-[max-height,opacity] duration-300 ${fullscreen ? 'max-h-0 opacity-0' : 'max-h-40 opacity-100'}`}
      >
        <header className="bg-background/80 backdrop-blur-xl backdrop-saturate-150">
          {/* Leitura é a única tela sem delimitador: a topBar ocupa a largura
              toda, por cima da barra lateral, e o voltar fica no canto. */}
          <div className="flex items-center gap-1 px-2 py-1.5">
            <Button variant="ghost" size="icon" onClick={() => navigate(-1)} aria-label={t('common.back')}>
              <ArrowLeft size={22} />
            </Button>
            <h1 className="min-w-0 flex-1 truncate text-center text-[17px] font-bold">{chapter.title}</h1>
            <ProgressRing value={progress} size={34} stroke={4}>
              <span className="text-[10px] font-bold">{Math.round(progress)}</span>
            </ProgressRing>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="rounded-full" aria-label={t('common.menu')}>
                    <MoreVertical size={20} />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => navigate('/settings/translation')}>
                    <Languages size={18} /> {t('settings.translation')}
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => navigate('/settings/reading')}>
                    <BookOpen size={18} /> {t('settings.reading')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
          </div>
        </header>
      </div>
      <div className={cn('flex min-h-0 flex-1', wide ? 'flex-row' : 'flex-col')} onClick={onContentClick}>
        {/* O rodapé do celular é o mesmo bloco de controles: em telas largas ele
            passa para a lateral como uma barra vertical, em vez de virar outros
            cartões. Sem divisórias — o fundo da barra já separa do texto. */}
        <div
          // Sem `overflow-hidden`: os rótulos do controle de capítulo aparecem
          // acima da pílula, fora da faixa do rodapé, e o recorte os escondia.
          className={cn(
            'transition-[max-height,opacity] duration-300',
            // Em tela grande a barra fica na lateral, dentro da linha de
            // conteúdo (a topBar passa por cima dela, de canto a canto).
            // Sem largura fixa: a barra é do tamanho do conteúdo + o mesmo
          // padding lateral da topBar.
          wide && !fullscreen && 'order-first h-full shrink-0 bg-background',
            wide && fullscreen && 'hidden',
            !wide && 'order-last',
            !wide && (fullscreen ? 'pointer-events-none max-h-0 opacity-0' : 'max-h-40 opacity-100'),
          )}
        >
          <footer
            className={cn(
              'relative',
              // Alinhamento separado, como no rodapé do celular: cada grupo no
              // seu lugar ao longo da barra, em vez de amontoados no centro.
              wide
              ? 'flex h-full flex-col items-center justify-between gap-1 px-2 pb-3'
              : 'px-4 pb-2 pt-2',
            )}
          >
            <div
              className={cn(
                'flex items-center gap-2',
                // Na lateral os grupos ocupam a altura toda e se separam, como
                // o rodapé separa cada grupo ao longo da largura.
                wide ? 'h-full flex-col justify-between' : 'justify-between',
              )}
            >
              <ProgressRing
                value={translating && trCount && trCount.total > 0 ? (trCount.done / trCount.total) * 100 : 0}
                size={44}
                stroke={3.5}
                hideTrack={!translating}
              >
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => void onToggleTranslate()}
                  disabled={translating || (!translatedBlocks && !hasTranslationModel)}
                  title={!translatedBlocks && !hasTranslationModel ? t('chapter.no_translation_models') : undefined}
                  aria-label={translatedBlocks ? t('chapter.show_original') : t('chapter.translate_chapter')}
                  className={translatedBlocks ? 'bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground' : ''}
                >
                  <Languages size={20} />
                </Button>
              </ProgressRing>
              {!isOneshot && (
                <ChapterNavControl
                  orientation={wide ? 'vertical' : 'horizontal'}
                  number={navNumber}
                  hasPrev={!!chapter.prevChapterId}
                  hasNext={!!chapter.nextChapterId}
                  onPrev={() => requestNav('prev')}
                  onNext={() => requestNav('next')}
                />
              )}
              <span className={cn('flex shrink-0 items-center gap-1', wide && 'flex-col')}>
                <Popover open={showFont} onOpenChange={setShowFont}>
                  <PopoverTrigger asChild>
                    <Button variant="ghost" size="icon" aria-label={t('settings.font_size')}>
                      <CaseSensitive size={22} />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent
                    align={wide ? 'start' : 'end'}
                    side={wide ? 'right' : 'top'}
                    sideOffset={wide ? 12 : 10}
                    className="w-auto"
                  >
                    <div className="flex items-center gap-1.5">
                      <Button variant="ghost" size="icon-sm" onClick={() => reader.setFontSize(reader.fontSize - 1)} aria-label={t('settings.decrease')}>
                        <Minus size={18} />
                      </Button>
                      <span className="w-8 text-center text-sm font-bold">{reader.fontSize}</span>
                      <Button variant="ghost" size="icon-sm" onClick={() => reader.setFontSize(reader.fontSize + 1)} aria-label={t('settings.increase')}>
                        <Plus size={18} />
                      </Button>
                    </div>
                  </PopoverContent>
                </Popover>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={enterFullscreen}
                  aria-label={t('common.fullscreen')}
                >
                  <Maximize2 size={20} />
                </Button>
              </span>
            </div>
          </footer>
        </div>

        {/* Leitura sem delimitador: o texto preenche toda a área ao lado da
            barra lateral, em vez de parar na coluna do resto da interface. */}
        <div className="flex min-h-0 w-full flex-1 flex-col">
          <div
            className={`relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl bg-muted transition-[margin] duration-300 ${fullscreen ? 'mx-0' : wide ? 'mb-3 mr-3' : 'mx-4'}`}
          >
            <div
              ref={textScrollerRef}
              className="min-h-0 flex-1 touch-pan-y-pinch overscroll-y-contain overflow-y-auto p-5"
            >
              <h2 className="text-[20px] font-bold leading-tight">{chapter.title}</h2>
            {reader.showWordCount && (
              <p className="mt-1 text-xs text-muted-foreground">
                {chapter.wordCount.toLocaleString()} {t('work.words').toLowerCase()}
              </p>
            )}
            {translatedBlocks ? (
              <div style={typo} className="mt-3 text-foreground">
                {translatedBlocks.map((b, i) => {
                  if (b.mediaHtml != null) {
                    return (
                      <div
                        key={i}
                        className="mb-[0.9em] [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-lg"
                        dangerouslySetInnerHTML={{ __html: b.mediaHtml }}
                      />
                    );
                  }
                  const Tag = (['h1', 'h2', 'h3', 'h4', 'blockquote', 'pre'].includes(b.tag) ? b.tag : 'p') as 'p';
                  return (
                    <Tag key={i} dir="auto" className="mb-[0.9em]">
                      {b.segments.map((s, j) => {
                        if (s.text === '\n') return <br key={j} />;
                        const inner = s.text;
                        const styled =
                          s.wrap === 'em' ? (
                            <em key={j}>{inner}</em>
                          ) : s.wrap === 'strong' ? (
                            <strong key={j}>{inner}</strong>
                          ) : (
                            <span key={j}>{inner}</span>
                          );
                        return s.href ? (
                          <a key={j} href={s.href}>
                            {styled}
                          </a>
                        ) : (
                          styled
                        );
                      })}
                    </Tag>
                  );
                })}
              </div>
            ) : (
                <article
                  className="fanfic-body mt-3 text-foreground"
                  style={typo}
                  dangerouslySetInnerHTML={{ __html: chapter.html }}
                />
              )}
              {!chapter.nextChapterId && (
                <div className="mt-4 flex flex-col items-center border-t py-6 text-center">
                  <Check size={26} />
                  <p className="mt-1 font-bold">{t('chapter.end_of_chapter')}</p>
                  <Link to={`/work/${workId}`} className="mt-1 text-sm underline">
                    {t('chapter.back_to_work')}
                  </Link>
                </div>
              )}
            </div>
            {/* Sombreados do visualizador: presos à borda de cima e de baixo,
                na cor do fundo e mais leves que o da tela. */}
            <div
              ref={topFadeRef}
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0 z-10 h-14 bg-linear-to-b from-muted via-muted/30 to-transparent transition-opacity duration-200"
            />
            <div
              ref={bottomFadeRef}
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-14 bg-linear-to-t from-muted via-muted/30 to-transparent transition-opacity duration-200"
            />
          </div>
        </div>
        </div>
        {fullscreen && floatVisible && (
          <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2">
            {!isOneshot && (
              <>
                <Button
                  size="icon"
                  className="h-12 w-12 rounded-full shadow-xl"
                  onClick={(e) => {
                    e.stopPropagation();
                    requestNav('prev');
                  }}
                  disabled={!chapter.prevChapterId}
                  aria-label={t('chapter.prev')}
                >
                  <ChevronLeft size={22} />
                </Button>
                <span className="min-w-8 text-center text-sm font-bold drop-shadow">
                  {navNumber ?? ''}
                </span>
                <Button
                  size="icon"
                  className="h-12 w-12 rounded-full shadow-xl"
                  onClick={(e) => {
                    e.stopPropagation();
                    requestNav('next');
                  }}
                  disabled={!chapter.nextChapterId}
                  aria-label={t('chapter.next')}
                >
                  <ChevronRight size={22} />
                </Button>
              </>
            )}
            <Button
              size="icon"
              className="h-12 w-12 rounded-full shadow-xl"
              onClick={(e) => {
                e.stopPropagation();
                exitFullscreen();
              }}
              aria-label={t('common.exit_fullscreen')}
            >
              <Minimize2 size={20} />
            </Button>
          </div>
        )}


      <Dialog open={confirmNav !== null} onOpenChange={(o) => { if (!o) setConfirmNav(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('chapter.leave_title')}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">{t('chapter.leave_body', { p: Math.round(progress) })}</p>
          <div className="flex gap-2 pt-2">
            <Button variant="outline" className="flex-1" onClick={() => setConfirmNav(null)}>
              {t('common.cancel')}
            </Button>
            <Button className="flex-1" onClick={confirmNavGo}>
              {t('chapter.go')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
