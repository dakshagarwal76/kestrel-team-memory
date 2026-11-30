import { Channel } from "@/components/channel";
import { SiteMark } from "@/components/site-mark";

export default function DecisionsPage() {
  return (
    <main className="page">
      <SiteMark />
      <h1>#decisions</h1>
      <p className="lede">A message here is stored with the wiki. The next question reads it.</p>
      <Channel />
    </main>
  );
}
