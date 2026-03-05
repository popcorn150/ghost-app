"use client";

import { Toaster } from "sonner";

export function AppToaster() {
  return (
    <Toaster
      position="top-right"
      richColors
      closeButton
      toastOptions={{
        style: {
          background: "rgba(18, 28, 40, 0.92)",
          border: "1px solid rgba(120, 170, 220, 0.28)",
          color: "rgb(228, 236, 246)",
          backdropFilter: "blur(10px)",
        },
      }}
    />
  );
}

