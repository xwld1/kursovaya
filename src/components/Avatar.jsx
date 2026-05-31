import { mediaUrl } from "../api";

export function Avatar({ item, className = "" }) {
  const url = mediaUrl(item?.avatar_url);
  if (url) {
    return <img src={url} alt="" className={`avatar avatar-photo ${className}`} />;
  }
  return <span className={`avatar ${item?.avatar_color || "avatar-blue"} ${className}`}>{item?.avatar_initials || "К"}</span>;
}
