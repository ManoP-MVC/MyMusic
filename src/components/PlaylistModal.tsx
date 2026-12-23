import { X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';

interface PlaylistModalProps {
  mode: 'create' | 'edit';
  initialName?: string;
  initialDescription?: string;
  onSubmit: (name: string, description: string) => void;
  onClose: () => void;
}

export function PlaylistModal({
  mode,
  initialName = '',
  initialDescription = '',
  onSubmit,
  onClose,
}: PlaylistModalProps) {
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onSubmit(trimmed, description.trim());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="playlist-modal-title"
        className="w-full max-w-md bg-[#16161a] border border-white/[0.1] rounded-xl shadow-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 id="playlist-modal-title" className="text-base font-semibold text-[#F2F0EB]">
            {mode === 'create' ? 'New playlist' : 'Edit playlist'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#9A9994] hover:text-[#F2F0EB] hover:bg-white/[0.06] transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="playlist-name"
              className="block text-xs font-medium text-[#B8B6B0] mb-1.5"
            >
              Playlist name
            </label>
            <input
              id="playlist-name"
              type="text"
              autoFocus
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Sunday Morning Vinyl"
              className="w-full bg-[#0D0D0F] border border-white/[0.1] rounded-lg px-3.5 py-2.5 text-sm text-[#F2F0EB] placeholder:text-[#5F5E59] focus:border-[#E5A93C]/70 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="playlist-desc"
              className="block text-xs font-medium text-[#B8B6B0] mb-1.5"
            >
              Description (optional)
            </label>
            <textarea
              id="playlist-desc"
              rows={3}
              maxLength={240}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Notes on mood, era, or listening order..."
              className="w-full resize-none bg-[#0D0D0F] border border-white/[0.1] rounded-lg px-3.5 py-2.5 text-sm text-[#F2F0EB] placeholder:text-[#5F5E59] focus:border-[#E5A93C]/70 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#B8B6B0] hover:text-[#F2F0EB] rounded-lg hover:bg-white/[0.06] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="px-4 py-2 text-xs font-semibold text-[#0D0D0F] bg-[#E5A93C] hover:bg-[#F0BA55] disabled:opacity-40 rounded-lg transition-colors"
            >
              {mode === 'create' ? 'Create playlist' : 'Save changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
