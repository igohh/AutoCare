import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

export interface RouteState {
  path: string;
  params: Record<string, string>;
  query: URLSearchParams;
}

interface RouterContextValue extends RouteState {
  navigate: (to: string) => void;
}

const RouterContext = createContext<RouterContextValue | undefined>(undefined);

function parseHash(): RouteState {
  const hash = window.location.hash.replace(/^#/, '') || '/';
  const [pathAndParams, search] = hash.split('?');
  const segments = pathAndParams.split('/').filter(Boolean);
  const params: Record<string, string> = {};
  let path = '/';

  if (segments[0] === 'vehicles' && segments[1]) {
    path = '/vehicles/:id';
    params.id = segments[1];
  } else if (segments[0]) {
    path = `/${segments.slice(0, 2).join('/')}`;
  }

  return { path, params, query: new URLSearchParams(search ?? '') };
}

export function RouterProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<RouteState>(() => parseHash());

  useEffect(() => {
    const onHashChange = () => setState(parseHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((to: string) => {
    const target = to.startsWith('#') ? to : `#${to}`;
    if (window.location.hash === target) {
      setState(parseHash());
    } else {
      window.location.hash = target;
    }
    window.scrollTo({ top: 0 });
  }, []);

  const value = useMemo(() => ({ ...state, navigate }), [state, navigate]);

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useRouter must be used within RouterProvider');
  return ctx;
}

export function Link({ to, children, className }: { to: string; children: ReactNode; className?: string }) {
  const { navigate } = useRouter();
  return (
    <a
      href={`#${to}`}
      className={className}
      onClick={(e) => {
        e.preventDefault();
        navigate(to);
      }}
    >
      {children}
    </a>
  );
}
