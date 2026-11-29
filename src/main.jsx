import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./AuthApp";
import "./styles/index.css";
import "./styles/crm.css";
import "./styles/webhook.css";

createRoot(document.getElementById("root")).render(<StrictMode><App /></StrictMode>);
