import { Avatar } from "../Avatar";

export function StoriesRow({ stories, activeStoryId, onStoryChange, onViewStory, onCreateStory }) {
  function openStory(story) {
    onStoryChange(story.id);
    onViewStory(story);
  }

  return (
    <div className="stories-row">
      <button type="button" className="story-item story-add" onClick={onCreateStory}>
        <span className="story-ring story-ring-add">+</span>
        <span>Добавить</span>
      </button>
      {stories.map((story) => (
        <button type="button" className={`story-item ${story.id === activeStoryId ? "active" : ""}`} key={story.id} onClick={() => openStory(story)}>
          <span className={`story-ring bg-gradient-to-br ${story.color}`}>
            <Avatar item={story} />
          </span>
          <span>{story.author}</span>
        </button>
      ))}
    </div>
  );
}
