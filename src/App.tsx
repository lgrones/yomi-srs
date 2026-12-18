import { useState } from "react";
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

export function App() {
  const [screen, setScreen] = useState<Screen>({ name: "dashboard" });
  const home = () => setScreen({ name: "dashboard" });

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
          onLessons={() => setScreen({ name: "lessons" })}
          onReviews={() => setScreen({ name: "reviews" })}
          onPractice={(set) => setScreen({ name: "practice", set })}
          onItem={(id) => setScreen({ name: "item", id })}
        />
      );
  }
}
