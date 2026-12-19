import "@fontsource/dotgothic16";
import "./deck.css";
import { createRoot } from "react-dom/client";
import { Deck } from "./Deck";

createRoot(document.getElementById("root")!).render(<Deck />);
