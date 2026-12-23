// Draws the last year of GitHub activity as lanterns on a lake, in assets/graph-*.svg.
// The "Update commit graph" workflow runs this daily. It needs the GitHub CLI, signed in.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const file = path => new URL(path, import.meta.url);
const themes = {
  dusk: { water: ['#3f5f86', '#345279', '#2a456f', '#243c64', '#1e3259'], quiet: '#4a6890' },
  night: { water: ['#1c3352', '#192e4c', '#162946', '#13223b', '#0f1b30'], quiet: '#2a4364' },
};
const levels = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];
const paper = ['', '#c9804a', '#eba355', '#ffc873', '#fff0b8'];

const query = `query ($login: String!) { user(login: $login) { contributionsCollection { contributionCalendar {
  weeks { contributionDays { date weekday contributionLevel } } } } } }`;
const login = process.env.GITHUB_REPOSITORY_OWNER ?? 'adi199';
const reply = JSON.parse(execFileSync('gh', ['api', 'graphql', '-f', `query=${query}`, '-f', `login=${login}`]));
const { weeks } = reply.data.user.contributionsCollection.contributionCalendar;

const days = weeks.flatMap((week, column) =>
  week.contributionDays.map(day => ({
    x: 9 + column * 5,
    y: 12 + day.weekday * 5,
    level: levels.indexOf(day.contributionLevel),
    month: new Date(day.date).toLocaleString('en', { month: 'short', timeZone: 'UTC' }),
  })),
);
const lit = days.filter(day => day.level);
const months = days
  .filter((day, i) => day.month !== days[i - 1]?.month)
  // skip a name that would touch the next one or run off the edge
  .filter((day, i, all) => day.x < 264 && !(all[i + 1]?.x - day.x < 15));

// an image can't load a web font, so the few letters needed travel inside it
const font = readFileSync(file('months.ttf'), 'base64');

const draw = ({ water, quiet }) => `<svg xmlns="http://www.w3.org/2000/svg" width="846" height="183" viewBox="0 0 282 61" shape-rendering="crispEdges">
<style>
@font-face { font-family: Pixelify; src: url(data:font/ttf;base64,${font}) }
text { font: 6px Pixelify, monospace; fill: #dfe6f2 }
.glow { animation: flicker 3.7s steps(4) infinite alternate }
.glow:nth-child(odd) { animation-delay: -2s }
.boat { transform: translateX(100px); animation: row 64s steps(320) -26s infinite }
@keyframes flicker { to { opacity: .6 } }
@keyframes row { from { transform: translateX(-30px) } to { transform: translateX(290px) } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important } }
</style>
<radialGradient id="glow"><stop stop-color="#ffb85c" stop-opacity=".5"/><stop offset="1" stop-color="#ffb85c" stop-opacity="0"/></radialGradient>
${water.map((color, i) => `<path fill="${color}" d="M0 ${i * 12}h282v13H0z"/>`).join('\n')}
<path fill="${quiet}" d="${days.filter(day => !day.level).map(({ x, y }) => `M${x} ${y}h4v4h-4z`).join('')}"/>
<g>${lit.map(({ x, y, level }) => `<circle class="glow" cx="${x + 2}" cy="${y + 2}" r="${4 + level}" fill="url(#glow)"/>`).join('')}</g>
${lit.map(({ x, y, level }) => `<path fill="${paper[level]}" d="M${x} ${y}h4v4h-4z"/><path fill="#a85f3c" d="M${x} ${y + 3}h4v1h-4z"/>`).join('')}
<g class="boat"><path fill="#a88070" d="M0 52h24v1H0z"/><path fill="#6d4746" d="M1 53h22v2H1z"/><path fill="#432b36" d="M3 55h18v1H3z"/></g>
${months.map(({ x, month }) => `<text x="${x}" y="9">${month}</text>`).join('')}
</svg>
`;

for (const [name, theme] of Object.entries(themes)) writeFileSync(file(`../assets/graph-${name}.svg`), draw(theme));
