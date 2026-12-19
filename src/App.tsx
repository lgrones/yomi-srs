import { useEffect, useState } from "react";
import type { PracticeSet } from "../shared/types.ts";
import { Dashboard } from "./Dashboard.tsx";
import { Item } from "./Item.tsx";
import { Lessons } from "./Lessons.tsx";
import { Practice } from "./Practice.tsx";
import { Reviews } from "./Reviews.tsx";

type Screen =
  | { name: "dashboard" }
  | { name: "lessons" }
  | { name: "reviews" }
  | { name: "practice"; set: PracticeSet }
  | { name: "item"; id: number };

const DASHBOARD: Screen = { name: "dashboard" };

/** The screen kept in this history entry. Only screens opened from the dashboard push one. */
function screenInHistory(): Screen | null {
  return (history.state as { screen?: Screen } | null)?.screen ?? null;
}

/**
 * No router: each screen opened from the dashboard gets a history entry, so the browser's
 * (or the mouse's) back button returns to the dashboard and a reload stays on the screen.
 */
export function App() {
  const [screen, setScreen] = useState<Screen>(() => screenInHistory() ?? DASHBOARD);

  useEffect(() => {
    const onPop = () => setScreen(screenInHistory() ?? DASHBOARD);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  function open(next: Screen) {
    history.pushState({ screen: next }, "");
    setScreen(next);
  }

  // Going back, rather than pushing the dashboard, keeps back and forward meaning what they say.
  const home = () => (screenInHistory() ? history.back() : setScreen(DASHBOARD));

  switch (screen.name) {
    case "lessons":
      return <Lessons onExit={home} />;
    case "reviews":
      return <Reviews onExit={home} />;
    case "practice":
      return <Practice set={screen.set} onExit={home} />;
    case "item":
      return <Item id={screen.id} onExit={home} />;
    default:
      return (
        <Dashboard
          onLessons={() => open({ name: "lessons" })}
          onReviews={() => open({ name: "reviews" })}
          onPractice={(set) => open({ name: "practice", set })}
          onItem={(id) => open({ name: "item", id })}
        />
      );
  }
}
