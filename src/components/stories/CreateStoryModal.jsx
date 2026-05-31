import { useState } from "react";

export function CreateStoryModal({ onCreate, onClose }) {
  const [title, setTitle] = useState("");
  const [preview, setPreview] = useState(null);
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function onFileChange(event) {
    const picked = event.target.files?.[0];
    if (!picked) return;
    setFile(picked);
    setPreview(URL.createObjectURL(picked));
  }

  async function submit(event) {
    event.preventDefault();
    if (!file) {
      setError("Выберите фото");
      return;
    }
    setIsSubmitting(true);
    setError("");
    try {
      await onCreate(file, title);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop">
      <form className="modal-card" onSubmit={submit}>
        <div className="modal-header">
          <div>
            <p className="eyebrow">Истории</p>
            <h3>Новая история</h3>
          </div>
          <button type="button" onClick={onClose}>Закрыть</button>
        </div>
        <label className="file-upload-label">
          Фото
          <input type="file" accept="image/*" onChange={onFileChange} />
        </label>
        {preview && <img src={preview} alt="Превью" className="upload-preview" />}
        <label>
          Подпись
          <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Что на фото?" />
        </label>
        {error && <p className="form-error">{error}</p>}
        <button className="primary-button" type="submit" disabled={isSubmitting}>{isSubmitting ? "Загрузка..." : "Опубликовать на 24 ч"}</button>
      </form>
    </div>
  );
}
