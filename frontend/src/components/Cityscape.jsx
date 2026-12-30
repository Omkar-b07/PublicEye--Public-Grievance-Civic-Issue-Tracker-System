// Static, scalable artwork for the public entrance. All points are decorative.
function Tower({ x, y, w, color, windows = 'windows' }) {
  return <g transform={`translate(${x} ${y})`}>
    <path fill={color} d={`M0 0h${w}v240H0z`} />
    <path fill="white" opacity=".24" d={`M0 0h${w * 0.32}v240H0z`} />
    <rect x="4" y="6" width={w - 8} height="220" fill={`url(#${windows})`} />
  </g>;
}

function Pin({ x, y, color, children }) {
  return <g transform={`translate(${x} ${y})`}>
    <path d="M0 18v44" stroke={color} strokeDasharray="4 5" strokeWidth="2" />
    <circle cy="62" r="4" fill={color} />
    <path d="M0 23Q-24 0-24-12a24 24 0 0 1 48 0Q24 0 0 23Z" fill={color} stroke="white" strokeWidth="3" />
    <g transform="translate(-12 -24)" stroke="white" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2">{children}</g>
  </g>;
}

export default function Cityscape() {
  return <svg className="city" viewBox="0 0 720 440" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs>
      <pattern id="windows" width="10" height="14" patternUnits="userSpaceOnUse"><path fill="#E2F3FF" opacity=".75" d="M2 2h5v8H2z" /></pattern>
      <pattern id="lines" width="16" height="11" patternUnits="userSpaceOnUse"><path stroke="#E4F4FF" strokeWidth="3" d="M0 2h16" /></pattern>
      <g id="tree">
        <path d="M-4-80C-23-72-32-18-2-18 29-18 16-80-4-80" fill="currentColor" />
        <path d="M0 0l-3-61m2 30-10-13m9 4 8-13" stroke="#1A5060" strokeWidth="2" fill="none" />
      </g>
      <path id="cloud" fill="white" d="M0 0q3-11 23-10 12-32 43-16 17-7 26 13 26-2 30 13Z" />
      <path id="bird" d="M0 0q7-1 12 6 2-10 13-12" stroke="#35658B" strokeWidth="2.3" strokeLinecap="round" fill="none" />
      <g id="lamp" fill="none" stroke="#154467" strokeWidth="3">
        <path d="M0 0v-79q0-11 12-11h10" />
        <path strokeWidth="6" strokeLinecap="round" d="M14-90h15" />
      </g>
    </defs>
    <circle cx="412" cy="171" r="94" fill="#FFF1CE" />
    <use href="#cloud" x="52" y="116" /><use href="#cloud" x="453" y="96" />
    <use href="#cloud" transform="translate(309 140) scale(.74)" />
    <use href="#bird" x="264" y="56" /><use href="#bird" x="222" y="82" /><use href="#bird" x="284" y="89" />
    <path d="M0 180Q80 126 234 209T480 187Q677 85 720 139V287H0" fill="#C8E1F6" />
    {[[-9, 124, 53], [52, 161, 47], [97, 100, 38], [144, 151, 65], [213, 177, 46], [280, 198, 75], [447, 192, 53], [490, 137, 60], [566, 181, 36], [632, 122, 45], [693, 96, 39]].map(([x, y, w]) =>
      <Tower key={x} x={x} y={y} w={w} color="#ACCEE9" />)}
    <Tower x={4} y={160} w={70} color="#669ECC" windows="lines" />
    <Tower x={68} y={188} w={52} color="#3979AD" />
    <Tower x={234} y={136} w={46} color="#619BC9" />
    <Tower x={258} y={180} w={56} color="#4685BC" windows="lines" />
    <Tower x={539} y={87} w={55} color="#508FBE" windows="lines" />
    <Tower x={582} y={153} w={62} color="#7FB3D8" />
    <Tower x={653} y={128} w={77} color="#296B9E" windows="lines" />
    <path fill="#4689B4" d="M547 87V75h37v12m-21-12V43h3v32" />
    <path fill="#80B7D9" d="M0 261H720V440H0z" />
    <path fill="#B7E1EC" d="M0 285H720V440H0z" />
    <path fill="#AAD6E6" d="M40 290h250l-44 60H65m417-60h226v66H521" />
    <g stroke="white" strokeWidth="2.5" strokeLinecap="round" opacity=".85">
      <path d="M58 315h117m40 9h42m-53 10h23m79 6h44m-13-33h90m-62 15h48m8 20h92m60-19h69m-42 9h82" />
    </g>
    <g transform="translate(175 260)">
      <path d="M-32-75v-12a32 32 0 0 1 64 0v12M-6-118v-12H6v12" fill="#1A5688" />
      <path d="M-29-94Q-19-120 1-119-17-106-14-85H-32" fill="#448AC0" />
      <path d="M0-129v-18" stroke="#164E7B" strokeWidth="3" />
      <path fill="#FFAC50" d="M0-147h23l-6 5 6 5H0" />
      <path fill="#F7FAF8" d="M-74 0v-60h42v-21h64v21h42V0Z" />
      <path stroke="#477FAF" strokeWidth="6" d="M-78-60H78M-36-81h72" />
      {[-63,-48,-32,-16,0,16,32,48,63].map(x => <path key={x} d={`M${x} -44v38`} stroke="#74ABCC" strokeWidth="8" />)}
      <path d="M-50-48L0-76l50 28Z" fill="#F7FAF8" stroke="#285F91" strokeWidth="5" />
      <circle cy="-58" r="5" fill="#25557A" />
    </g>
    <g fill="#367E87">{Array.from({length: 27}, (_, i) => <circle key={i} cx={i * 28} cy="264" r={13 + (i * 9 % 15)} />)}</g>
    <path d="M0 272H720" stroke="#346C90" strokeWidth="10" />
    <g fill="none" stroke="#2F6891">
      {[372, 507].map(x => <g key={x}>
        {[-87, -66, -45, -23, 23, 45, 66, 87].map(d => <path key={d} d={`M${x} 172l${d} 112`} strokeWidth="1.6" />)}
        <path d={`M${x} 154v151`} strokeWidth="8" />
        <path d={`M${x-11} 305h22`} strokeWidth="7" />
      </g>)}
      <path d="M0 284H720" strokeWidth="9" />
    </g>
    <Pin x={76} y={64} color="#0F766E"><path d="M9 17c0-4-4-5-4-9a7 7 0 1 1 14 0c0 4-4 5-4 9ZM10 21h4" /></Pin>
    <Pin x={368} y={51} color="#1659B7"><path d="m4 20 4-16m12 16L16 4M12 6v3m0 6v4" /></Pin>
    <Pin x={628} y={49} color="#0F766E"><path d="M12 22v-7M7 18a5 5 0 0 1-2-9 7 7 0 0 1 14 0 5 5 0 0 1-2 9Z" /></Pin>
    <path fill="#5DAE99" d="M0 322q122-22 258 28H0M720 304q-105-4-219 46h219" />
    <path fill="#F4EAD2" d="M0 346h720v94H0z" />
    <path stroke="#3B6A81" strokeWidth="3" d="M0 333h720M0 340h720" />
    {Array.from({length: 25}, (_, i) => <path key={i} stroke="#3B6A81" strokeWidth="3" d={`M${30*i} 330v23`} />)}
    <use href="#lamp" x="191" y="356" /><use href="#lamp" x="530" y="356" />
    <use href="#tree" transform="translate(104 362) scale(1.5 1.7)" color="#1F9584" />
    <use href="#tree" transform="translate(47 360) scale(2.1 2.4)" color="#136F70" />
    <use href="#tree" transform="translate(678 359) scale(2.3 2.6)" color="#197E78" />
    <use href="#tree" transform="translate(618 354) scale(1.25 1.5)" color="#53AC88" />
    <path fill="#36678A" d="M0 370h720v70H0z" />
    <path stroke="#E1EEF7" strokeWidth="4" strokeDasharray="45 32" d="M0 407h720" />
    <g transform="translate(210 332)">
      <path fill="#E58F37" d="M0 48V8Q0 0 10 0h127q9 0 11 10l5 25v13Z" />
      <path d="M0 36h153" stroke="#FFE8B5" strokeWidth="5" />
      {[6, 30, 54, 78, 102].map(x => <rect key={x} x={x} y="5" width="20" height="21" rx="2" fill="#1C4661" />)}
      <path fill="#1C4661" d="M127 5h12q4 0 5 6l3 15h-20" />
      {[26,126].map(x => <g key={x}><circle cx={x} cy="47" r="11" fill="#12304A" /><circle cx={x} cy="47" r="5" fill="#CBE1E7" /></g>)}
    </g>
    <path fill="#134B5B" d="M0 440V333q45-27 58 26 50-33 73 22 59-22 84 24 57-13 110 35m395 0V318q-48-12-66 50-45-29-85 26-38-12-81 46" />
    <path fill="#0F766E" d="M0 440v-45q42-44 85 12 53-21 107 33m528 0v-61q-49-9-68 28-47-7-73 33" />
  </svg>;
}
