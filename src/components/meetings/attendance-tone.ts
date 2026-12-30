import type { AttendanceStatus } from "@/db/schema";

export const attendanceTone: Record<AttendanceStatus, string> = {
  anwesend: "border-success bg-success-soft text-success",
  entschuldigt: "border-warning bg-warning-soft text-warning",
  fehlt: "border-danger bg-danger-soft text-danger",
};
