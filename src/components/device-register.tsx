"use client";

import { useEffect } from "react";

export function DeviceRegister() {
  useEffect(() => {
    let deviceId: string;
    try {
      const key = "zenx_device_id";
      deviceId = window.localStorage.getItem(key) ?? crypto.randomUUID();
      window.localStorage.setItem(key, deviceId);
    } catch {
      return;
    }

    const register = () => {
      void fetch("/api/devices/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId, deviceName: navigator.userAgent.slice(0, 120) || "Browser device" }),
      }).catch(() => {
        // Device tracking is best-effort and never blocks sign-in or chat.
      });
    };

    register();
    const interval = window.setInterval(register, 60_000);
    return () => window.clearInterval(interval);
  }, []);
  return null;
}