import {
  ArrowDown,
  ArrowUp,
  Heart,
  ListPlus,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  Trash2,
  Volume2,
} from 'lucide-react';
import { DragEvent, useEffect, useState } from 'react';
import { formatDuration } from '../lib/lrc';
import { Playlist, Track } from '../types/music';
import { CoverArt } from './CoverArt';

interface TrackListProps {
  tracks: Track[];
  coverUrls: Record<string, string>;
  currentTrackId: string | null;
  isPlaying: boolean;
  playlists: Playlist[];
  activePlaylistId?: string | null;
  allowReorder?: boolean;
  onPlayTrack: (trackId: string) => void;
  onTogglePlay: () => void;
  onToggleFavorite: (trackId: string) => void;
  onAddToPlaylist: (playlistId: string, trackId: string) => void;
  onAddToQueue: (trackId: string) => void;
  onRemoveFromPlaylist?: (playlistId: string, trackId: string) => void;
  onDeleteTrack: (trackId: string) => void;
  onEditTrack: (track: Track) => void;
  onReorder?: (fromIndex: number, toIndex: number) => void;
}

export function TrackList({
  tracks,
  coverUrls,
  currentTrackId,
  isPlaying,
  playlists,
  activePlaylistId = null,
  allowReorder = false,
  onPlayTrack,
  onTogglePlay,
  onToggleFavorite,
  onAddToPlaylist,
  onAddToQueue,
  onRemoveFromPlaylist,
  onDeleteTrack,
  onEditTrack,
  onReorder,
}: TrackListProps) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!openMenuId) return;
    const handleOutside = () => setOpenMenuId(null);
    window.addEventListener('click', handleOutside);
    return () => window.removeEventListener('click', handleOutside);
  }, [openMenuId]);

  const handleDragStart = (e: DragEvent<HTMLDivElement>, idx: number, trackId: string) => {
    setDragIndex(idx);
    e.dataTransfer.setData('application/x-liner-track-id', trackId);
    e.dataTransfer.setData('text/plain', trackId);
    e.dataTransfer.effectAllowed = 'copyMove';
  };

  const handleDropRow = (e: DragEvent<HTMLDivElement>, targetIdx: number) => {
    e.preventDefault();
    if (allowReorder && onReorder && dragIndex !== null && dragIndex !== targetIdx) {
      onReorder(dragIndex, targetIdx);
    }
    setDragIndex(null);
    setDropIndex(null);
  };

  return (
    <div className="w-full">
      {/* Column Headers */}
      <div className="grid grid-cols-[40px_1fr_auto] md:grid-cols-[40px_minmax(220px,1.5fr)_minmax(140px,1fr)_84px_100px] items-center gap-3 px-3 sm:px-4 pb-2.5 border-b border-white/[0.08] text-xs font-medium text-[#7A7974]">
        <span className="text-center">#</span>
        <span>Title</span>
        <span className="hidden md:block">Album</span>
        <span className="hidden md:block text-right">Duration</span>
        <span className="text-right pr-1">Actions</span>
      </div>

      {/* Rows */}
      <div className="divide-y divide-white/[0.04]">
        {tracks.map((track, index) => {
          const isCurrent = track.id === currentTrackId;
          const hasLyrics = Boolean(track.lyrics && track.lyrics.trim().length > 0);
          const isMenuOpen = openMenuId === track.id;

          return (
            <div
              key={`${track.id}-${index}`}
              draggable
              onDragStart={(e) => handleDragStart(e, index, track.id)}
              onDragOver={(e) => {
                if (allowReorder) {
                  e.preventDefault();
                  setDropIndex(index);
                }
              }}
              onDragLeave={() => {
                if (dropIndex === index) setDropIndex(null);
              }}
              onDrop={(e) => handleDropRow(e, index)}
              onDragEnd={() => {
                setDragIndex(null);
                setDropIndex(null);
              }}
              className={`group relative grid grid-cols-[40px_1fr_auto] md:grid-cols-[40px_minmax(220px,1.5fr)_minmax(140px,1fr)_84px_100px] items-center gap-3 px-3 sm:px-4 py-2.5 rounded-md transition-colors ${
                isCurrent ? 'bg-[#E5A93C]/[0.08]' : 'hover:bg-white/[0.04]'
              } ${dropIndex === index && dragIndex !== index ? 'border-t-2 border-t-[#E5A93C]' : ''}`}
            >
              {/* Index / Play toggle */}
              <div className="flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => (isCurrent ? onTogglePlay() : onPlayTrack(track.id))}
                  className="w-7 h-7 flex items-center justify-center rounded text-xs font-mono tabular-nums"
                  aria-label={
                    isCurrent && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`
                  }
                >
                  {isCurrent && isPlaying ? (
                    <>
                      <Volume2 className="w-4 h-4 text-[#E5A93C] group-hover:hidden" />
                      <Pause
                        className="w-4 h-4 text-[#E5A93C] hidden group-hover:block"
                        fill="currentColor"
                      />
                    </>
                  ) : isCurrent ? (
                    <>
                      <span className="text-[#E5A93C] group-hover:hidden">
                        {index + 1}
                      </span>
                      <Play
                        className="w-4 h-4 text-[#E5A93C] hidden group-hover:block ml-0.5"
                        fill="currentColor"
                      />
                    </>
                  ) : (
                    <>
                      <span className="text-[#7A7974] group-hover:hidden">
                        {index + 1}
                      </span>
                      <Play
                        className="w-4 h-4 text-[#F2F0EB] hidden group-hover:block ml-0.5"
                        fill="currentColor"
                      />
                    </>
                  )}
                </button>
              </div>

              {/* Cover + Title + Artist */}
              <button
                type="button"
                onClick={() => (isCurrent ? onTogglePlay() : onPlayTrack(track.id))}
                className="flex items-center gap-3 min-w-0 text-left"
              >
                <CoverArt
                  src={coverUrls[track.id] || track.coverSrc}
                  alt={track.title}
                  className="w-10 h-10"
                  iconClassName="w-4 h-4"
                  roundedClassName="rounded"
                />
                <div className="min-w-0">
                  <p
                    className={`text-sm font-medium truncate ${
                      isCurrent ? 'text-[#E5A93C]' : 'text-[#F2F0EB]'
                    }`}
                  >
                    {track.title}
                  </p>
                  <p className="text-xs text-[#8E8D88] truncate">
                    {track.artist}
                    {hasLyrics ? ' · Lyrics' : ''}
                  </p>
                </div>
              </button>

              {/* Album */}
              <span className="hidden md:block text-sm text-[#8E8D88] truncate">
                {track.album}
              </span>

              {/* Duration */}
              <span className="hidden md:block text-right text-xs font-mono tabular-nums text-[#8E8D88]">
                {formatDuration(track.duration)}
              </span>

              {/* Actions */}
              <div className="flex items-center justify-end gap-0.5">
                <button
                  type="button"
                  onClick={() => onToggleFavorite(track.id)}
                  className={`p-1.5 rounded-md transition-colors ${
                    track.favorite
                      ? 'text-[#E5A93C]'
                      : 'text-[#6E6D68] opacity-60 group-hover:opacity-100 hover:text-[#F2F0EB]'
                  }`}
                  aria-label={
                    track.favorite ? 'Remove from favorites' : 'Add to favorites'
                  }
                >
                  <Heart
                    className="w-4 h-4"
                    fill={track.favorite ? 'currentColor' : 'none'}
                  />
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenMenuId(isMenuOpen ? null : track.id);
                    }}
                    className="p-1.5 rounded-md text-[#8E8D88] hover:text-[#F2F0EB] hover:bg-white/[0.08] transition-colors"
                    aria-label={`More options for ${track.title}`}
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>

                  {isMenuOpen && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute right-0 top-9 z-40 w-52 bg-[#1A1A20] border border-white/[0.12] rounded-lg shadow-2xl shadow-black/70 py-1.5 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onAddToQueue(track.id);
                          setOpenMenuId(null);
                        }}
                        className="w-full px-3 py-2 text-left text-[#E2E0DA] hover:bg-white/[0.08] flex items-center gap-2.5"
                      >
                        <ListPlus className="w-3.5 h-3.5 text-[#9A9994]" />
                        Add to queue
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onEditTrack(track);
                          setOpenMenuId(null);
                        }}
                        className="w-full px-3 py-2 text-left text-[#E2E0DA] hover:bg-white/[0.08] flex items-center gap-2.5"
                      >
                        <Pencil className="w-3.5 h-3.5 text-[#9A9994]" />
                        Edit track info
                      </button>

                      {allowReorder && onReorder && (
                        <div className="border-t border-white/[0.08] my-1 pt-1">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => {
                              onReorder(index, index - 1);
                              setOpenMenuId(null);
                            }}
                            className="w-full px-3 py-1.5 text-left text-[#E2E0DA] hover:bg-white/[0.08] disabled:opacity-35 flex items-center gap-2.5"
                          >
                            <ArrowUp className="w-3.5 h-3.5 text-[#9A9994]" />
                            Move up
                          </button>
                          <button
                            type="button"
                            disabled={index === tracks.length - 1}
                            onClick={() => {
                              onReorder(index, index + 1);
                              setOpenMenuId(null);
                            }}
                            className="w-full px-3 py-1.5 text-left text-[#E2E0DA] hover:bg-white/[0.08] disabled:opacity-35 flex items-center gap-2.5"
                          >
                            <ArrowDown className="w-3.5 h-3.5 text-[#9A9994]" />
                            Move down
                          </button>
                        </div>
                      )}

                      {playlists.length > 0 && (
                        <div className="border-t border-white/[0.08] my-1 pt-1">
                          <div className="px-3 py-1 text-[11px] text-[#7A7974]">
                            Add to playlist
                          </div>
                          {playlists.map((pl) => {
                            const alreadyIn = pl.trackIds.includes(track.id);
                            return (
                              <button
                                key={pl.id}
                                type="button"
                                onClick={() => {
                                  onAddToPlaylist(pl.id, track.id);
                                  setOpenMenuId(null);
                                }}
                                className="w-full px-3 py-1.5 text-left text-[#E2E0DA] hover:bg-white/[0.08] flex items-center justify-between gap-2"
                              >
                                <span className="truncate">{pl.name}</span>
                                {alreadyIn && (
                                  <span className="text-[10px] text-[#E5A93C] shrink-0">
                                    Added
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div className="border-t border-white/[0.08] mt-1 pt-1">
                        {activePlaylistId && onRemoveFromPlaylist && (
                          <button
                            type="button"
                            onClick={() => {
                              onRemoveFromPlaylist(activePlaylistId, track.id);
                              setOpenMenuId(null);
                            }}
                            className="w-full px-3 py-2 text-left text-[#E2E0DA] hover:bg-white/[0.08] flex items-center gap-2.5"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-[#9A9994]" />
                            Remove from playlist
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteTrack(track.id);
                            setOpenMenuId(null);
                          }}
                          className="w-full px-3 py-2 text-left text-[#E06C65] hover:bg-[#E06C65]/10 flex items-center gap-2.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete from library
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
