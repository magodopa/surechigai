import { networkInterfaces } from "node:os";
import { join, normalize, sep } from "node:path";
import { applyTimerCommand, initialTimer } from "../src/presenter-logic";
import { indexMessage, parseMessage, pingMessage, pongMessage, revealMessage, timerStateMessage } from "./protocol";

const PORT = Number(process.env.PORT ?? 1432);
const DIST = join(import.meta.dir, "..", "dist");
const TOPIC = "deck";

let index = 0;
let timer = initialTimer;
let revealed = false;

const server = Bun.serve({
  port: PORT,
  hostname: "0.0.0.0",
  async fetch(req, srv) {
    const { pathname } = new URL(req.url);
    if (pathname === "/ws") return srv.upgrade(req) ? undefined : new Response("upgrade failed", { status: 400 });

    const path = normalize(join(DIST, pathname === "/" ? "index.html" : pathname));
    if (path !== DIST && !path.startsWith(DIST + sep)) return new Response("forbidden", { status: 403 });
    const file = Bun.file(path);
    return (await file.exists()) ? new Response(file) : new Response("not found", { status: 404 });
  },
  websocket: {
    open(ws) {
      ws.subscribe(TOPIC);
      ws.send(indexMessage(index));
      ws.send(timerStateMessage(timer, Date.now()));
      ws.send(revealMessage(revealed));
    },
    message(ws, raw) {
      const message = parseMessage(String(raw));
      if (!message) return;
      if (message.kind === "index") {
        index = message.index;
        server.publish(TOPIC, indexMessage(index));
        return;
      }
      if (message.kind === "timerCommand") {
        timer = applyTimerCommand(timer, message.command, Date.now());
        server.publish(TOPIC, timerStateMessage(timer, Date.now()));
        return;
      }
      if (message.kind === "reveal") {
        revealed = message.revealed;
        server.publish(TOPIC, revealMessage(revealed));
        return;
      }
      if (message.kind === "timerState") return;
      ws.publish(TOPIC, message.kind === "ping" ? pingMessage(message.id) : pongMessage(message.id));
    },
  },
});

const addresses = Object.values(networkInterfaces())
  .flat()
  .filter((a) => a?.family === "IPv4" && !a.internal)
  .map((a) => a!.address);

console.log(`スライド     http://localhost:${PORT}/`);
for (const address of addresses) console.log(`発表者ノート http://${address}:${PORT}/?presenter`);
