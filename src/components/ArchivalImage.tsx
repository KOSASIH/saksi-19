import { useState } from 'react';
import { BookOpen } from 'lucide-react';

interface ArchivalImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  dataSaver: boolean;
  caption?: string;
  fallbackLabel?: string;
}

export function ArchivalImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  dataSaver,
  caption,
  fallbackLabel,
}: ArchivalImageProps) {
  const [failed, setFailed] = useState(false);

  if (dataSaver || !src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-[var(--bg-surface)] text-[var(--ink-muted)] border border-[var(--border-hairline)] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <BookOpen className="w-5 h-5 opacity-70" aria-hidden="true" />
        <span className="text-xs leading-snug max-w-[180px]">
          {dataSaver
            ? 'Image hidden in Data Saver Mode'
            : fallbackLabel ?? alt}
        </span>
      </div>
    );
  }

  return (
    <figure className="w-full h-full">
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailed(true)}
        className={className}
      />
      {caption && (
        <figcaption className="mt-2 font-display italic text-xs text-[var(--ink-muted)]">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
