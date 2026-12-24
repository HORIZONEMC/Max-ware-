"use client";

import { useEffect } from "react";

export function DeviceRegister() {
  useEffect(() => {
    try {
      const key = "zenx_device_id";
      let deviceId = window.localStorage.getItem(key);
      if (!deviceId) {
        deviceId = crypto.randomUUID();
        window.localStorage.setItem(key, deviceId);
      }
      void fetch("/api/devices/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId, deviceName: navigator.userAgent.slice(0, 120) || "Browser device" }),
      });
    } catch {
      // Device tracking is best-effort and never blocks sign-in or chat.
    }
  }, []);
  return null;
}