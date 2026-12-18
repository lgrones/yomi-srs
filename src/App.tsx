import { useState } from "react";
import { Dashboard } from "./Dashboard.tsx";
import { Lessons } from "./Lessons.tsx";
import { Reviews } from "./Reviews.tsx";

type Screen = "dashboard" | "lessons" | "reviews";

export function App() {
  const [screen, setScreen] = useState<Screen>("dashboard");
  const home = () => setScreen("dashboard");

  if (screen === "lessons") return <Lessons onExit={home} />;
  if (screen === "reviews") return <Reviews onExit={home} />;
  return <Dashboard onLessons={() => setScreen("lessons")} onReviews={() => setScreen("reviews")} />;
}
