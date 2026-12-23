import { ImagePlus, X } from 'lucide-react';
import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { Track } from '../types/music';
import { CoverArt } from './CoverArt';

interface TrackMetadataModalProps {
  track: Track;
  coverUrl?: string;
  onSave: (
    trackId: string,
    updates: Partial<Pick<Track, 'title' | 'artist' | 'album' | 'year' | 'genre'>>,
    newCoverBlob?: Blob
  ) => void;
  onClose: () => void;
}

export function TrackMetadataModal({
  track,
  coverUrl,
  onSave,
  onClose,
}: TrackMetadataModalProps) {
  const [title, setTitle] = useState(track.title);
  const [artist, setArtist] = useState(track.artist);
  const [album, setAlbum] = useState(track.album);
  const [year, setYear] = useState(track.year ?? '');
  const [genre, setGenre] = useState(track.genre ?? '');
  const [coverBlob, setCoverBlob] = useState<Blob | undefined>(undefined);
  const [previewUrl, setPreviewUrl] = useState<string | undefined>(coverUrl);
  const imgInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl !== coverUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl, coverUrl]);

  const handleCoverPick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    setCoverBlob(file);
    const nextUrl = URL.createObjectURL(file);
    setPreviewUrl(nextUrl);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave(
      track.id,
      {
        title: title.trim(),
        artist: artist.trim() || 'Unknown Artist',
        album: album.trim() || 'Local Library',
        year: year.trim() || undefined,
        genre: genre.trim() || undefined,
      },
      coverBlob
    );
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
        aria-labelledby="edit-track-title"
        className="w-full max-w-lg bg-[#16161a] border border-white/[0.1] rounded-xl shadow-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 id="edit-track-title" className="text-base font-semibold text-[#F2F0EB]">
            Edit track info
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
          <div className="flex items-start gap-4">
            <button
              type="button"
              onClick={() => imgInputRef.current?.click()}
              className="group relative shrink-0 rounded-lg overflow-hidden"
              title="Change cover art"
            >
              <CoverArt
                src={previewUrl}
                alt={title}
                className="w-24 h-24"
                iconClassName="w-8 h-8"
                roundedClassName="rounded-lg"
              />
              <span className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-[#F2F0EB]">
                <ImagePlus className="w-4 h-4" />
                Change
              </span>
            </button>
            <input
              ref={imgInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleCoverPick}
            />

            <div className="flex-1 space-y-3 min-w-0">
              <div>
                <label className="block text-xs text-[#9A9994] mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-[#0D0D0F] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-[#F2F0EB] focus:border-[#E5A93C]/70 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9A9994] mb-1">Artist</label>
                <input
                  type="text"
                  value={artist}
                  onChange={(e) => setArtist(e.target.value)}
                  className="w-full bg-[#0D0D0F] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-[#F2F0EB] focus:border-[#E5A93C]/70 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-1">
              <label className="block text-xs text-[#9A9994] mb-1">Album</label>
              <input
                type="text"
                value={album}
                onChange={(e) => setAlbum(e.target.value)}
                className="w-full bg-[#0D0D0F] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-[#F2F0EB] focus:border-[#E5A93C]/70 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9A9994] mb-1">Genre</label>
              <input
                type="text"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                placeholder="Ambient"
                className="w-full bg-[#0D0D0F] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-[#F2F0EB] placeholder:text-[#5F5E59] focus:border-[#E5A93C]/70 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9A9994] mb-1">Year</label>
              <input
                type="text"
                maxLength={4}
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="2026"
                className="w-full bg-[#0D0D0F] border border-white/[0.1] rounded-lg px-3 py-2 text-sm font-mono tabular-nums text-[#F2F0EB] placeholder:text-[#5F5E59] focus:border-[#E5A93C]/70 focus:outline-none"
              />
            </div>
          </div>

          <p className="text-[11px] text-[#6E6D68] font-mono truncate">
            File: {track.fileName}
          </p>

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
              className="px-4 py-2 text-xs font-semibold text-[#0D0D0F] bg-[#E5A93C] hover:bg-[#F0BA55] rounded-lg transition-colors"
            >
              Save info
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
