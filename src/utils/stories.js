import { STORY_COLORS } from "../constants";

export function formatStoryTime(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.max(1, Math.floor(diff / 60000));
  if (minutes < 60) return `${minutes} мин`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ч`;
  return `${Math.floor(hours / 24)} д`;
}

export function mapStory(story, index) {
  return {
    id: story.id,
    user_id: story.user_id,
    author: story.author_name,
    title: story.title,
    time: formatStoryTime(story.created_at),
    image_url: story.image_url,
    avatar_initials: story.avatar_initials,
    avatar_color: story.avatar_color,
    avatar_url: story.avatar_url,
    color: STORY_COLORS[index % STORY_COLORS.length]
  };
}
