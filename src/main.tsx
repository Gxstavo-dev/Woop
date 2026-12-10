import React from "react";
import ReactDOM from "react-dom/client";
import { getCurrentWindow } from "@tauri-apps/api/window";
import App from "./App";
import QuickCapture from "./QuickCapture";
import "@fontsource-variable/noto-sans-jp";
import "@fontsource-variable/noto-sans-kr";
import "./index.css";

// La ventana "quick-capture" carga el mismo index.html; se distingue por label.
const isQuickCapture = getCurrentWindow().label === "quick-capture";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>{isQuickCapture ? <QuickCapture /> : <App />}</React.StrictMode>,
);
