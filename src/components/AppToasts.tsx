"use client";

import { ToastContainer } from "react-toastify";

export default function AppToasts() {
  return (
    <ToastContainer
      className="club-toasts"
      aria-label="Avisos do Clube Nó Pet"
      position="top-right"
      role="status"
      autoClose={4500}
      limit={3}
      newestOnTop
    />
  );
}
