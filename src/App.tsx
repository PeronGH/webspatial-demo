import { useEffect, useState } from "react";
import {
  SpatialBoot,
  type WebSpatialBootError,
  WebSpatialRuntime,
  isSpatialReady,
  useSpatialReady,
  version,
} from "@webspatial/react-sdk";

const UA_CHECKS: ReadonlyArray<readonly [label: string, pattern: RegExp]> = [
  ["WebSpatial/<ver>", /WebSpatial\/(\S+)/],
  ["PicoWebApp/<ver>", /\bPicoWebApp\/([\w.-]+)/i],
  ["PicoBrowser", /\bPicoBrowser\b/i],
  ["WSAppShell/<ver>", /\bWSAppShell\/([\w.-]+)/i],
  ["VR token", /\sVR\s/],
  ["WebView (wv)", /\swv\)/],
];

const KNOWN_GLOBALS = [
  "webspatialBridge",
  "__webspatialsdk__",
  "__WebSpatialData",
  "WebSpatailNativeVersion",
  "__SpatialWebEvent",
  "__webspatialShell__",
  "webSpatial",
] as const;

const CAPABILITIES: ReadonlyArray<
  readonly [
    name: Parameters<typeof WebSpatialRuntime.supports>[0],
    tokens?: readonly string[],
  ]
> = [
  ["Model"],
  ["Reality"],
  ["-xr-background-material"],
  ["-xr-back"],
  ["-xr-depth"],
  ["-xr-transform"],
  ["useMetrics"],
  ["initScene"],
  ["WindowScene"],
  ["VolumeScene"],
  ["xrClientDepth"],
  ["xrOffsetBack"],
  ["xrInnerDepth"],
  ["xrOuterDepth"],
  ["useAnimation"],
  ["AttachmentEntity", ["placement"]],
];

type BootState =
  | { status: "pending" }
  | { status: "ready" }
  | { status: "error"; message: string; cause: string };

type ManifestInfo = {
  href: string | null;
  status: string;
  contentType: string;
  name?: string;
  display?: string;
};

function describeGlobal(key: string, win: Record<string, unknown>): string {
  const val = win[key];
  if (val === undefined) return "undefined";
  if (val === null) return "null";
  if (typeof val !== "object") return `${typeof val}: ${String(val)}`;
  const record = val as Record<string, unknown>;
  if (key === "webspatialBridge") {
    return `object (postMessage: ${typeof record.postMessage})`;
  }
  try {
    return JSON.stringify(val);
  } catch {
    return `object (${Object.keys(record).join(", ")})`;
  }
}

function takeSnapshot() {
  const win = window as unknown as Record<string, unknown>;
  const ua = navigator.userAgent;
  const knownSet = new Set<string>(KNOWN_GLOBALS);
  const extraKeys = Object.getOwnPropertyNames(window)
    .filter((k) => !knownSet.has(k) && /spatial|pico|xr|jsb/i.test(k))
    .sort();

  const displayModes = [
    "minimal-ui",
    "standalone",
    "fullscreen",
    "browser",
  ].filter((mode) => window.matchMedia(`(display-mode: ${mode})`).matches);

  return {
    href: window.location.href,
    protocol: window.location.protocol,
    isSecureContext: window.isSecureContext,
    displayModes: displayModes.join(", ") || "none matched",
    readyFn: isSpatialReady(),
    ua,
    uaMatches: UA_CHECKS.map(([label, re]) => {
      const m = re.exec(ua);
      return [label, m ? (m[1] ?? "matched") : "no"] as const;
    }),
    globals: KNOWN_GLOBALS.map((k) => [k, describeGlobal(k, win)] as const),
    extraKeys,
    capabilities: CAPABILITIES.map(([name, tokens]) => {
      const label = tokens ? `${name}:${tokens.join(",")}` : name;
      return [
        label,
        WebSpatialRuntime.supports(name, tokens ? [...tokens] : undefined),
      ] as const;
    }),
  };
}

function SpatialReadyBadge() {
  const ready = useSpatialReady();
  return (
    <span className={ready ? "badge ok" : "badge"}>
      SpatialBoot child mounted (useSpatialReady: {String(ready)})
    </span>
  );
}

