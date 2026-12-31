/** pnpm stories [count]: has Claude write stories for the next items that have none, using the logged-in claude CLI. */
import { openDb } from "./db.ts";
import { writeStories } from "./story-writer.ts";

const count = Number(process.argv[2] ?? 100);
if (!Number.isInteger(count) || count < 1) throw new Error("Usage: pnpm stories [count]");

const { total, saved } = await writeStories(openDb(), count, (progress) => console.log(`${progress.saved}/${progress.total} stories saved`));
if (saved < total) {
  process.exitCode = 1;
  console.error(`${total - saved} left without a story. Run pnpm stories again to retry them.`);
}
