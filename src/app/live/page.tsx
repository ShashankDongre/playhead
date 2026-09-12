import { LiveRoom } from "@/components/spotify/live-room";
export const metadata = {
  title: "PLAYHEAD — Private listening room",
  robots: { index: false, follow: false },
};
export default function LivePage() {
  return <LiveRoom />;
}
