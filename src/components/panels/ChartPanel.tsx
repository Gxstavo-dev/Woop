import Charts from "../Chart";

export default function ChartPanel() {
  return (
    <div
      data-panel="chart"
      className="h-full min-w-0 flex-1 flex flex-col"
    >
      <Charts />
    </div>
  );
}
