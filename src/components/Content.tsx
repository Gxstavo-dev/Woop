import Resume from "./Resume";
import Recents from "./Recents";

export default function Content() {
  return (
    <section className="h-full flex-1 min-w-0 flex flex-col gap-2 px-3 pb-20 pt-12 overflow-hidden">
      <Resume />
      <Recents />
    </section>
  );
}
