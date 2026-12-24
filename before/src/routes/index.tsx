import { createFileRoute, useLocation } from "@tanstack/react-router";
import { GameApp } from "@/ui/GameApp";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const search = useLocation({ select: location => location.searchStr });
  return <GameApp search={search} />;
}
