// Merkt sich Analysen pro Foto, damit dasselbe Foto immer dieselben Werte liefert.
// Bei Änderungen an Prompt oder Modell die Version erhöhen.
const CACHE_KEY = "snapai_scans_v1";
const MAX_ENTRIES = 200;

type CacheEntry = [hash: string, result: unknown];

const readEntries = (): CacheEntry[] => {
  try {
    const stored = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "[]");
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
};

export const hashImage = async (dataUrl: string): Promise<string | null> => {
  try {
    const bytes = new TextEncoder().encode(dataUrl);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
  } catch {
    return null; // crypto.subtle gibt es nur über HTTPS oder localhost
  }
};

export const getCachedScan = <T>(hash: string): T | null =>
  (readEntries().find(([h]) => h === hash)?.[1] as T | undefined) ?? null;

export const cacheScan = (hash: string, result: unknown): void => {
  try {
    const others = readEntries().filter(([h]) => h !== hash);
    const entries = [[hash, result], ...others].slice(0, MAX_ENTRIES);
    localStorage.setItem(CACHE_KEY, JSON.stringify(entries));
  } catch {
    // Speicher voll oder gesperrt: dann wird beim nächsten Mal neu analysiert
  }
};
