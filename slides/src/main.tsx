import "@fontsource/dotgothic16";
import "./deck.css";
import { createRoot } from "react-dom/client";
import { Deck } from "./Deck";
import { Presenter } from "./Presenter";

const isPresenter = new URLSearchParams(location.search).has("presenter");

if (isPresenter && "serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js");

createRoot(document.getElementById("root")!).render(isPresenter ? <Presenter /> : <Deck />);
