import { useState } from 'react';
import { usePWAInstall } from './usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  // Suppress button when already running as an installed standalone app
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setCopied(false);
      setShowGuide(true);
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={`flex h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[8px] px-2.5 text-[13px] font-semibold transition-colors ${
          isInstallable
            ? 'bg-[#00e298] text-[#0c1216] hover:bg-[#19f0a8]'
            : 'bg-[#1c212a] text-[#d2e0f0] hover:bg-[#252c38]'
        }`}
        aria-label="Install app on Android, Pixel, or mobile device"
      >
        <svg
          className="h-3.5 w-3.5 shrink-0"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2.2}
            d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5 5-5M12 15V3"
          />
        </svg>
        <span>Install</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
          onClick={() => setShowGuide(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
        >
          <div
            className="w-full max-w-sm rounded-[14px] border border-[#2a3240] bg-[#161b23] p-5 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <h2
                id="install-guide-title"
                className="text-[17px] font-bold text-white"
              >
                {isIOS ? 'Install on iPhone / iPad' : 'Install on Pixel / Android'}
              </h2>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#8b98ab] hover:bg-[#232a36] hover:text-white"
                aria-label="Close install instructions"
              >
                ✕
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-3 space-y-2 text-[13.5px] leading-relaxed text-[#c6d1e0]">
                <li>
                  1. Open this app in <strong>Safari</strong>.
                </li>
                <li>
                  2. Tap the <strong>Share</strong> button in the browser bar.
                </li>
                <li>
                  3. Tap <strong>Add to Home Screen</strong>, then{' '}
                  <strong>Add</strong>.
                </li>
              </ol>
            ) : (
              <ol className="mt-3 space-y-2 text-[13.5px] leading-relaxed text-[#c6d1e0]">
                <li>
                  1. Open this app URL in <strong>Chrome</strong> on your Pixel
                  or Android phone.
                </li>
                <li>
                  2. Tap the <strong>Install</strong> button (or Chrome&apos;s{' '}
                  <strong>⋮</strong> menu → <strong>Install app</strong> /{' '}
                  <strong>Add to Home screen</strong>).
                </li>
                <li>
                  3. Launch <strong>Erg Pacer</strong> from your home screen — it
                  runs full-screen, works offline, and keeps your screen awake
                  while rowing.
                </li>
              </ol>
            )}

            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="h-[38px] flex-1 cursor-pointer rounded-[9px] bg-[#00e298] text-[13.5px] font-bold text-[#0c1216] transition-colors hover:bg-[#19f0a8]"
              >
                {copied ? 'Link Copied' : 'Copy App Link'}
              </button>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="h-[38px] cursor-pointer rounded-[9px] bg-[#262d3a] px-4 text-[13.5px] font-semibold text-[#cdd6e4] transition-colors hover:bg-[#313a4b]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
