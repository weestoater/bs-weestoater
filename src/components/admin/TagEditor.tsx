import { useId, useState } from "react";

interface TagEditorProps {
  tags: string[];
  onChange: (tags: string[]) => void;
}

export const TagEditor = ({ tags, onChange }: TagEditorProps) => {
  const [newTag, setNewTag] = useState("");
  const inputId = useId();

  const addTag = () => {
    const tag = newTag.trim();
    if (tag && !tags.includes(tag)) {
      onChange([...tags, tag]);
      setNewTag("");
    }
  };

  return (
    <div className="mb-3">
      <label htmlFor={inputId} className="form-label">
        Tags
      </label>
      <div className="input-group mb-2">
        <input
          id={inputId}
          type="text"
          className="form-control"
          placeholder="Add tag..."
          value={newTag}
          onChange={(e) => setNewTag(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addTag();
            }
          }}
        />
        <button
          type="button"
          className="btn btn-outline-secondary"
          onClick={addTag}
        >
          Add
        </button>
      </div>
      <div className="d-flex flex-wrap gap-2">
        {tags.map((tag) => (
          <span key={tag} className="badge bg-secondary">
            {tag}
            <button
              type="button"
              className="btn-close btn-close-white ms-2"
              onClick={() => onChange(tags.filter((item) => item !== tag))}
              aria-label={`Remove tag ${tag}`}
            ></button>
          </span>
        ))}
      </div>
    </div>
  );
};
