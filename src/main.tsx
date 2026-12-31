import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.js";
import { Session } from "./session.js";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("index.html has no #root");

createRoot(root).render(
  <React.StrictMode>
    <Session>
      <App />
    </Session>
  </React.StrictMode>,
);
