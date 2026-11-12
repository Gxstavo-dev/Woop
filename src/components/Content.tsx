import Resume from "./Resume";
import Recents from "./Recents";

export default function Content() {
  return (
    <section className="w-full h-full flex flex-col gap-2">
      <Resume />
      <Recents />
    </section>
  );
}
