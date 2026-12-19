import React from "react";
import { createRoot } from "react-dom/client";

import AppShell from "./app/AppShell";
import "./shared/styles/global.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AppShell />
  </React.StrictMode>
);
