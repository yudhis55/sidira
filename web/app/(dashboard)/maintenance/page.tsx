import type { Metadata } from "next";
import { getMaintenanceData } from "@/lib/auth/perawatan";
import { getUser } from "@/lib/auth/utils";
import { todayString } from "@/lib/business-logic";
import { MaintenanceClient } from "@/components/perawatan/maintenance-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Maintenance — SIDIRA",
};

export default async function MaintenancePage() {
  const [data, user] = await Promise.all([
    getMaintenanceData().catch(() => null),
    getUser(),
  ]);

  if (!data) {
    return (
      <div>
        <h1 className="m-0 text-[22px] font-bold leading-tight tracking-tight text-foreground">
          Maintenance
        </h1>
        <p
          role="alert"
          className="mt-4 rounded-md border border-border bg-surface px-4 py-3 text-[13px] text-danger"
        >
          Gagal memuat data maintenance. Coba muat ulang halaman.
        </p>
      </div>
    );
  }

  const canEdit = user?.role === "admin" || user?.role === "editor";

  return (
    <MaintenanceClient
      rows={data.rows}
      logs={data.logs}
      items={data.items}
      canEdit={canEdit}
      today={todayString()}
      petugasDefault={user?.nama ?? ""}
    />
  );
}
