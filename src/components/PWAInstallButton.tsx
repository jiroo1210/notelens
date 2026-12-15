import React, {useState} from 'react';
import {Download, WifiOff, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {useOnlineStatus} from '../hooks/useOnlineStatus';

export const PWAInstallButton: React.FC = () => {
  const {isInstallable, isInstalled, isIOS, isAndroid, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#171614] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2E2C28] active:scale-[0.98] transition whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="h-3.5 w-3.5" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS || isAndroid) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#D8D4CB] bg-white px-3.5 py-2 text-xs font-semibold text-[#171614] hover:bg-[#F3F1EC] transition whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Install App</span>
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-[#E6E3DC]">
              <div className="flex items-start justify-between gap-4">
                <h3 className="font-display text-lg font-semibold text-[#171614]">
                  {isIOS ? 'Install on iPhone or iPad' : 'Install on Android'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close installation guide"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-[#66635C] hover:bg-[#F3F1EC] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {isIOS ? (
                <ol className="mt-3 space-y-2 text-sm text-[#4A4843] list-decimal pl-4">
                  <li>Tap the <strong>Share</strong> button in Safari&apos;s toolbar.</li>
                  <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                  <li>Tap <strong>Add</strong> to launch Notelens like a native app.</li>
                </ol>
              ) : (
                <ol className="mt-3 space-y-2 text-sm text-[#4A4843] list-decimal pl-4">
                  <li>Tap the browser menu button (<strong>⋮</strong>) in Chrome.</li>
                  <li>Choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                  <li>Confirm to open Notelens full-screen with camera access and offline playback.</li>
                </ol>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#171614] py-2.5 text-sm font-semibold text-white hover:bg-[#2E2C28] cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 lg:bottom-5 left-4 z-50 flex items-center gap-2 rounded-xl bg-[#171614] px-3.5 py-2 text-xs font-medium text-white shadow-lg border border-white/10"
    >
      <WifiOff className="h-3.5 w-3.5 text-amber-300" />
      <span>Offline mode — saved scores play without internet</span>
    </div>
  );
};
