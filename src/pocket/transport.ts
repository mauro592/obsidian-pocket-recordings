import { requestUrl } from "obsidian";

export interface HttpRequest {
	url: string;
	method: "GET";
	headers: Record<string, string>;
}

export interface HttpResponse {
	status: number;
	json: unknown;
	headers: Record<string, string>;
}

export type Requester = (request: HttpRequest) => Promise<HttpResponse>;

export interface DownloadedBinary {
	data: ArrayBuffer;
	contentType: string;
	contentDisposition: string;
}

/** Obsidian's `requestUrl`, which works on desktop and mobile without Node APIs. */
export const obsidianRequester: Requester = async (request) => {
	const response = await requestUrl({ ...request, throw: false });
	let json: unknown = null;
	try {
		json = response.json as unknown;
	} catch {
		json = null;
	}
	return { status: response.status, json, headers: response.headers };
};

/** Fetches Pocket's short-lived signed URL without forwarding the Pocket API key. */
export async function obsidianBinaryDownloader(url: string): Promise<DownloadedBinary> {
	const parsed = new URL(url);
	if (parsed.protocol !== "https:") throw new Error("Pocket returned an audio URL that is not HTTPS.");
	const response = await requestUrl({ url, method: "GET", throw: false });
	if (response.status < 200 || response.status >= 300) throw new Error(`Audio download answered with HTTP ${response.status}.`);
	const contentType = response.headers["content-type"] ?? response.headers["Content-Type"] ?? "";
	if (contentType && !contentType.toLowerCase().startsWith("audio/") && contentType.toLowerCase() !== "application/octet-stream") {
		throw new Error(`Pocket returned an unexpected audio content type: ${contentType}.`);
	}
	return {
		data: response.arrayBuffer,
		contentType,
		contentDisposition: response.headers["content-disposition"] ?? response.headers["Content-Disposition"] ?? "",
	};
}

export function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/** Rejects with `onTimeout()` when `promise` has not settled within `ms`. */
export function withTimeout<T>(promise: Promise<T>, ms: number, onTimeout: () => Error): Promise<T> {
	return new Promise((resolve, reject) => {
		const id = window.setTimeout(() => reject(onTimeout()), ms);
		promise.then(
			(value) => {
				window.clearTimeout(id);
				resolve(value);
			},
			(error: unknown) => {
				window.clearTimeout(id);
				reject(error instanceof Error ? error : new Error(String(error)));
			},
		);
	});
}

export function header(headers: Record<string, string>, name: string): string | undefined {
	const lower = name.toLowerCase();
	for (const [key, value] of Object.entries(headers)) {
		if (key.toLowerCase() === lower) {
			return value;
		}
	}
	return undefined;
}
