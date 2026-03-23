import fs from "node:fs/promises";
import fsSync from "node:fs";
import path from "node:path";

function sanitizeFileNamePart(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function sanitizeId(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function normalizeExtension(fileName) {
  const raw = path.extname(fileName || "").toLowerCase();
  if (!raw) {
    return ".bin";
  }
  return raw.replace(/[^a-z0-9.]/g, "") || ".bin";
}

function getStoragePaths(storageDir) {
  return {
    jsonDir: path.join(storageDir, "json"),
    audioDir: path.join(storageDir, "audio")
  };
}

async function ensureStorageDirs(storageDir) {
  const { jsonDir, audioDir } = getStoragePaths(storageDir);
  await fs.mkdir(jsonDir, { recursive: true });
  await fs.mkdir(audioDir, { recursive: true });
  return { jsonDir, audioDir };
}

async function createUniqueId(jsonDir, baseId) {
  let candidate = baseId || `entry-${Date.now()}`;
  let counter = 1;
  while (true) {
    const jsonPath = path.join(jsonDir, `${candidate}.json`);
    if (!fsSync.existsSync(jsonPath)) {
      return candidate;
    }
    candidate = `${baseId}-${counter}`;
    counter += 1;
  }
}

export async function saveMajorBeatsBundle(storageDir, payload) {
  const { jsonDir, audioDir } = await ensureStorageDirs(storageDir);
  const preferredId =
    sanitizeId(payload.entry.id) || sanitizeId(payload.entry.name) || `entry-${Date.now()}`;
  const id = await createUniqueId(jsonDir, preferredId);
  const audioExtension = normalizeExtension(payload.audioFileName);
  const audioFileName = `${id}${audioExtension}`;
  const audioPath = path.join(audioDir, audioFileName);
  const audioBytes = Buffer.from(payload.audioBase64, "base64");
  await fs.writeFile(audioPath, audioBytes);

  const serializable = {
    id,
    savedAtIso: new Date().toISOString(),
    entry: payload.entry,
    audio: {
      fileName: payload.audioFileName,
      mimeType: payload.audioMimeType,
      storedFileName: audioFileName
    },
    majorBeats: payload.majorBeats
  };
  const jsonFileName = `${id}.json`;
  const jsonPath = path.join(jsonDir, jsonFileName);
  await fs.writeFile(jsonPath, JSON.stringify(serializable, null, 2), "utf8");

  return {
    id,
    fileName: jsonFileName,
    filePath: jsonPath,
    audioFilePath: audioPath
  };
}

export async function listSavedBeatEntries(storageDir) {
  const { jsonDir } = await ensureStorageDirs(storageDir);
  const files = await fs.readdir(jsonDir);
  const summaries = [];

  for (const fileName of files) {
    if (!fileName.endsWith(".json")) {
      continue;
    }
    const filePath = path.join(jsonDir, fileName);
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);
    summaries.push({
      id: parsed.id,
      savedAtIso: parsed.savedAtIso,
      entryName: parsed.entry?.name ?? "Untitled",
      fileName: parsed.entry?.fileName ?? "",
      durationSeconds: parsed.entry?.durationSeconds ?? 0,
      majorBeatCount: Array.isArray(parsed.majorBeats) ? parsed.majorBeats.length : 0
    });
  }

  summaries.sort((a, b) => (a.savedAtIso < b.savedAtIso ? 1 : -1));
  return summaries;
}

export async function readSavedBeatEntry(storageDir, id) {
  const { jsonDir } = await ensureStorageDirs(storageDir);
  const safeId = sanitizeId(id);
  if (!safeId) {
    return null;
  }
  const jsonPath = path.join(jsonDir, `${safeId}.json`);
  if (!fsSync.existsSync(jsonPath)) {
    return null;
  }
  const raw = await fs.readFile(jsonPath, "utf8");
  return JSON.parse(raw);
}

export function createAudioReadStream(storageDir, entry) {
  const { audioDir } = getStoragePaths(storageDir);
  const storedFileName = entry?.audio?.storedFileName;
  if (!storedFileName) {
    return null;
  }
  const audioPath = path.join(audioDir, storedFileName);
  if (!fsSync.existsSync(audioPath)) {
    return null;
  }
  return {
    stream: fsSync.createReadStream(audioPath),
    mimeType: entry?.audio?.mimeType || "application/octet-stream"
  };
}
