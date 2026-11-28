import { db } from "@app/shared/db";
import { pricingPlans } from "@app/shared/schema";
import {
  EVENT_LIMITS,
  limitsFromStoredPlan,
  setActivePlanCatalog,
  type PlanLimits,
} from "./event-limits.js";

let lastErrorAt = 0;

export async function refreshPlanCatalog() {
  try {
    const rows = await db
      .select({
        key: pricingPlans.key,
        maxMediaCount: pricingPlans.maxMediaCount,
        allowModeration: pricingPlans.allowModeration,
        allowPassword: pricingPlans.allowPassword,
        allowCustomization: pricingPlans.allowCustomization,
        allowZipDownload: pricingPlans.allowZipDownload,
        allowGuestLikes: pricingPlans.allowGuestLikes,
        allowPov: pricingPlans.allowPov,
        allowRevealDate: pricingPlans.allowRevealDate,
        allowPhotoWall: pricingPlans.allowPhotoWall,
        allowDeleteAll: pricingPlans.allowDeleteAll,
        uploadWindowMonths: pricingPlans.uploadWindowMonths,
      })
      .from(pricingPlans);

    const catalog: Record<string, PlanLimits> = {
      free: { ...EVENT_LIMITS.free },
      premium: { ...EVENT_LIMITS.premium },
      pro: { ...EVENT_LIMITS.pro },
    };
    for (const row of rows) {
      catalog[row.key] = limitsFromStoredPlan(row.key, row);
    }
    setActivePlanCatalog(catalog);
  } catch (error) {
    if (Date.now() - lastErrorAt > 60_000) {
      lastErrorAt = Date.now();
      console.error("Failed to load plan capabilities", error);
    }
  }
}
