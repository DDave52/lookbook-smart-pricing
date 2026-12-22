import { useId, useLayoutEffect, useRef, useState } from "react";

// Solo i browser Chromium applicano un filtro SVG allo sfondo: lì il bordo piega davvero quello che c'è sotto.
// Altrove (Safari, Firefox) resta il vetro sfocato di base.css.
const PIEGA = !!navigator.userAgentData?.brands?.some((b) => b.brand === "Chromium");

// Mappa: rosso = spostamento orizzontale, blu = verticale, grigio = fermo. Al centro il vetro è piatto, ai bordi curva.
function mappa(l, a, raggio) {
  const bordo = Math.min(l, a) * 0.16;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${l}" height="${a}"><defs><linearGradient id="x"><stop stop-color="#f00"/><stop offset="1" stop-color="#000"/></linearGradient><linearGradient id="y" x2="0" y2="1"><stop stop-color="#00f"/><stop offset="1" stop-color="#000"/></linearGradient></defs><rect width="100%" height="100%"/><rect width="100%" height="100%" fill="url(#x)"/><rect width="100%" height="100%" fill="url(#y)" style="mix-blend-mode:screen"/><rect x="${bordo}" y="${bordo}" width="${l - 2 * bordo}" height="${a - 2 * bordo}" rx="${Math.max(0, raggio - bordo)}" fill="rgb(128,0,128)" style="filter:blur(${bordo * 0.55}px)"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export default function Vetro({ come: Tag = "div", forza = 70, sfoca = 2, className = "", children, ...altro }) {
  const ref = useRef(null);
  const id = `vetro-${useId().replace(/[^a-z0-9]/gi, "")}`;
  const [misura, setMisura] = useState(null);

  useLayoutEffect(() => {
    if (!PIEGA) return;
    const el = ref.current;
    const misuraOra = () => {
      const l = Math.round(el.offsetWidth), a = Math.round(el.offsetHeight);
      const raggio = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, l / 2, a / 2);
      setMisura((m) => (m?.l === l && m?.a === a ? m : { l, a, raggio }));
    };
    misuraOra();
    const o = new ResizeObserver(misuraOra);
    o.observe(el);
    return () => o.disconnect();
  }, []);

  return (
    <Tag ref={ref} className={`vetro ${className}`} style={misura?.l ? { "--piega": `url(#${id})` } : undefined} data-piega={misura?.l ? "" : undefined} {...altro}>
      {misura?.l > 0 && (
        <svg className="filtro" width="0" height="0" aria-hidden="true">
          <filter id={id} x="0" y="0" width={misura.l} height={misura.a} filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feImage href={mappa(misura.l, misura.a, misura.raggio)} x="0" y="0" width={misura.l} height={misura.a} preserveAspectRatio="none" result="mappa" />
            <feDisplacementMap in="SourceGraphic" in2="mappa" scale={forza} xChannelSelector="R" yChannelSelector="B" result="piegato" />
            <feGaussianBlur in="piegato" stdDeviation={sfoca} />
          </filter>
        </svg>
      )}
      {children}
    </Tag>
  );
}
