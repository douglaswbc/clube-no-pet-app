"use client";

import { useCallback, useEffect, useState } from "react";
import { getDevicePushSubscription, pushSupported } from "@/lib/push-client";

export type PushState =
  | "checking"
  | "unsupported"
  | "blocked"
  | "inactive"
  | "active"
  | "unknown";

export interface PushStatusResult {
  status: PushState;
  deviceCount: number;
  configured: boolean;
  publicKey: string;
  refresh: () => Promise<void>;
  setStatus: (status: PushState) => void;
}

export function usePushStatus(): PushStatusResult {
  const [status, setStatus] = useState<PushState>("checking");
  const [deviceCount, setDeviceCount] = useState(0);
  const [publicKey, setPublicKey] = useState("");
  const configured = Boolean(publicKey);

  const refresh = useCallback(async () => {
    if (!pushSupported()) {
      setStatus("unsupported");
      return;
    }
    if (Notification.permission === "denied") {
      setStatus("blocked");
      return;
    }

    try {
      const subscription = await getDevicePushSubscription();
      const response = await fetch("/api/push/subscribe", {
        cache: "no-store",
        headers: subscription ? { "x-push-endpoint": subscription.endpoint } : undefined,
      });
      if (!response.ok) throw new Error("Falha ao consultar a inscrição");
      const data = await response.json() as { subscribed?: boolean; total?: number; publicKey?: string };
      const total = typeof data.total === "number" ? data.total : data.subscribed ? 1 : 0;
      setDeviceCount(total);
      if (typeof data.publicKey === "string") setPublicKey(data.publicKey);

      if (!subscription || Notification.permission !== "granted") {
        setStatus("inactive");
        return;
      }
      setStatus(data.subscribed ? "active" : "inactive");
    } catch {
      setStatus("unknown");
    }
  }, []);

  useEffect(() => {
    void refresh();
    const onFocus = () => {
      void refresh();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refresh]);

  return { status, deviceCount, configured, publicKey, refresh, setStatus };
}
