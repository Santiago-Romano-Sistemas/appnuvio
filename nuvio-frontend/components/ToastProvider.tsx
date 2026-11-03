"use client";

import { ToastContainer, Slide } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { useTheme } from "@/context/ThemeContext";

export function ToastProvider() {
  const { theme } = useTheme();
  return (
    <ToastContainer
      position="top-right"
      autoClose={2800}
      newestOnTop
      limit={4}
      closeOnClick
      pauseOnFocusLoss={false}
      draggable
      transition={Slide}
      theme={theme === "light" ? "light" : "dark"}
      toastClassName="nv-toast"
    />
  );
}
