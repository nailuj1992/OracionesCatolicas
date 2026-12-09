/**
 * Install hint (home screen only) and "new version" prompt from the service worker.
 */
import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { dismiss, installHint, isDismissed, isStandalone, type BeforeInstallPromptEvent } from '../app/install';
import { isNativeApp } from '../app/native';
import { useNavigation } from '../app/navigation';
import { useI18n } from '../app/settings';

function Banner({ title, text, action, onAction, onClose }: {
  title?: string;
  text: string;
  action?: string;
  onAction?: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  return (
    <aside className="banner" role="status">
      <img className="banner-icon" src={`${import.meta.env.BASE_URL}pwa-192x192.png`} alt="" />
      <div className="banner-text">
        {title && <strong>{title}</strong>}
        <span>{text}</span>
      </div>
      {action && onAction && (
        <button type="button" className="btn btn-primary banner-action" onClick={onAction}>
          {action}
        </button>
      )}
      <button type="button" className="banner-close" onClick={onClose} aria-label={t('web_dismiss')}>
        ×
      </button>
    </aside>
  );
}

function InstallBanner() {
  const { t } = useI18n();
  const { route } = useNavigation();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(isDismissed);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setDeferred(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (route.name !== 'home') return null; // never interrupt a prayer
  const hint = installHint({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    standalone: isStandalone(),
    canPrompt: deferred !== null,
    dismissed,
  });
  if (!hint) return null;

  const close = () => {
    dismiss();
    setDismissed(true);
  };

  return hint === 'ios' ? (
    <Banner title={t('web_install_title')} text={t('web_install_ios')} onClose={close} />
  ) : (
    <Banner
      title={t('web_install_title')}
      text={t('web_install_prompt')}
      action={t('web_install_button')}
      onAction={async () => {
        await deferred?.prompt();
        setDeferred(null);
      }}
      onClose={close}
    />
  );
}

function UpdateBanner() {
  const { t } = useI18n();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW();

  useEffect(() => {
    if (!offlineReady) return;
    const id = setTimeout(() => setOfflineReady(false), 4000);
    return () => clearTimeout(id);
  }, [offlineReady, setOfflineReady]);

  if (needRefresh) {
    return (
      <Banner
        text={t('web_update_ready')}
        action={t('web_update_button')}
        onAction={() => void updateServiceWorker(true)}
        onClose={() => setNeedRefresh(false)}
      />
    );
  }
  if (offlineReady) return <Banner text={t('web_offline_ready')} onClose={() => setOfflineReady(false)} />;
  return null;
}

export function PwaPrompts() {
  // Inside the native app the shell installs and updates the code: no service worker, no install hint.
  if (isNativeApp()) return null;
  return (
    <div className="banner-stack">
      <UpdateBanner />
      <InstallBanner />
    </div>
  );
}
