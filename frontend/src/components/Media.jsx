import React, { useEffect, useState } from 'react';
import mediaWidths from '../lib/media-widths.json';

export function useMedia(query, initial = false) {
  const [matches, setMatches] = useState(() => (typeof window !== 'undefined' ? window.matchMedia(query).matches : initial));
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

/**
 * WebP copies of the photos in public/media, at the widths in lib/media-widths.json. `npm run images`
 * makes them from the original JPEGs.
 * A photo listed here is served as a srcset so phones download the small one; anything else is
 * used as given.
 */
const WEBP_WIDTHS = mediaWidths.photos;

export function responsive(src) {
  const name = src?.match(/^\/media\/([a-z-]+)\.jpg$/)?.[1];
  const widths = name && WEBP_WIDTHS[name];
  if (!widths) return { src };
  return {
    src: `/media/${name}-${widths[Math.min(1, widths.length - 1)]}.webp`,
    srcSet: widths.map((w) => `/media/${name}-${w}.webp ${w}w`).join(', '),
  };
}

export const levelArtSrc = (level) => `/media/levels/level-${level}.webp`;

/**
 * Full-bleed photo and/or looping video behind a section, with a colour scrim for legible text.
 * The photo doubles as the poster and as the mobile / reduced-motion version.
 * Anything missing simply isn't drawn, so the section falls back to its own background colour.
 */
export function Backdrop({ image, videos = [], scrim = 'bg-canopy/75', position = 'center', eager = false }) {
  const reduceMotion = useMedia('(prefers-reduced-motion: reduce)');
  const wide = useMedia('(min-width: 768px)');
  const saveData = typeof navigator !== 'undefined' && navigator.connection?.saveData;
  const [imageFailed, setImageFailed] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const playVideo = videos.length > 0 && wide && !reduceMotion && !saveData && !videoFailed;

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {image && !imageFailed && (
        <img
          {...responsive(image)}
          sizes="100vw"
          alt=""
          loading={eager ? 'eager' : 'lazy'}
          fetchpriority={eager ? 'high' : 'auto'}
          decoding="async"
          onError={() => setImageFailed(true)}
          className="absolute inset-0 h-full w-full object-cover"
          style={{ objectPosition: position }}
        />
      )}
      {playVideo && (
        <video autoPlay muted loop playsInline preload="auto" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: position }}>
          {videos.map((src, i) => (
            <source key={src} src={src} type="video/mp4" onError={i === videos.length - 1 ? () => setVideoFailed(true) : undefined} />
          ))}
        </video>
      )}
      <div className={`absolute inset-0 ${scrim}`} />
    </div>
  );
}

/** An inline photo that removes itself (and its frame) if the file isn't there yet. */
export function Photo({ src, alt, className = '', ratio = '4 / 3', caption, sizes = '(min-width: 1024px) 45vw, 100vw' }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return null;
  return (
    <figure className={className}>
      <div className="overflow-hidden rounded-panel bg-canopy-50" style={{ aspectRatio: ratio }}>
        <img {...responsive(src)} sizes={sizes} alt={alt} loading="lazy" decoding="async" onError={() => setFailed(true)} className="h-full w-full object-cover" />
      </div>
      {caption && <figcaption className="mt-2 text-sm text-muted">{caption}</figcaption>}
    </figure>
  );
}

/** Small square illustration (e.g. the level artwork); renders nothing if missing. */
export function Art({ src, alt = '', size = 72, className = '' }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return null;
  return <img src={src} alt={alt} width={size} height={size} loading="lazy" decoding="async" onError={() => setFailed(true)} className={`shrink-0 object-contain ${className}`} style={{ width: size, height: size }} />;
}

/**
 * Level illustration cropped to its drawing. The artwork sits inside a 512px canvas with a lot of
 * empty space; every level fits within x 58–454 and y 120–326, so one zoom works for all seven.
 */
export function LevelArt({ level, size = 64, className = '', dim = false, alt = '' }) {
  const [failed, setFailed] = useState(false);
  if (!level || failed) return null;
  const inner = size * 1.29;
  return (
    <span
      className={`relative inline-block shrink-0 overflow-hidden ${dim ? 'opacity-35 grayscale' : ''} ${className}`}
      style={{ width: size, height: size }}
    >
      <img
        src={levelArtSrc(level)}
        alt={alt}
        decoding="async"
        onError={() => setFailed(true)}
        className="absolute max-w-none"
        style={{ width: inner, height: inner, left: (size - inner) / 2, top: size / 2 - 0.4355 * inner }}
      />
    </span>
  );
}
