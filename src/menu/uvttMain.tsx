import React from "react";
import ReactDOM from "react-dom/client";

import { UvttImport } from "./UvttImport";
import { PluginGate } from "./util/PluginGate";
import { PluginThemeProvider } from "./util/PluginThemeProvider";
import CssBaseline from "@mui/material/CssBaseline";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <PluginGate>
      <PluginThemeProvider>
        <CssBaseline />
        <UvttImport />
      </PluginThemeProvider>
    </PluginGate>
  </React.StrictMode>
);
