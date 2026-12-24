import { getVaultState } from "@/app/(dashboard)/vault-actions";
import { FileTable } from "@/components/files/file-table";
import { PageHeader } from "@/components/layout/page-header";
import { VaultGate } from "@/components/security/vault-gate";
import { getT } from "@/lib/i18n-server";
import { loadFiles } from "@/lib/queries";

export const metadata = { title: "SafeBox" };

export default async function VaultPage() {
  const { t } = await getT();
  let state;
  try { state = await getVaultState(); }
  catch { state = null; }
  const unlocked = state?.unlocked ?? false;
  const files = unlocked ? (await loadFiles()).filter((f) => f.is_vault && !f.deleted_at) : [];
  return (
    <>
      <PageHeader title={t("nav_vault")} description={t("p_vault_d")} />
      <VaultGate state={state} unavailable={state === null}>
        <FileTable files={files} vault emptyText={t("v_empty")} />
      </VaultGate>
    </>
  );
}
