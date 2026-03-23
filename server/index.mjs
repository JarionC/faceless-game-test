import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnvFile } from "./loadEnvFile.mjs";
import { getServerConfig } from "./config.mjs";
import { validateSavePayload } from "./validation.mjs";
import {
  createAudioReadStream,
  listSavedBeatEntries,
  readSavedBeatEntry,
  saveMajorBeatsBundle
} from "./storage.mjs";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
loadEnvFile(rootDir);
const config = getServerConfig(rootDir);

function withCorsHeaders(headers = {}) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    ...headers
  };
}

function readJsonBody(request, maxBodyBytes) {
  return new Promise((resolve, reject) => {
    let raw = "";
    let bytes = 0;
    request.on("data", (chunk) => {
      bytes += chunk.length;
      raw += chunk;
      if (bytes > maxBodyBytes) {
        reject(new Error("Request body too large."));
      }
    });
    request.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON body."));
      }
    });
    request.on("error", reject);
  });
}

const server = http.createServer(async (request, response) => {
  if (!request.url) {
    response.writeHead(400, withCorsHeaders({ "Content-Type": "application/json" }));
    response.end(JSON.stringify({ error: "Invalid request URL." }));
    return;
  }

  if (request.method === "OPTIONS") {
    response.writeHead(204, withCorsHeaders());
    response.end();
    return;
  }

  const requestUrl = new URL(request.url, `http://${request.headers.host || "localhost"}`);

  if (request.method === "POST" && requestUrl.pathname === "/api/beats/save") {
    try {
      const payload = await readJsonBody(request, config.maxBodyBytes);
      const validationError = validateSavePayload(payload);
      if (validationError) {
        response.writeHead(400, withCorsHeaders({ "Content-Type": "application/json" }));
        response.end(JSON.stringify({ error: validationError }));
        return;
      }

      const { id, fileName, filePath } = await saveMajorBeatsBundle(config.storageDir, payload);
      response.writeHead(200, withCorsHeaders({ "Content-Type": "application/json" }));
      response.end(
        JSON.stringify({
          ok: true,
          id,
          fileName,
          filePath
        })
      );
      return;
    } catch (error) {
      response.writeHead(500, withCorsHeaders({ "Content-Type": "application/json" }));
      response.end(
        JSON.stringify({
          error: error instanceof Error ? error.message : "Failed to save major beats."
        })
      );
      return;
    }
  }

  if (request.method === "GET" && requestUrl.pathname === "/api/beats/list") {
    try {
      const entries = await listSavedBeatEntries(config.storageDir);
      response.writeHead(200, withCorsHeaders({ "Content-Type": "application/json" }));
      response.end(JSON.stringify({ ok: true, entries }));
      return;
    } catch (error) {
      response.writeHead(500, withCorsHeaders({ "Content-Type": "application/json" }));
      response.end(
        JSON.stringify({
          error: error instanceof Error ? error.message : "Failed to list saved beats."
        })
      );
      return;
    }
  }

  const detailMatch = requestUrl.pathname.match(/^\/api\/beats\/([^/]+)$/);
  if (request.method === "GET" && detailMatch) {
    const id = decodeURIComponent(detailMatch[1]);
    const entry = await readSavedBeatEntry(config.storageDir, id);
    if (!entry) {
      response.writeHead(404, withCorsHeaders({ "Content-Type": "application/json" }));
      response.end(JSON.stringify({ error: "Saved entry not found." }));
      return;
    }
    response.writeHead(200, withCorsHeaders({ "Content-Type": "application/json" }));
    response.end(JSON.stringify({ ok: true, entry }));
    return;
  }

  const audioMatch = requestUrl.pathname.match(/^\/api\/beats\/([^/]+)\/audio$/);
  if (request.method === "GET" && audioMatch) {
    const id = decodeURIComponent(audioMatch[1]);
    const entry = await readSavedBeatEntry(config.storageDir, id);
    if (!entry) {
      response.writeHead(404, withCorsHeaders({ "Content-Type": "application/json" }));
      response.end(JSON.stringify({ error: "Saved entry not found." }));
      return;
    }
    const streamInfo = createAudioReadStream(config.storageDir, entry);
    if (!streamInfo) {
      response.writeHead(404, withCorsHeaders({ "Content-Type": "application/json" }));
      response.end(JSON.stringify({ error: "Saved audio not found." }));
      return;
    }
    response.writeHead(
      200,
      withCorsHeaders({
        "Content-Type": streamInfo.mimeType,
        "Cache-Control": "no-store"
      })
    );
    streamInfo.stream.pipe(response);
    return;
  }

  response.writeHead(404, withCorsHeaders({ "Content-Type": "application/json" }));
  response.end(JSON.stringify({ error: "Not found." }));
});

server.listen(config.port, () => {
  console.log(`Beat API listening on http://localhost:${config.port}`);
  console.log(`Beat storage directory: ${config.storageDir}`);
});
