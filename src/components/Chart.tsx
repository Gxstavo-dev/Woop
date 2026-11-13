import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const data = [
  { day: 3, value: 2 },
  { day: 4, value: 3 },
  { day: 5, value: 3 },
  { day: 7, value: 6 },
  { day: 9, value: 5 },
  { day: 11, value: 8 },
  { day: 13, value: 7 },
  { day: 15, value: 11 },
  { day: 17, value: 10 },
  { day: 19, value: 13 },
  { day: 21, value: 12 },
  { day: 23, value: 16 },
];
export default function Charts() {
  return (
    <section className="h-full min-w-0 flex-1 flex flex-col p-3 gap-3">
      <h1 className="text-sm font-medium shrink-0">Actividad de oportunidades</h1>
      <div className="min-h-0 w-full flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={data}
            margin={{ top: 10, right: 10, bottom: 0, left: 10 }}
          >
            <CartesianGrid
              vertical={false}
              strokeDasharray="3 6"
              stroke="#3a3a3a"
            />

            <XAxis
              dataKey="day"
              ticks={[3, 5, 7, 9, 11, 13, 15, 17, 19, 23]}
              tickFormatter={(d) => `${d} nov`}
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#737373", fontSize: 11 }}
            />

            <YAxis hide tickCount={5} domain={["dataMin - 1", "dataMax + 1"]} />

            <Tooltip
              cursor={{ stroke: "#d4d4d4", strokeDasharray: "3 3" }}
              contentStyle={{
                background: "#ffffff",
                border: "1px solid #e5e5e5",
                borderRadius: 8,
                fontSize: 12,
                color: "#171717",
                boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
              }}
              labelFormatter={(d) => `${d} de noviembre`}
              formatter={(v) => [v, "Oportunidades"]}
            />

            <Line
              type="monotone"
              dataKey="value"
              stroke="#171717"
              strokeWidth={2}
              dot={false}
              activeDot={{
                r: 4,
                fill: "#171717",
                stroke: "#ffffff",
                strokeWidth: 2,
              }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
