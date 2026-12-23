import { Disc3 } from 'lucide-react';
import { useState } from 'react';

interface CoverArtProps {
  src?: string;
  alt: string;
  className?: string;
  iconClassName?: string;
  roundedClassName?: string;
}

export function CoverArt({
  src,
  alt,
  className = 'w-12 h-12',
  iconClassName = 'w-5 h-5',
  roundedClassName = 'rounded-md',
}: CoverArtProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(src) && failedSrc !== src;

  return (
    <div
      className={`relative shrink-0 overflow-hidden bg-gradient-to-br from-[#232329] via-[#18181c] to-[#111114] border border-white/[0.08] flex items-center justify-center ${roundedClassName} ${className}`}
    >
      {showImage ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src ?? null)}
          className="w-full h-full object-cover"
          draggable={false}
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-[radial-gradient(circle_at_30%_25%,rgba(229,169,60,0.14),transparent_65%)]">
          <Disc3 className={`${iconClassName} text-[#8E8D88]`} strokeWidth={1.5} />
        </div>
      )}
    </div>
  );
}
