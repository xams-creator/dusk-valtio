import { createRoot } from "react-dom/client";

import "@/init.tsx";
import App from "@/app.tsx";
import "./stores/computed";

createRoot(document.getElementById("root")!).render(<App />);
