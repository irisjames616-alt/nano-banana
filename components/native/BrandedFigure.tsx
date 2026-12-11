import { imageDerivatives } from "@/lib/images";

type BrandedFigureProps = { src: string; alt: string; caption?: string };

/** Renders one of the planned page-media slots (lib/image-manifest.json) as a
 * responsive <picture>; falls back to the original when no derivatives exist. */
export function BrandedFigure({ src, alt, caption }: BrandedFigureProps) {
  const derived = imageDerivatives(src);
  return (
    <figure className="nb-media-figure">
      {derived ? (
        <picture>
          {derived.sources.map((s) => (
            <source key={s.type} type={s.type} srcSet={s.srcSet} />
          ))}
          <img
            src={src}
            alt={alt}
            width={derived.width}
            height={derived.height}
            loading="lazy"
            decoding="async"
          />
        </picture>
      ) : (
        <img src={src} alt={alt} loading="lazy" decoding="async" />
      )}
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}
