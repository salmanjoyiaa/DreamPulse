import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Toaster } from "@dreampulse/ui";
import { App } from "./app";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
    <Toaster />
  </StrictMode>,
);
