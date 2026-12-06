// Printable loyalty card (ISO ID-1 / CR80: 85.6 x 54 mm). Drawn as SVG at 10 units per mm so it prints crisp
// at any DPI, and so the same markup works on screen, in the print window and as a PNG.
// The QR holds the card's public URL (a random token, no personal data).
import { useId, useMemo } from 'react';
import QRCode from 'qrcode';
import { useLogoDataUrl } from '../utils/loyaltyCard';

const CARD_W = 856;
const CARD_H = 540;
const FONT = "Inter, 'Helvetica Neue', Helvetica, Arial, sans-serif";
const MONO = "'OCR A Std', 'OCR-A', 'Courier New', Courier, monospace";
const GREEN = '#1E3932';
const GREEN_2 = '#0F5A3C';
const LIME = '#8DC63F';

// QR as one SVG path (crisp edges, no raster). Level H leaves room for the small badge in the middle.
function QrMark({ value, x, y, size, color = GREEN }) {
  const { path, n, badgeOk } = useMemo(() => {
    if (!value) return { path: '', n: 21, badgeOk: false };
    const qr = QRCode.create(value, { errorCorrectionLevel: 'H' });
    const { size: count, data } = qr.modules;
    let d = '';
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) if (data[r * count + c]) d += `M${c} ${r}h1v1h-1z`;
    }
    // From version 7 an alignment pattern sits in the centre: keep it clear so the code always scans
    return { path: d, n: count, badgeOk: qr.version < 7 };
  }, [value]);
  const quiet = 2;
  const badge = n * 0.2;
  const mid = (n + quiet * 2) / 2;
  return (
    <svg x={x} y={y} width={size} height={size} viewBox={`${-quiet} ${-quiet} ${n + quiet * 2} ${n + quiet * 2}`} shapeRendering="crispEdges">
      <rect x={-quiet} y={-quiet} width={n + quiet * 2} height={n + quiet * 2} fill="#fff" />
      <path d={path} fill={color} />
      {badgeOk && <g shapeRendering="geometricPrecision" transform={`translate(${mid - quiet} ${mid - quiet})`}>
        <rect x={-badge / 2 - 0.6} y={-badge / 2 - 0.6} width={badge + 1.2} height={badge + 1.2} rx={1.2} fill="#fff" />
        <circle r={badge / 2} fill={GREEN_2} />
        <path transform={`scale(${badge / 26})`} d="M-7 7 C-7 -3 0 -8 8 -8 C8 1 3 7 -7 7 Z" fill={LIME} />
        <path transform={`scale(${badge / 26})`} d="M-7 7 L4 -4" stroke={GREEN_2} strokeWidth="1.4" fill="none" strokeLinecap="round" />
      </g>}
    </svg>
  );
}

// Fine security-print waves, like the guilloche on bank and gift cards
const guilloche = (count, y0, gap, amp, period, phase) =>
  Array.from({ length: count }, (_, i) => {
    let d = '';
    for (let x = -10; x <= CARD_W + 10; x += 6) {
      const y = y0 + i * gap + amp * Math.sin(x / period + i * phase) + amp * 0.35 * Math.sin(x / (period * 0.37) - i);
      d += `${x === -10 ? 'M' : 'L'}${x} ${y.toFixed(1)}`;
    }
    return d;
  });

// Raised (embossed) lettering: light from the top-left, shadow to the bottom-right
function Embossed({ children, x, y, size, family = FONT, weight = 600, spacing = 2, fill = GREEN, onDark = false, ...rest }) {
  const common = { x, y, fontFamily: family, fontSize: size, fontWeight: weight, letterSpacing: spacing, ...rest };
  return (
    <g>
      <text {...common} dx={1.6} dy={1.8} fill={onDark ? 'rgba(0,0,0,.45)' : 'rgba(30,57,50,.28)'}>{children}</text>
      <text {...common} dx={-1} dy={-1} fill={onDark ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.95)'}>{children}</text>
      <text {...common} fill={fill}>{children}</text>
    </g>
  );
}

