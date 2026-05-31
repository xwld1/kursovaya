import { useEffect } from "react";
import { mediaUrl } from "../../api";
import { Avatar } from "../Avatar";

export function StoryViewer({ story, stories, onClose, onNavigate }) {
  const index = stories.findIndex((item) => item.id === story.id);
  const hasPrev = index > 0;
  const hasNext = index >= 0 && index < stories.length - 1;

  function goPrev() {
    if (hasPrev) onNavigate(stories[index - 1]);
  }

  function goNext() {
    if (hasNext) onNavigate(stories[index + 1]);
  }

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowLeft" && hasPrev) goPrev();
      if (event.key === "ArrowRight" && hasNext) goNext();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [story.id, stories, onClose, onNavigate, hasPrev, hasNext]);

  return (
    <div className="story-viewer-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <button type="button" className="story-viewer-close" onClick={(event) => { event.stopPropagation(); onClose(); }}>Закрыть</button>
      {hasPrev && (
        <button type="button" className="story-viewer-nav story-viewer-nav-prev" onClick={(event) => { event.stopPropagation(); goPrev(); }}>
          Назад
        </button>
      )}
      {hasNext && (
        <button type="button" className="story-viewer-nav story-viewer-nav-next" onClick={(event) => { event.stopPropagation(); goNext(); }}>
          Далее
        </button>
      )}
      <div className="story-viewer-content" onClick={(event) => event.stopPropagation()}>
        {story.image_url ? (
          <img src={mediaUrl(story.image_url)} alt={story.title} className="story-viewer-image" />
        ) : (
          <div className="story-viewer-placeholder">Нет изображения</div>
        )}
        <div className="story-viewer-meta">
          <Avatar item={story} />
          <div>
            <strong>{story.author}</strong>
            <p>{story.title}</p>
            <span>{story.time}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
