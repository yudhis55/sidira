import type { Metadata } from "next";
import { getKalibrasiData } from "@/lib/auth/perawatan";
import { getUser } from "@/lib/auth/utils";
import { todayString } from "@/lib/business-logic";
import { KalibrasiClient } from "@/components/perawatan/kalibrasi-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kalibrasi — SIDIRA",
};

export default async function KalibrasiPage() {
  const [data, user] = await Promise.all([
    getKalibrasiData().catch(() => null),
    getUser(),
  ]);

  if (!data) {
    return (
      <div>
        <h1 className="m-0 text-[22px] font-bold leading-tight tracking-tight text-foreground">
          Kalibrasi
        </h1>
        <p
          role="alert"
          className="mt-4 rounded-md border border-border bg-surface px-4 py-3 text-[13px] text-danger"
        >
          Gagal memuat data kalibrasi. Coba muat ulang halaman.
        </p>
      </div>
    );
  }

  const canEdit = user?.role === "admin" || user?.role === "editor";

  return (
    <KalibrasiClient
      rows={data.rows}
      logs={data.logs}
      items={data.items}
      canEdit={canEdit}
      today={todayString()}
      petugasDefault={user?.nama ?? ""}
    />
  );
}
