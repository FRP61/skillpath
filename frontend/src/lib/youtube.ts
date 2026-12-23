interface Player {
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  playVideo(): void;
  destroy(): void;
}
interface YouTube {
  Player: new (
    element: HTMLElement,
    options: {
      videoId: string;
      host: string;
      playerVars: {
        cc_load_policy: 1;
        cc_lang_pref?: string;
        hl: string;
        origin: string;
      };
      events: { onReady: () => void; onError: () => void };
    },
  ) => Player;
}
declare global {
  interface Window {
    YT?: YouTube;
    onYouTubeIframeAPIReady?: () => void;
  }
}
export const youtubeId = /^[A-Za-z0-9_-]{11}$/;
let loading: Promise<YouTube> | undefined;
export function loadYouTube() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  loading ??= new Promise<YouTube>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    const previous = window.onYouTubeIframeAPIReady;
    const timeout = window.setTimeout(fail, 10000);
    function cleanup() {
      clearTimeout(timeout);
      script.onerror = null;
      window.onYouTubeIframeAPIReady = previous;
    }
    function fail() {
      cleanup();
      loading = undefined;
      script.remove();
      reject(new Error("YouTube player unavailable"));
    }
    window.onYouTubeIframeAPIReady = () => {
      if (window.YT?.Player) {
        cleanup();
        resolve(window.YT);
      } else fail();
      previous?.();
    };
    script.onerror = fail;
    document.head.append(script);
  });
  return loading;
}
