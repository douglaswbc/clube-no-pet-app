"use client";

import { toast } from "react-toastify";

export const notify = {
  success(message: string) {
    toast.success(message, { toastId: `success:${message}` });
  },
  info(message: string) {
    toast.info(message, { toastId: `info:${message}` });
  },
  error(message: string) {
    toast.error(message, { toastId: `error:${message}`, role: "alert", autoClose: 7000 });
  },
};
