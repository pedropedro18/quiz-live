import { createRoot } from "react-dom/client";
import "katex/dist/katex.min.css";
import "./styles.css";
import App from "./App.jsx";

// Sem StrictMode de propósito: em desenvolvimento ele montaria o ecrã do professor duas vezes e criaria duas salas.
createRoot(document.getElementById("root")).render(<App />);
