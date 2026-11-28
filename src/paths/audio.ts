import type { ListedRecording, RecordingKind } from "../model";
import { joinPath, pathKey } from "./pathKey";
import { parentOf } from "./pathKey";
import { placeRecording, rollupPath } from "./placement";
import { safeSegment } from "./sanitize";
import { localDate } from "./time";
import type { FolderTree } from "../pocket/folders";
import type { Settings } from "../settings/schema";

const EXTENSIONS = new Set(["m4a", "mp3", "wav", "ogg", "oga", "webm", "mp4", "aac", "flac"]);

/** The audio file sits beside the note for its recording (or the daily insight rollup). */
export function audioFolderFor(recording: ListedRecording, kind: RecordingKind, tree: FolderTree | null, settings: Settings): string {
	const placement = placeRecording(recording, kind, tree, settings);
	const siblingNote = Object.values(placement.files).find((path): path is string => typeof path === "string");
	return siblingNote
		? parentOf(siblingNote)
		: parentOf(rollupPath(localDate(recording.recordingAt, settings.timeZone), settings));
}

/** Stable prefix used to find an audio sidecar even when its container is unknown. */
export function audioPathPrefix(folder: string, recordingId: string): string {
	return `${joinPath(folder, safeSegment(recordingId, "recording").toLowerCase())}.`;
}

export function existingAudioPath(pathKeys: ReadonlySet<string>, folder: string, recordingId: string): string | null {
	const prefix = pathKey(audioPathPrefix(folder, recordingId));
	for (const path of pathKeys) {
		if (path.startsWith(prefix) && EXTENSIONS.has(path.slice(prefix.length))) return `${audioPathPrefix(folder, recordingId)}${path.slice(prefix.length)}`;
	}
	return null;
}

export function audioFilePath(folder: string, recordingId: string, extension: string): string {
	const normalized = extension.toLowerCase().replace(/^\./, "");
	const ext = EXTENSIONS.has(normalized) ? normalized : "m4a";
	return `${audioPathPrefix(folder, recordingId)}${ext}`;
}

/** Prefer the original filename, then the response MIME type, then Pocket's common M4A format. */
export function audioExtension(url: string, contentType: string, contentDisposition: string): string {
	const dispositionName = /filename\*?=(?:UTF-8''|")?([^;"]+)/i.exec(contentDisposition)?.[1];
	const urlName = new URL(url).pathname.split("/").pop();
	for (const name of [dispositionName, urlName]) {
		const ext = name?.split(".").pop()?.toLowerCase();
		if (ext && EXTENSIONS.has(ext)) return ext;
	}
	const mime = contentType.split(";")[0]?.trim().toLowerCase();
	const byMime: Record<string, string> = {
		"audio/mp4": "m4a",
		"audio/x-m4a": "m4a",
		"audio/mpeg": "mp3",
		"audio/mp3": "mp3",
		"audio/wav": "wav",
		"audio/x-wav": "wav",
		"audio/ogg": "ogg",
		"audio/webm": "webm",
		"audio/aac": "aac",
		"audio/flac": "flac",
	};
	return byMime[mime ?? ""] ?? "m4a";
}
