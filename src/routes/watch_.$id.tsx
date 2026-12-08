import { createFileRoute } from "@tanstack/react-router";
import { WatchView } from "@/components/fx/WatchView";

export const Route = createFileRoute("/watch_/$id")({
  head: () => ({ meta: [{ title: "Watch — BirchOS TV" }, { name: "description", content: "Stream this title in HD on BirchOS TV." }, { property: "og:title", content: "Watch — BirchOS TV" }, { property: "og:description", content: "Stream this title in HD on BirchOS TV." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: Watch,
});

function Watch() {
  const { id } = Route.useParams();
  return <WatchView id={id} type="movie" src={`https://framextv.cc/embed/${id}?autoplay=1`} />;
}
