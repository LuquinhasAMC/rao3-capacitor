import type { CSSProperties } from 'react';
import { Toaster as Sonner, type ToasterProps } from 'sonner';

/**
 * Notificações no padrão shadcn: o Sonner usa os tokens do tema e por isso
 * acompanha claro/escuro/AMOLED sem estilos paralelos.
 */
export function Toaster({ theme = 'light' }: { theme?: ToasterProps['theme'] }) {
  // A status bar do Android pode ficar sobre a WebView (edge-to-edge). O
  // offset soma a área segura real; `--safe-area-inset-top` é injetado pelo
  // Capacitor em WebViews antigas e `--app-safe-top` pelo nativo.
  const topOffset = 'calc(max(env(safe-area-inset-top, 0px), var(--safe-area-inset-top, 0px), var(--app-safe-top, 0px)) + 12px)';
  return (
    <Sonner
      theme={theme}
      position="top-center"
      closeButton
      offset={{ top: topOffset }}
      mobileOffset={{ top: topOffset }}
      className="toaster group"
      toastOptions={{
        classNames: {
          toast: 'group toast border-border bg-popover text-popover-foreground shadow-lg',
          description: 'text-muted-foreground',
          actionButton: 'bg-primary text-primary-foreground',
          cancelButton: 'bg-muted text-muted-foreground',
        },
      }}
      style={{
        '--normal-bg': 'var(--popover)',
        '--normal-text': 'var(--popover-foreground)',
        '--normal-border': 'var(--border)',
      } as CSSProperties}
    />
  );
}
