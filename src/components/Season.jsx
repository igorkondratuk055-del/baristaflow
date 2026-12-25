import { memo } from 'react';

// Сталі псевдовипадкові значення, щоб частинки не стрибали між рендерами.
const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

const PIECES = {
  winter: { count: 34, size: [3, 8], time: [11, 24], color: 'light-dark(#8fb3cf, #ffffff)', shape: '50%' },
  spring: { count: 16, size: [8, 14], time: [15, 28], color: 'light-dark(#e58fb0, #f0a9c4)', shape: '90% 10% 90% 10%' },
  autumn: { count: 15, size: [10, 18], time: [13, 25], color: null, shape: '85% 5% 85% 5%' },
  summer: { count: 14, size: [4, 9], time: [14, 26], color: 'light-dark(#e39a1c, #ffd36b)', shape: '50%' },
};
const LEAVES = ['light-dark(#c9652a, #d9763a)', 'light-dark(#c9921f, #dba63d)', 'light-dark(#a8452a, #b9512f)'];

export const SeasonBackdrop = memo(function SeasonBackdrop({ season }) {
  const p = PIECES[season];
  if (!p) return null;
  return (
    <div aria-hidden="true" className="no-print pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {Array.from({ length: p.count }, (_, i) => {
        const size = p.size[0] + rnd(i, 1) * (p.size[1] - p.size[0]);
        const time = p.time[0] + rnd(i, 2) * (p.time[1] - p.time[0]);
        const place = { left: `${rnd(i, 3) * 100}%`, animationDuration: `${time}s`, animationDelay: `${-rnd(i, 4) * time}s` };
        const look = { width: size, height: size, background: p.color || LEAVES[i % 3], borderRadius: p.shape };
        if (season === 'summer') return <span key={i} className="rise" style={{ ...place, ...look, opacity: 0 }} />;
        return <span key={i} className="fall" style={{ ...place, opacity: 0.35 + rnd(i, 5) * 0.45 }}><i style={{ ...look, animationDuration: `${3 + rnd(i, 6) * 4}s` }} /></span>;
      })}
    </div>
  );
});

const SCENES = {
  winter: { sky: 'light-dark(#cfe3f2, #1d3a57)', far: 'light-dark(#b2cfe4, #3d6283)', near: 'light-dark(#ffffff, #dcebf7)', disc: 'light-dark(#ffffff, #f3f7ff)', trees: ['#2f6257', '#3b7567'], trunk: '#5b4030' },
  spring: { sky: 'light-dark(#dcefe6, #24423a)', far: 'light-dark(#b9d8a6, #3f6b4c)', near: 'light-dark(#8fbf78, #5a8c58)', disc: 'light-dark(#fff3c4, #f5e6b0)', trees: ['#e79ab7', '#f3bccf'], trunk: '#7a5642' },
  summer: { sky: 'light-dark(#ffe3a3, #5b4320)', far: 'light-dark(#e6c25a, #8a7230)', near: 'light-dark(#9db84f, #71873a)', disc: 'light-dark(#f59a23, #ffc34d)', trees: ['#5f8f3e', '#78a84c'], trunk: '#7a5230' },
  autumn: { sky: 'light-dark(#f6d9bd, #54301f)', far: 'light-dark(#d89a5c, #84492a)', near: 'light-dark(#b9682f, #a35a2b)', disc: 'light-dark(#fff0d2, #ffd9a0)', trees: ['#d9682b', '#e0a030'], trunk: '#5a3822' },
};
const TREES = [[34, 62, 1, 0], [62, 68, 0.75, 1], [246, 60, 0.85, 1], [330, 58, 1.1, 0], [362, 64, 0.8, 1]];

// Краєвид угорі картки «Сьогодні».
export function SeasonScene({ season }) {
  if (!SCENES[season]) return null;
  // На широкому екрані поруч стоїть дзеркальна половина, тож пагорби зливаються без шва.
  return <div aria-hidden="true" className="flex overflow-hidden"><Scene season={season} /><Scene season={season} mirror /></div>;
}

function Scene({ season, mirror }) {
  const s = SCENES[season];
  return (
    <svg viewBox="0 0 400 84" preserveAspectRatio="none" className={`h-20 min-w-0 flex-1 sm:h-24 ${mirror ? 'hidden -scale-x-100 sm:block' : 'block'}`}>
      <rect width="400" height="84" style={{ fill: s.sky }} />
      {!mirror && <circle cx="292" cy="26" r="13" style={{ fill: s.disc }} />}
      <path d="M0 58Q60 30 130 50T270 44T400 52V84H0Z" style={{ fill: s.far }} />
      {season === 'winter' && Array.from({ length: 22 }, (_, i) => <circle key={i} cx={rnd(i, 7) * 400} cy={rnd(i, 8) * 56} r={0.8 + rnd(i, 9) * 1.2} fill="#fff" opacity="0.8" />)}
      {TREES.map(([x, y, k, tone]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${k})`}>
          <rect x="-1.5" y="-2" width="3" height="16" fill={s.trunk} />
          {season === 'winter' ? (
            <><path d="M0-32 9-16H-9ZM0-22 12-4H-12Z" fill={s.trees[tone]} /><path d="M0-32 4-25Q0-22-4-25Z" fill="#fff" /></>
          ) : (
            <><circle cy="-14" r="13" fill={s.trees[tone]} /><circle cx="-7" cy="-8" r="8" fill={s.trees[tone]} /><circle cx="8" cy="-7" r="7" fill={s.trees[tone]} /></>
          )}
        </g>
      ))}
      <path d="M0 74Q80 54 180 70T400 64V84H0Z" style={{ fill: s.near }} />
    </svg>
  );
}