const groupNumber = (n) => String(n || '').replace(/\D/g, '').replace(/(.{4})(?=.)/g, '$1 ');
const monthYear = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { month: '2-digit', year: '2-digit' }) : '--/--');

function useIds() {
  const raw = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (k) => `lc${raw}${k}`;
}

/** Front: logo, embossed member number and name, QR. `print` drops screen-only gloss and shadows. */
export function CardFront({ name, cardNumber, memberSince, url, print = false, className, style }) {
  const id = useIds();
  const logo = useLogoDataUrl();
  const waves = useMemo(() => guilloche(16, 120, 13, 22, 70, 0.42), []);
  const display = String(name || 'Customer name').toUpperCase().slice(0, 26);
  return (
    <svg viewBox={`0 0 ${CARD_W} ${CARD_H}`} xmlns="http://www.w3.org/2000/svg" className={className} style={style} role="img" aria-label={`Loyalty card for ${name || 'customer'}`}>
      <defs>
        <clipPath id={id('clip')}><rect width={CARD_W} height={CARD_H} rx="32" /></clipPath>
        <linearGradient id={id('paper')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFDF7" />
          <stop offset=".55" stopColor="#F7F2E6" />
          <stop offset="1" stopColor="#EEE6D3" />
        </linearGradient>
        <linearGradient id={id('band')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={GREEN} />
          <stop offset=".6" stopColor={GREEN_2} />
          <stop offset="1" stopColor="#13704A" />
        </linearGradient>
        <linearGradient id={id('foil')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F6E7B0" />
          <stop offset=".25" stopColor="#D9B45A" />
          <stop offset=".5" stopColor="#FFF3C8" />
          <stop offset=".75" stopColor="#C9A043" />
          <stop offset="1" stopColor="#F2DE9C" />
        </linearGradient>
        <linearGradient id={id('sheen')} x1="0" y1="0" x2="1" y2="1">
          <stop offset=".25" stopColor="#fff" stopOpacity="0" />
          <stop offset=".45" stopColor="#fff" stopOpacity=".38" />
          <stop offset=".6" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={id('glow')} cx=".85" cy=".1" r=".6">
          <stop offset="0" stopColor={LIME} stopOpacity=".22" />
          <stop offset="1" stopColor={LIME} stopOpacity="0" />
        </radialGradient>
        <filter id={id('lift')} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="3" stdDeviation="5" floodColor="#1E3932" floodOpacity=".22" />
        </filter>
      </defs>

      <g clipPath={`url(#${id('clip')})`}>
        <rect width={CARD_W} height={CARD_H} fill={`url(#${id('paper')})`} />
        <rect width={CARD_W} height={CARD_H} fill={`url(#${id('glow')})`} />
        <g fill="none" stroke={GREEN} strokeOpacity=".07" strokeWidth="1.1">
          {waves.map((d, i) => <path key={i} d={d} />)}
        </g>
        {/* big faint swirl watermark */}
        <g opacity=".06" transform="translate(560 300) rotate(-18)">
          <path d="M0 0 C60 -120 220 -120 260 -10 C300 100 160 170 80 110 C20 65 70 -10 130 20" fill="none" stroke={GREEN} strokeWidth="26" strokeLinecap="round" />
        </g>

        {/* bottom wave band with a lime edge */}
        <path d="M0 438 C150 398 300 470 470 436 C620 406 740 400 856 422 L856 540 L0 540 Z" fill={`url(#${id('band')})`} />
        <path d="M0 438 C150 398 300 470 470 436 C620 406 740 400 856 422" fill="none" stroke={LIME} strokeWidth="5" />
        <path d="M0 452 C160 414 300 484 470 450 C620 420 740 416 856 436" fill="none" stroke="#fff" strokeOpacity=".18" strokeWidth="1.5" />

        {/* logo */}
        <image href={logo} x="40" y="34" width="292" height="124" preserveAspectRatio="xMinYMid meet" />

        {/* programme name + gold foil tier seal */}
        <text x="816" y="66" textAnchor="end" fontFamily={FONT} fontSize="23" fontWeight="800" letterSpacing="5" fill={GREEN}>PURE JOY CLUB</text>
        <text x="816" y="94" textAnchor="end" fontFamily={FONT} fontSize="15" fontWeight="600" letterSpacing="4.5" fill="#6B7C74">LOYALTY MEMBER CARD</text>

        {/* QR in a raised white tile */}
        <g filter={print ? undefined : `url(#${id('lift')})`}>
          <rect x="612" y="124" width="208" height="232" rx="18" fill="#fff" stroke={print ? '#E2DCCD' : 'none'} strokeWidth="1.5" />
        </g>
        <QrMark value={url} x={620} y={130} size={192} />
        <text x="716" y="342" textAnchor="middle" fontFamily={FONT} fontSize="13" fontWeight="700" letterSpacing="2.4" fill={GREEN}>SCAN · BILLS · OFFERS</text>

        {/* gold foil chip-style seal */}
        <g transform="translate(70 222)">
          <rect x="-28" y="-28" width="74" height="56" rx="10" fill={`url(#${id('foil')})`} stroke="#B48C32" strokeOpacity=".6" />
          <path d="M-28 -6 H46 M-28 8 H46 M4 -28 V28 M18 -28 V28" stroke="#9A7426" strokeOpacity=".45" strokeWidth="1.4" />
          <circle cx="9" cy="1" r="9" fill="none" stroke="#9A7426" strokeOpacity=".55" strokeWidth="1.4" />
        </g>
        <text x="134" y="214" fontFamily={FONT} fontSize="12" fontWeight="700" letterSpacing="3" fill="#8A7A4E">MEMBER</text>
        <text x="134" y="234" fontFamily={FONT} fontSize="12" fontWeight="700" letterSpacing="3" fill="#8A7A4E">SINCE {monthYear(memberSince)}</text>

        {/* embossed member number + name */}
        <Embossed x={44} y={310} size={40} family={MONO} weight={700} spacing={4}>{groupNumber(cardNumber) || '0000 0000 0000 0000'}</Embossed>
        <text x="46" y="350" fontFamily={FONT} fontSize="11.5" fontWeight="700" letterSpacing="2.5" fill="#7A8A82">CARD HOLDER</text>
        <Embossed x={44} y={392} size={display.length > 20 ? 30 : 36} weight={700} spacing={3}>{display}</Embossed>

        {/* band text */}
        <text x="44" y="510" fontFamily={FONT} fontSize="16" fontWeight="700" letterSpacing="5" fill="#fff">REAL FRUIT · REAL ICE CREAM</text>
        <text x="816" y="510" textAnchor="end" fontFamily={FONT} fontSize="16" fontWeight="600" letterSpacing="1.5" fill={LIME}>ifrutico.com</text>

        {!print && <rect width={CARD_W} height={CARD_H} fill={`url(#${id('sheen')})`} />}
      </g>
      <rect x=".75" y=".75" width={CARD_W - 1.5} height={CARD_H - 1.5} rx="31.5" fill="none" stroke={print ? '#BDB6A6' : 'rgba(0,0,0,.08)'} strokeWidth="1.5" strokeDasharray={print ? '0' : undefined} />
    </svg>
  );
}

/** Back: how to use, signature strip, shop contact. */
export function CardBack({ cardNumber, shop = {}, print = false, className, style }) {
  const id = useIds();
  const logo = useLogoDataUrl();
  const waves = useMemo(() => guilloche(22, 20, 24, 16, 55, 0.3), []);
  const steps = ['Scan the QR on the front with your phone camera', 'See every purchase and download invoice PDFs', 'Check the offers and coupon codes open to you', 'Show this card at billing to use your offers'];
  const contact = [shop.phone && `☎ ${shop.phone}`, 'ifrutico.com'].filter(Boolean).join('   ·   ');
  return (
    <svg viewBox={`0 0 ${CARD_W} ${CARD_H}`} xmlns="http://www.w3.org/2000/svg" className={className} style={style} role="img" aria-label="Loyalty card back">
      <defs>
        <clipPath id={id('clip')}><rect width={CARD_W} height={CARD_H} rx="32" /></clipPath>
        <linearGradient id={id('bg')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#163029" />
          <stop offset=".5" stopColor={GREEN} />
          <stop offset="1" stopColor="#0E4A33" />
        </linearGradient>
        <pattern id={id('hatch')} width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="10" height="10" fill="#FBF8F0" />
          <line x1="0" y1="0" x2="0" y2="10" stroke="#E4DDCB" strokeWidth="4" />
        </pattern>
        <linearGradient id={id('sheen')} x1="0" y1="0" x2="1" y2="1">
          <stop offset=".3" stopColor="#fff" stopOpacity="0" />
          <stop offset=".48" stopColor="#fff" stopOpacity=".1" />
          <stop offset=".62" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${id('clip')})`}>
        <rect width={CARD_W} height={CARD_H} fill={`url(#${id('bg')})`} />
        <g fill="none" stroke="#fff" strokeOpacity=".045" strokeWidth="1.1">
          {waves.map((d, i) => <path key={i} d={d} />)}
        </g>
        {/* lime top rule */}
        <rect y="0" width={CARD_W} height="10" fill={LIME} />

        {/* logo on a cream plate */}
        <rect x="40" y="44" width="236" height="104" rx="16" fill="#FBF8F0" />
        <image href={logo} x="52" y="50" width="212" height="92" preserveAspectRatio="xMidYMid meet" />

        <text x="306" y="78" fontFamily={FONT} fontSize="15" fontWeight="800" letterSpacing="4" fill={LIME}>HOW TO USE YOUR CARD</text>
        {steps.map((s, i) => (
          <g key={s} transform={`translate(306 ${104 + i * 30})`}>
            <circle cx="10" cy="-5" r="10" fill={LIME} />
            <text x="10" y="0" textAnchor="middle" fontFamily={FONT} fontSize="13" fontWeight="800" fill={GREEN}>{i + 1}</text>
            <text x="30" y="0" fontFamily={FONT} fontSize="16.5" fontWeight="500" fill="#E8F1EC">{s}</text>
          </g>
        ))}

        {/* signature strip */}
        <rect x="40" y="250" width="560" height="70" rx="6" fill={`url(#${id('hatch')})`} />
        <text x="52" y="270" fontFamily={FONT} fontSize="11" fontWeight="700" letterSpacing="2.5" fill="#8C8470">AUTHORISED SIGNATURE</text>
        <rect x="612" y="250" width="204" height="70" rx="6" fill="#FBF8F0" />
        <text x="714" y="276" textAnchor="middle" fontFamily={FONT} fontSize="11" fontWeight="700" letterSpacing="2.5" fill="#8C8470">CARD NO.</text>
        <text x="714" y="304" textAnchor="middle" fontFamily={MONO} fontSize="20" fontWeight="700" letterSpacing="1.5" fill={GREEN}>{String(cardNumber || '').slice(-8).replace(/(.{4})/, '$1 ')}</text>

        <text x="40" y="364" fontFamily={FONT} fontSize="13.5" fill="#C9DAD2">
          This card belongs to the named member and is not transferable. If it is lost, ask us to block it —
        </text>
        <text x="40" y="384" fontFamily={FONT} fontSize="13.5" fill="#C9DAD2">
          a new card gets a new QR and the old one stops working. Offers are subject to their own terms.
        </text>

        <line x1="40" y1="418" x2="816" y2="418" stroke="#fff" strokeOpacity=".15" />
        <text x="40" y="456" fontFamily={FONT} fontSize="19" fontWeight="800" letterSpacing="1" fill="#fff">{(shop.name || 'Ifrutico').toUpperCase()}</text>
        <text x="40" y="484" fontFamily={FONT} fontSize="14" fill="#C9DAD2">{String(shop.address || '').slice(0, 90)}</text>
        <text x="40" y="510" fontFamily={FONT} fontSize="14" fontWeight="600" fill={LIME}>{contact}</text>
        <text x="816" y="510" textAnchor="end" fontFamily={FONT} fontSize="12" fontWeight="700" letterSpacing="3" fill="#7FA392">PURE JOY CLUB</text>

        {!print && <rect width={CARD_W} height={CARD_H} fill={`url(#${id('sheen')})`} />}
      </g>
    </svg>
  );
}
