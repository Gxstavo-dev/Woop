import { useEffect, useRef } from "react";
import { useDrawerStore } from "../store/useDrawerStore";
import { useOpportunitiesStore } from "../store/useOpportunities";
import { useSettingsStore } from "../store/useSettings";

interface WidgetHostProps {
  pluginId: string;
  html: string;
}

interface WidgetDataMessage {
  type?: string;
  id?: string;
}

/**
 * Host de widgets: iframe sandbox="allow-scripts" (sin same-origin, no
 * puede tocar la app). API postMessage:
 *   host → iframe: { type:"woop:data", pluginId, data:{opportunities,events,counts}, theme:{dark} }
 *   iframe → host: { type:"woop:ready" } | { type:"woop:refresh" } (pide datos)
 *                  { type:"woop:open-opportunity", id } (abre el detalle)
 */
export default function WidgetHost({ pluginId, html }: WidgetHostProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const opportunities = useOpportunitiesStore((s) => s.opportunities);
  const events = useOpportunitiesStore((s) => s.events);
  const counts = useOpportunitiesStore((s) => s.counts);
  const theme = useSettingsStore((s) => s.settings?.theme);
  const dark =
    theme === "dark" ||
    (theme !== "light" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  const payload = {
    type: "woop:data",
    pluginId,
    data: { opportunities, events, counts },
    theme: { dark },
  };

  const post = (msg: unknown) => {
    iframeRef.current?.contentWindow?.postMessage(msg, "*");
  };

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.source !== iframeRef.current?.contentWindow) return;
      const msg = e.data as WidgetDataMessage;
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "woop:ready" || msg.type === "woop:refresh") {
        post(payload);
      } else if (msg.type === "woop:open-opportunity" && msg.id) {
        useDrawerStore.getState().openDetail(msg.id);
      }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pluginId, opportunities, events, counts, dark]);

  // enviar datos al montar y cuando cambian
  useEffect(() => {
    post(payload);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pluginId, opportunities, events, counts, dark]);

  return (
    <iframe
      ref={iframeRef}
      sandbox="allow-scripts"
      srcDoc={html}
      className="h-full w-full rounded-lg border border-neutral-200 bg-white"
      title={pluginId}
    />
  );
}
