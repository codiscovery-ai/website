import { hydrateRoot, createRoot } from "react-dom/client";
import { Shell } from "./Shell";
import "./style.css";
const root = document.getElementById("root")!;
const app = <Shell path={location.pathname} />;
if (root.querySelector(".room")) hydrateRoot(root, app);
else createRoot(root).render(app);
