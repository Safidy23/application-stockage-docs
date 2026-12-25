import type { Key } from "@/lib/i18n";

export const labelKey: Record<string, Key> = {
  upload: "act_upload", login: "act_login", register: "act_register", share: "act_share", unshare: "act_unshare",
  trash: "act_trash", restore: "act_restore", delete: "act_delete", rename: "act_rename",
  "vault.setup": "act_vault_setup", "vault.unlock": "act_vault_unlock", "vault.fail": "act_vault_fail",
  "vault.in": "act_vault_in", "vault.out": "act_vault_out", profile: "act_profile", "transfer.send": "act_transfer_send", "transfer.save": "act_transfer_save",
  "admin.delete_file": "act_admin_delete_file", "admin.delete_user": "act_admin_delete_user",
  "admin.suspend": "act_admin_suspend", "admin.reactivate": "act_admin_reactivate",
  "admin.revoke_share": "act_admin_revoke", "admin.maintenance": "act_admin_maintenance", "admin.profile": "act_admin_profile",
  "feedback.send": "act_feedback_send", "admin.broadcast": "act_admin_broadcast", "admin.newsletter": "act_admin_news", "admin.feedback": "act_admin_fb", "admin.feedback_delete": "act_admin_fb_del",
};
