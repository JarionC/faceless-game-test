function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

export function validateSavePayload(payload) {
  if (!payload || typeof payload !== "object") {
    return "Body must be a JSON object.";
  }

  const entry = payload.entry;
  if (!entry || typeof entry !== "object") {
    return "Missing entry object.";
  }

  if (typeof entry.name !== "string" || !entry.name.trim()) {
    return "entry.name is required.";
  }

  if (typeof entry.fileName !== "string" || !entry.fileName.trim()) {
    return "entry.fileName is required.";
  }

  if (!isFiniteNumber(entry.durationSeconds) || entry.durationSeconds < 0) {
    return "entry.durationSeconds must be a non-negative number.";
  }

  const majorBeats = payload.majorBeats;
  if (!Array.isArray(majorBeats)) {
    return "majorBeats must be an array.";
  }

  for (const beat of majorBeats) {
    if (!beat || typeof beat !== "object") {
      return "Each major beat must be an object.";
    }
    if (!isFiniteNumber(beat.timeSeconds) || beat.timeSeconds < 0) {
      return "Each major beat timeSeconds must be a non-negative number.";
    }
    if (!isFiniteNumber(beat.strength) || beat.strength < 0 || beat.strength > 1) {
      return "Each major beat strength must be between 0 and 1.";
    }
  }

  if (typeof payload.audioFileName !== "string" || !payload.audioFileName.trim()) {
    return "audioFileName is required.";
  }

  if (typeof payload.audioMimeType !== "string" || !payload.audioMimeType.trim()) {
    return "audioMimeType is required.";
  }

  if (typeof payload.audioBase64 !== "string" || !payload.audioBase64.trim()) {
    return "audioBase64 is required.";
  }

  return null;
}
