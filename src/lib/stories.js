import { getCollection } from "astro:content";

// Published stories, newest first. Same-date stories are ordered by file name,
// so the order doesn't depend on the order Astro happens to load the files.
export async function getPublishedStories() {
  return (await getCollection("stories"))
    .filter((s) => s.data.published)
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime() || a.id.localeCompare(b.id));
}

export const storyHref = (s) => `/stories/${s.id}/`;
