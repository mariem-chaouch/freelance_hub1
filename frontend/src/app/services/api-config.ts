import { environment } from '../../environments/environment';

const LOCAL_API_BASES = [
  'http://localhost:8000',
  'http://127.0.0.1:8000',
  'http://10.0.2.2:8000',
];

function normalizeApiBase(base: string): string {
  return base.replace(/\/+$/, '');
}

export function getPrimaryApiBase(): string {
  return normalizeApiBase(environment.apiUrl);
}

export function getApiBaseCandidates(): string[] {
  const tried = new Set<string>();
  const bases = [getPrimaryApiBase()];

  if (!environment.production) {
    bases.push(...LOCAL_API_BASES);

    const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
    if (currentHost && currentHost !== 'localhost' && currentHost !== '127.0.0.1') {
      bases.push(`http://${currentHost}:8000`);
    }
  }

  return bases
    .map(normalizeApiBase)
    .filter((base) => {
      if (!base || tried.has(base)) {
        return false;
      }
      tried.add(base);
      return true;
    });
}

export function buildApiUrl(base: string, path: string): string {
  return `${normalizeApiBase(base)}${path}`;
}

export function getServerUnavailableMessage(): string {
  return environment.production
    ? 'Serveur inaccessible. Verifiez que le backend de production est en ligne et autorise ce domaine.'
    : 'Serveur inaccessible. Verifiez le backend (localhost:8000) ou utilisez 10.0.2.2:8000 sur emulateur Android.';
}
