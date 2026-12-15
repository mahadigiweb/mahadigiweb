export type CookieConsentChoice = 'all' | 'essential';

const COOKIE_CONSENT_STORAGE_KEY = 'mahadigiweb_cookie_consent_v1';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

let loadedMeasurementId = '';

export function sanitizeGaMeasurementId(raw?: string): string {
  const cleaned = (raw || '').trim().toUpperCase();
  if (!cleaned) return '';
  return /^G-[A-Z0-9]{6,20}$/.test(cleaned) ? cleaned : '';
}

export function getEffectiveGaId(adminConfiguredId?: string): string {
  const fromConfig = sanitizeGaMeasurementId(adminConfiguredId);
  if (fromConfig) return fromConfig;
  const fromEnv =
    typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined)
      : undefined;
  return sanitizeGaMeasurementId(fromEnv);
}

export function getStoredCookieConsent(): CookieConsentChoice | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY);
    return val === 'all' || val === 'essential' ? val : null;
  } catch {
    return null;
  }
}

export function setStoredCookieConsent(choice: CookieConsentChoice): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, choice);
  } catch {
    // Ignore storage quota / private mode restrictions
  }
}

function ensureGtagStub(): void {
  if (typeof window === 'undefined') return;
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = (...args: unknown[]) => {
      window.dataLayer?.push(args);
    };
  }
}

export function initGoogleAnalytics(
  measurementId: string,
  consentChoice: CookieConsentChoice | null
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const cleanId = sanitizeGaMeasurementId(measurementId);
  if (!cleanId) return;

  ensureGtagStub();

  const granted = consentChoice === 'all';
  window.gtag?.('consent', 'default', {
    analytics_storage: granted ? 'granted' : 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });

  if (!granted) return;

  if (loadedMeasurementId !== cleanId) {
    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[data-ga-id="${cleanId}"]`
    );
    if (!existingScript) {
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cleanId)}`;
      script.setAttribute('data-ga-id', cleanId);
      document.head.appendChild(script);
    }
    window.gtag?.('js', new Date());
    window.gtag?.('config', cleanId, {
      anonymize_ip: true,
      send_page_view: false,
    });
    loadedMeasurementId = cleanId;
  }
}

export function updateAnalyticsConsent(
  choice: CookieConsentChoice,
  measurementId?: string
): void {
  setStoredCookieConsent(choice);
  if (typeof window === 'undefined') return;

  ensureGtagStub();
  window.gtag?.('consent', 'update', {
    analytics_storage: choice === 'all' ? 'granted' : 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });

  const cleanId = sanitizeGaMeasurementId(measurementId);
  if (choice === 'all' && cleanId) {
    initGoogleAnalytics(cleanId, choice);
  }
}

export function trackGaPageView(pagePath: string, pageTitle: string): void {
  if (typeof window === 'undefined') return;
  if (getStoredCookieConsent() !== 'all') return;
  if (!loadedMeasurementId) return;
  window.gtag?.('event', 'page_view', {
    page_path: pagePath,
    page_title: pageTitle,
  });
}

export function trackGaEvent(
  eventName: string,
  params?: Record<string, string | number | boolean>
): void {
  if (typeof window === 'undefined') return;
  if (getStoredCookieConsent() !== 'all') return;
  if (!loadedMeasurementId) return;
  window.gtag?.('event', eventName, params || {});
}
