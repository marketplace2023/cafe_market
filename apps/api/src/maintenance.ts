import { existsSync } from "node:fs"
import { resolve } from "node:path"
import { apiRoot } from "./env.js"
export const maintenanceFile = resolve(apiRoot, "maintenance.lock")
export const inMaintenance = () =>
  process.env.MAINTENANCE_MODE === "true" || existsSync(maintenanceFile)
