export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-40 rounded-xl bg-slate-200/80" />
      <div className="flex flex-wrap gap-2">
        <div className="h-9 w-24 rounded-lg bg-slate-200" />
        <div className="h-9 w-28 rounded-lg bg-slate-200" />
        <div className="h-9 w-32 rounded-lg bg-slate-200" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-60 rounded-xl border border-slate-200 bg-white p-5 space-y-4"
          >
            <div className="flex justify-between">
              <div className="h-5 w-20 rounded-full bg-slate-200" />
              <div className="h-5 w-16 rounded-full bg-slate-200" />
            </div>
            <div className="h-6 w-3/4 rounded bg-slate-200" />
            <div className="h-10 w-full rounded bg-slate-100" />
            <div className="h-10 w-full rounded-lg bg-slate-200" />
          </div>
        ))}
      </div>
    </div>
  );
}
