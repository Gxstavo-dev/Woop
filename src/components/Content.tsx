import ChartPanel from "./panels/ChartPanel";
import CalendarPanel from "./panels/CalendarPanel";
import RecentsPanel from "./panels/RecentsPanel";
import FollowUpsPanel from "./panels/FollowUpsPanel";
import WeeklyGoalBar from "./panels/WeeklyGoalBar";

export default function Content() {
  return (
    <section className="h-full flex-1 min-w-0 flex flex-col gap-2 px-3 pb-20 pt-12 overflow-hidden">
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3">
        <ChartPanel />
        <CalendarPanel />
      </div>
      <WeeklyGoalBar />
      <FollowUpsPanel />
      <RecentsPanel />
    </section>
  );
}
