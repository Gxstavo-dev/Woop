import Charts from "../Chart";

export default function ChartPanel({ variant }: { variant?: string }) {
  return (
    <div
      data-panel="chart"
      className="h-full min-w-0 flex-1 flex flex-col"
    >
      <Charts variant={variant} />
    </div>
  );
}
