import { buildBackup } from "@/lib/backup";
import { setLastResetBackup, type LastResetBackup } from "@/lib/db";
import { fileStamp, saveSilently } from "@/lib/native-files";
import type { FinanceData } from "@/lib/types";

/**
 * Persists a recovery JSON snapshot both in IndexedDB meta (`lastResetBackup`)
 * and silently to the device's `Documents/Dompet/` folder (no-op in browser).
 */
export async function saveSafetySnapshot(
  data: FinanceData,
  prefix: "pre-restore" | "pre-reset",
  iso = new Date().toISOString()
): Promise<LastResetBackup> {
  const json = buildBackup(data, iso);
  const entry: LastResetBackup = { savedAt: iso, json };
  await setLastResetBackup(entry);
  await saveSilently(
    `dompet-${prefix}-${fileStamp(new Date(iso))}.json`,
    json,
    "application/json"
  );
  return entry;
}
