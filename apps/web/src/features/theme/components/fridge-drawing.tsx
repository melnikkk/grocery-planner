import './fridge.css';

// The only place with fixed colors: the food and the fridge are a picture. fridge.css has the
// parts that change with the theme.
export const FridgeDrawing = () => (
  <svg viewBox="0 0 124 132" className="fridge" aria-hidden>
    <ellipse cx="80" cy="66" rx="56" ry="64" fill="#FFE08A" className="glow" />
    <path d="M56 116v8M102 116v8" stroke="#56645B" strokeWidth="6" strokeLinecap="round" />
    <rect x="46" y="8" width="68" height="110" rx="11" className="body" />
    <rect x="52" y="14" width="56" height="98" rx="6" className="inside" />
    <circle className="bulb" cx="80" cy="19" r="4" />
    <path d="M52 50h56M52 82h56" stroke="#9DB8A8" strokeWidth="2.5" />
    <rect
      x="58"
      y="28"
      width="12"
      height="21"
      rx="3"
      fill="#FFFFFF"
      stroke="#8FAAA0"
      strokeWidth="1.5"
    />
    <path d="M60 28v-3h8v3" stroke="#3B82A0" strokeWidth="3" fill="none" />
    <circle cx="93" cy="40" r="9" fill="#D9482B" />
    <path d="M89 31l4 2 4-2" stroke="#1E6B43" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    <path d="M57 81l22-13v13z" fill="#F5C15C" />
    <circle cx="72" cy="77" r="2" fill="#C98A1B" />
    <path d="M88 81c-4-9 1-16 6-18 5 2 10 9 6 18z" fill="#7FA83A" />
    <circle cx="94" cy="75" r="3.5" fill="#8A5A2B" />
    <path d="M58 111c0-9 5-15 11-15s11 6 11 15z" fill="#2E8B57" />
    <path d="M85 111l17-15 3 5-14 10z" fill="#E77B2F" />
    <g className="door">
      <rect x="46" y="8" width="68" height="110" rx="11" className="panel" />
      <path d="M104 46v28" stroke="#E1F0E6" strokeWidth="5" strokeLinecap="round" />
      <g className="night">
        <path d="M76 30a12 12 0 1 0 11 17a10 10 0 0 1-11-17z" fill="#FFE9A8" />
        <circle cx="66" cy="74" r="2.5" fill="#FFE9A8" />
        <circle cx="84" cy="84" r="2" fill="#FFE9A8" />
        <circle cx="62" cy="94" r="1.8" fill="#FFE9A8" />
      </g>
    </g>
  </svg>
);
