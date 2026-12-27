import { useEffect, useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  return isOnline;
}

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar' | 'card';
  className?: string;
}

export function PWAInstallButton({
  variant = 'header',
  className = '',
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const buttonClass =
    variant === 'sidebar'
      ? 'w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-[13px] font-medium text-[#0F5C4E] bg-[#EAF3F1] hover:bg-[#D8ECE7] transition-colors cursor-pointer whitespace-nowrap'
      : variant === 'card'
      ? 'w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md border border-[#0F5C4E]/30 bg-[#EAF3F1] text-[#0F5C4E] text-[13px] font-semibold hover:bg-[#D8ECE7] transition-colors cursor-pointer'
      : 'min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#0F5C4E]/30 bg-[#EAF3F1] text-[#0F5C4E] text-[12px] font-semibold hover:bg-[#D8ECE7] transition-colors cursor-pointer whitespace-nowrap shrink-0';

  return (
    <>
      <button type="button" onClick={handleClick} className={`${buttonClass} ${className}`}>
        <Smartphone className="w-4 h-4 shrink-0" />
        <span>
          {variant === 'header'
            ? 'Install App'
            : variant === 'sidebar'
            ? 'Install Mobile App'
            : 'Install Monitoring PEF App'}
        </span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-lg bg-white border border-[#E2E6EC] shadow-xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#E2E6EC] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/pwa-192x192.png"
                  alt="Monitoring PEF app icon"
                  className="w-9 h-9 rounded-lg shrink-0"
                />
                <div className="min-w-0">
                  <h3 className="text-[15px] font-semibold text-[#0F172A]">Install Monitoring PEF</h3>
                  <p className="text-[11px] text-[#64748B]">One-Tap Mobile App</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close"
                className="p-1.5 rounded text-[#4E5B6B] hover:bg-[#EEF0F4] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-[13px] text-[#334155] leading-relaxed">
              <p>
                Install <strong>Monitoring PEF</strong> on your phone or tablet for instant full-screen access, live website sync, and offline field monitoring.
              </p>
              {isIOS ? (
                <ol className="list-decimal pl-5 space-y-1.5 text-[13px]">
                  <li>
                    Open this page in <strong>Safari</strong> on your iPhone or iPad.
                  </li>
                  <li>
                    Tap the <strong className="inline-flex items-center gap-1"><Share className="w-3.5 h-3.5" /> Share</strong> button.
                  </li>
                  <li>
                    Scroll down and tap <strong>Add to Home Screen</strong>.
                  </li>
                  <li>
                    Confirm <strong>Monitoring PEF</strong> and tap <strong>Add</strong>.
                  </li>
                </ol>
              ) : (
                <ol className="list-decimal pl-5 space-y-1.5 text-[13px]">
                  <li>
                    Open this link in <strong>Chrome</strong> or <strong>Edge</strong> on your phone or computer.
                  </li>
                  <li>
                    Tap the browser menu (<strong>⋮</strong>) and choose{' '}
                    <strong className="inline-flex items-center gap-1"><Download className="w-3.5 h-3.5" /> Install app</strong>{' '}
                    or <strong>Add to Home screen</strong>.
                  </li>
                  <li>
                    Launch <strong>Monitoring PEF</strong> directly from your home screen—connected smoothly to your live website data.
                  </li>
                </ol>
              )}
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="min-h-[40px] px-4 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] cursor-pointer"
                >
                  Got it
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed bottom-16 lg:bottom-5 left-4 z-50 inline-flex items-center gap-2 rounded-md bg-[#B45309] px-3 py-1.5 text-[12px] font-medium text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      Offline Mode — Cached Monitoring PEF data active
    </div>
  );
}