export default function App() {
  const [boot, setBoot] = useState<BootState>({ status: "pending" });
  const [snap, setSnap] = useState(takeSnapshot);
  const [manifest, setManifest] = useState<ManifestInfo>({
    href: null,
    status: "checking",
    contentType: "-",
  });

  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>(
      'link[rel="manifest"]',
    );
    const href = link?.getAttribute("href") ?? null;
    if (!href) {
      setManifest({
        href: null,
        status: "missing <link rel=manifest>",
        contentType: "-",
      });
      return;
    }

    let cancelled = false;
    fetch(href)
      .then(async (res) => {
        const contentType = res.headers.get("content-type") ?? "-";
        let name: string | undefined;
        let display: string | undefined;
        try {
          const data = (await res.json()) as {
            name?: string;
            display?: string;
          };
          name = data.name;
          display = data.display;
        } catch {
          // non-JSON response body
        }
        if (!cancelled) {
          setManifest({
            href,
            status: `${res.status} ${res.statusText}`,
            contentType,
            name,
            display,
          });
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setManifest({
            href,
            status: `fetch error: ${String(err)}`,
            contentType: "-",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const refresh = () => setSnap(takeSnapshot());

  const handleReady = () => {
    setBoot({ status: "ready" });
    setSnap(takeSnapshot());
  };

  const handleError = (err: WebSpatialBootError) => {
    setBoot({
      status: "error",
      message: err.message,
      cause: String(err.cause),
    });
    setSnap(takeSnapshot());
  };

  return (
    <main className="page">
      <header className="header">
        <h1>WebSpatial Recognition Probe</h1>
        <button type="button" onClick={refresh}>
          Refresh
        </button>
      </header>

      <section>
        <h2>Origin & Boot</h2>
        <dl>
          <dt>URL</dt>
          <dd>{snap.href}</dd>
          <dt>Protocol</dt>
          <dd>{snap.protocol}</dd>
          <dt>isSecureContext</dt>
          <dd>{String(snap.isSecureContext)}</dd>
          <dt>display-mode</dt>
          <dd>{snap.displayModes}</dd>
          <dt>SDK version</dt>
          <dd>{version}</dd>
          <dt>SpatialBoot</dt>
          <dd>
            {boot.status}
            {boot.status === "error"
              ? ` — ${boot.message} (cause: ${boot.cause})`
              : ""}
          </dd>
          <dt>isSpatialReady()</dt>
          <dd>{String(snap.readyFn)}</dd>
          <dt>Child mount</dt>
          <dd>
            <SpatialBoot onReady={handleReady} onError={handleError}>
              <SpatialReadyBadge />
            </SpatialBoot>
          </dd>
          <dt>Manifest</dt>
          <dd>
            {manifest.href ?? "(none)"} — {manifest.status}, type:{" "}
            {manifest.contentType}
            {manifest.name ? `, name: ${manifest.name}` : ""}
            {manifest.display ? `, display: ${manifest.display}` : ""}
          </dd>
        </dl>
      </section>

      <section>
        <h2>User Agent</h2>
        <pre>{snap.ua}</pre>
        <dl>
          {snap.uaMatches.map(([label, value]) => (
            <div className="row" key={label}>
              <dt>{label}</dt>
              <dd className={value === "no" ? "muted" : "ok"}>{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h2>Window Globals</h2>
        <dl>
          {snap.globals.map(([key, value]) => (
            <div className="row" key={key}>
              <dt>window.{key}</dt>
              <dd className={value === "undefined" ? "muted" : "ok"}>
                {value}
              </dd>
            </div>
          ))}
          <div className="row">
            <dt>Other /spatial|pico|xr|jsb/i</dt>
            <dd className={snap.extraKeys.length === 0 ? "muted" : "ok"}>
              {snap.extraKeys.length === 0 ? "none" : snap.extraKeys.join(", ")}
            </dd>
          </div>
        </dl>
      </section>

      <section>
        <h2>WebSpatialRuntime.supports()</h2>
        <div className="grid">
          {snap.capabilities.map(([label, supported]) => (
            <div className={supported ? "chip ok" : "chip muted"} key={label}>
              {label}: {String(supported)}
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
