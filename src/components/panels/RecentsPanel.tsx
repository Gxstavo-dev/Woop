import Recents from "../Recents";

export default function RecentsPanel({ variant }: { variant?: string }) {
  return (
    <div data-panel="recents">
      <Recents variant={variant} />
    </div>
  );
}
