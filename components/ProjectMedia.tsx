import React, { useEffect, useRef, useState } from 'react';
import { COVER_IMAGE_META } from '../constants/coverImages';

interface ProjectMediaProps {
  src: string;
  videoUrl?: string;
  posterUrl?: string;
  alt: string;
  className?: string;
  style?: React.CSSProperties;
  loading?: 'lazy' | 'eager';
  eager?: boolean;
  sizes?: string;
  fetchPriority?: 'high' | 'low' | 'auto';
}

const ProjectMedia: React.FC<ProjectMediaProps> = ({
  src,
  videoUrl,
  posterUrl,
  alt,
  className,
  style,
  loading,
  eager = false,
  sizes,
  fetchPriority,
}) => {
  const [videoFailed, setVideoFailed] = useState(false);
  const [hasEntered, setHasEntered] = useState(eager);
  const [isInView, setIsInView] = useState(eager);
  const videoRef = useRef<HTMLVideoElement>(null);
  const loadedUrlRef = useRef<string | null>(eager && videoUrl ? videoUrl : null);

  useEffect(() => {
    setVideoFailed(false);
    setHasEntered(eager);
    setIsInView(eager);
    loadedUrlRef.current = eager && videoUrl ? videoUrl : null;
  }, [videoUrl, eager]);

  useEffect(() => {
    if (!videoUrl || videoFailed || eager) return;
    const el = videoRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting) {
          setHasEntered(true);
          setIsInView(true);
        } else {
          setIsInView(false);
        }
      },
      { rootMargin: '250px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [videoUrl, videoFailed, eager]);

  useEffect(() => {
    if (!videoUrl || videoFailed || eager) return;
    const video = videoRef.current;
    if (!video) return;

    if (hasEntered && isInView) {
      if (loadedUrlRef.current !== videoUrl) {
        loadedUrlRef.current = videoUrl;
        video.load();
      }
      video.play().catch(() => {});
    } else if (loadedUrlRef.current === videoUrl) {
      video.pause();
    }
  }, [videoUrl, videoFailed, eager, hasEntered, isInView]);

  const imgSrc = posterUrl || src;

  if (!imgSrc && !videoUrl) return null;

  if (videoUrl && !videoFailed) {
    const attachSources = eager || hasEntered;
    return (
      <video
        ref={videoRef}
        autoPlay={eager ? true : undefined}
        muted
        loop
        playsInline
        preload={eager ? 'metadata' : 'none'}
        poster={posterUrl}
        className={className}
        style={style}
        aria-label={alt}
        onError={() => setVideoFailed(true)}
      >
        {attachSources &&
          (/\.mp4$/.test(videoUrl) ? (
            <source src={videoUrl} type="video/mp4" />
          ) : (
            <>
              <source src={videoUrl} type="video/webm" />
              <source src={videoUrl.replace(/\.webm$/, '.mp4')} type="video/mp4" />
            </>
          ))}
      </video>
    );
  }

  const coverMeta = COVER_IMAGE_META[imgSrc];
  if (coverMeta) {
    const srcSet = coverMeta.widths
      .map((w) => `/media/covers/${coverMeta.slug}-${w}.webp ${w}w`)
      .join(', ');
    return (
      <picture>
        <source type="image/webp" srcSet={srcSet} sizes={sizes ?? '100vw'} />
        <img
          src={imgSrc}
          alt={alt}
          width={coverMeta.width}
          height={coverMeta.height}
          className={className}
          style={style}
          loading={loading}
          decoding="async"
          fetchPriority={fetchPriority}
        />
      </picture>
    );
  }

  return (
    <img
      src={imgSrc}
      alt={alt}
      className={className}
      style={style}
      loading={loading}
      decoding="async"
      fetchPriority={fetchPriority}
    />
  );
};

export default ProjectMedia;
