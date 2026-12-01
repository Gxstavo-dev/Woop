import { useEffect, useRef } from "react";
import { useDrawerStore } from "../store/useDrawerStore";
import { useOpportunitiesStore } from "../store/useOpportunities";
import { useSettingsStore } from "../store/useSettings";
import {
  createEvent,
  updateEvent,
  removeEvent,
  getOpportunityById,
} from "../db";
import type {
  EventInput,
  OpportunityInput,
  OpportunityUpdate,
} from "../db/types";

interface WidgetHostProps {
  pluginId: string;
  html: string;
  /** sin bordes/redondeo — para shells que ocupan toda el área */
  frameless?: boolean;
}

interface WidgetMessage {
  type?: string;
  id?: string;
  requestId?: string;
  action?: string;
  payload?: unknown;
}

/**
 * Host de widgets/shells: iframe sandbox="allow-scripts" (sin same-origin,
 * no puede tocar la app). API postMessage:
 *
 *   host → iframe:
 *     { type:"woop:data", pluginId, data:{opportunities,events,counts}, theme:{dark} }
 *     { type:"woop:response", requestId, ok, data?|error? }
 *
 *   iframe → host:
 *     { type:"woop:ready" } | { type:"woop:refresh" }  → reenvía woop:data
 *     { type:"woop:open-opportunity", id }             → abre el detalle
 *     { type:"woop:action", requestId, action, payload } → ejecuta y responde
 *
 * Acciones soportadas (payload = args[0] salvo indicado):
 *   opportunity.get      id                        → OpportunityFull
 *   opportunity.create   OpportunityInput          → id
 *   opportunity.update   OpportunityUpdate         → void
 *   opportunity.delete   id                        → void
 *   opportunity.search   text                      → Opportunity[]
 *   event.create         EventInput                → id
 *   event.update         {id, ...EventInput}       → void
 *   event.delete         id                        → void
 *   settings.get         —                         → Settings
 *   settings.set         {key, value}              → void
 */
export default function WidgetHost({
  pluginId,
  html,
  frameless = false,
}: WidgetHostProps) {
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

  const respond = (requestId: string | undefined, ok: boolean, data?: unknown, error?: string) => {
    post({ type: "woop:response", requestId, ok, data, error });
  };

  const runAction = async (action: string, arg: unknown): Promise<unknown> => {
    const store = useOpportunitiesStore.getState();
    const settings = useSettingsStore.getState();
    switch (action) {
      case "opportunity.get":
        return getOpportunityById(String(arg));
      case "opportunity.create":
        return store.create(arg as OpportunityInput);
      case "opportunity.update":
        await store.update(arg as OpportunityUpdate);
        return null;
      case "opportunity.delete":
        await store.remove(String(arg));
        return null;
      case "opportunity.search":
        return store.search(String(arg ?? ""));
      case "event.create":
        return createEvent(arg as Parameters<typeof createEvent>[0]);
      case "event.update": {
        const { id, ...fields } = arg as { id: string } & Partial<EventInput>;
        await updateEvent(id, fields);
        await store.refresh();
        return null;
      }
      case "event.delete":
        await removeEvent(String(arg));
        await store.refresh();
        return null;
      case "settings.get":
        return settings.settings;
      case "settings.set": {
        const { key, value } = (arg ?? {}) as { key?: string; value?: unknown };
        if (!key || typeof key !== "string") throw new Error("settings.set requiere {key,value}");
        // actualiza el store; setSetting valida la clave contra Settings
        await settings.update(
          key as Parameters<typeof settings.update>[0],
          value as Parameters<typeof settings.update>[1],
        );
        return null;
      }
      default:
        throw new Error(`acción desconocida: ${action}`);
    }
  };

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.source !== iframeRef.current?.contentWindow) return;
      const msg = e.data as WidgetMessage;
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "woop:ready" || msg.type === "woop:refresh") {
        post(payload);
      } else if (msg.type === "woop:open-opportunity" && msg.id) {
        useDrawerStore.getState().openDetail(msg.id);
      } else if (msg.type === "woop:action" && msg.action) {
        const requestId = msg.requestId;
        runAction(msg.action, msg.payload)
          .then((data) => respond(requestId, true, data ?? null))
          .catch((err) =>
            respond(requestId, false, null, err instanceof Error ? err.message : String(err)),
          );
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
      className={
        frameless
          ? "h-full w-full bg-white"
          : "h-full w-full rounded-lg border border-neutral-200 bg-white"
      }
      title={pluginId}
    />
  );
}
