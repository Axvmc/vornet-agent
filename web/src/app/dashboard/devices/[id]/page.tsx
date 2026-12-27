import Link from "next/link";

type Params = { params: Promise<{ id: string }> };

export default async function DeviceDetailPage({ params }: Params) {
  const { id } = await params;

  return (
    <div className="p-6">
      <div className="mb-4">
        <p className="text-sm text-neutral-500">ID: {id}</p>
        <h1 className="text-2xl font-semibold">{id}</h1>
      </div>

      <div className="flex gap-2">
        <Link
          href={`/dashboard/chat?prompt=${encodeURIComponent(`investigasi kesehatan ${id}`)}`}
          className="rounded-full bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
        >
          Investigasi dengan AI
        </Link>
        <Link
          href="/dashboard/devices"
          className="rounded-full border px-4 py-2 text-xs hover:bg-neutral-50"
        >
          Kembali ke Devices
        </Link>
      </div>
    </div>
  );
}