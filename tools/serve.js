// Local preview: run it and open the address it prints. It answers only to this computer.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".csv": "text/csv", ".json": "application/json", ".png": "image/png" };

createServer(async (request, response) => {
  const send = (status, body, type = "text/plain") => response.writeHead(status, { "content-type": `${type}; charset=utf-8`, "cache-control": "no-store" }).end(body);
  try {
    const path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    const file = resolve(ROOT, `.${path === "/" ? "/index.html" : path}`);
    const type = TYPES[extname(file)];
    if (!file.startsWith(ROOT + sep) || !type) return send(404, "Not found\n");
    send(200, await readFile(file), type);
  } catch {
    send(404, "Not found\n");
  }
}).listen(4173, "127.0.0.1", () => console.log("Particle Model Lab: http://127.0.0.1:4173/"));
