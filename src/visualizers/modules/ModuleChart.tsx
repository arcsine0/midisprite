import { useId } from "react";
import type { MidiNote } from "../../core/project/midiProject";
import { SPECTRUM_BANDS } from "../../core/project/audioFeatures";
import { VISUALIZER_ACCENTS } from "../../core/visualPalette";
import { getInstrumentColor, getInstrumentKey, getLaunchpadKey } from "../midi/instrumentColors";
import type { ModuleId } from "./registry";
import midiBounceLogo from "../../../assets/sprites/midi-bounce-logo.png";

type Props = {
  frame: number;
  beatPulse: number;
  beatPosition: number;
  bpm: number;
  id: ModuleId;
  launchpadPads: MidiNote[];
  maxPitch: number;
  minPitch: number;
  notes: MidiNote[];
  recentNotes: MidiNote[];
  sequenceNotes: MidiNote[];
  spectrum: number[];
  spectrumStart: number;
  time: number;
  waveformPoints: string[];
};

type CubePoint = { x: number; y: number; z: number; face: number };

const CUBE_ASCII = ".:-=+*#%@0123456789";
const CUBE_FACE_NORMALS = [
  [0, 0, 1],
  [0, 0, -1],
  [-1, 0, 0],
  [1, 0, 0],
  [0, -1, 0],
  [0, 1, 0],
];
const CUBE_FACE_COLORS = [
  "#7ef9e5",
  "#65e7ff",
  "#c2f56a",
  "#44b9d0",
  "#91d9b4",
  "#a8df67",
];
const RADAR_PULSE_SECONDS = 0.8;
const CUBE_POINTS = (() => {
  const points = new Map<string, CubePoint>();
  const addFacePoint = (x: number, y: number, z: number, face: number) => {
    const key = `${x.toFixed(2)}:${y.toFixed(2)}:${z.toFixed(2)}`;
    if (!points.has(key)) points.set(key, { x, y, z, face });
  };
  for (let row = 0; row <= 6; row++) {
    for (let column = 0; column <= 6; column++) {
      const x = -1 + column / 3;
      const y = -1 + row / 3;
      addFacePoint(x, y, 1, 0);
      addFacePoint(x, y, -1, 1);
      addFacePoint(-1, y, x, 2);
      addFacePoint(1, y, x, 3);
      addFacePoint(x, -1, y, 4);
      addFacePoint(x, 1, y, 5);
    }
  }
  return Array.from(points.values());
})();

export function ModuleChart({
  beatPulse,
  bpm,
  frame,
  id,
  launchpadPads,
  maxPitch,
  minPitch,
  notes,
  recentNotes,
  sequenceNotes,
  spectrum,
  spectrumStart,
  time,
  beatPosition = time * bpm / 60,
  waveformPoints,
}: Props) {
  const logoMaskId = `midi-logo-${useId().replace(/:/g, "")}`;
  const level = (band: number) =>
    Math.max(0, spectrum[spectrumStart + band] ?? 0);

  let chart;
  if (id === "oscillator") {
    chart = (
      <path
        d={`M36 236 L${waveformPoints.join(" L")}`}
        fill="none"
        stroke="#7ef9e5"
        strokeWidth="3"
      />
    );
  } else if (id === "bars") {
    chart = Array.from({ length: SPECTRUM_BANDS }, (_, index) => {
      const value = level(index);
      const height = 16 + value * 220;
      const x = 36 + (index / SPECTRUM_BANDS) * 420;
      return (
        <rect
          key={index}
          fill={VISUALIZER_ACCENTS[index % VISUALIZER_ACCENTS.length]}
          height={height}
          opacity={0.48 + value * 0.52}
          width="8"
          x={x}
          y={354 - height}
        />
      );
    });
  } else if (id === "spectrum") {
    const points = Array.from({ length: SPECTRUM_BANDS * 2 }, (_, index) => {
      const value = level(Math.floor(index / 2));
      const x = 36 + (index / (SPECTRUM_BANDS * 2 - 1)) * 420;
      const y =
        330 -
        value * 200 -
        Math.sin(index * 0.3 + frame / 12) * (2 + value * 12);
      return `${x},${y}`;
    });
    chart = (
      <path
        d={`M${points.join(" L")}`}
        fill="none"
        stroke="#65e7ff"
        strokeWidth="3"
      />
    );
  } else if (id === "beat-pulse") {
    const pulse = beatPulse;
    const rotationY = Math.PI / 4 + time * (Math.PI / 4);
    const rotationX = -Math.PI / 9 + time * (Math.PI / 16);
    const cosineY = Math.cos(rotationY);
    const sineY = Math.sin(rotationY);
    const cosineX = Math.cos(rotationX);
    const sineX = Math.sin(rotationX);
    const asciiCube = CUBE_POINTS.map((point, index) => {
      const x = point.x * cosineY + point.z * sineY;
      const z = -point.x * sineY + point.z * cosineY;
      const y = point.y * cosineX - z * sineX;
      const depth = point.y * sineX + z * cosineX;
      const [normalX, normalY, normalZ] = CUBE_FACE_NORMALS[point.face];
      const rotatedNormalZ =
        normalY * sineX + (-normalX * sineY + normalZ * cosineY) * cosineX;
      const perspective = 1 / (1.9 - depth * 0.42);
      const projectedX = 246 + x * 126 * perspective;
      const projectedY = 236 + y * 126 * perspective;
      const dx = projectedX - 246;
      const dy = projectedY - 236;
      const distance = Math.hypot(dx, dy);
      const push = pulse * 28;
      return {
        depth,
        face: point.face,
        faceDepth: rotatedNormalZ,
        glyph: CUBE_ASCII[(index + Math.floor(time * 3)) % CUBE_ASCII.length],
        x: projectedX + (dx / Math.max(1, distance)) * push,
        y: projectedY + (dy / Math.max(1, distance)) * push,
      };
    }).sort((a, b) => a.depth - b.depth);
    chart = (
      <g transform="translate(264 236) scale(1.5) translate(-246 -236)">
        {asciiCube.map((point, index) => (
          <text
            key={index}
            dominantBaseline="central"
            fill={CUBE_FACE_COLORS[point.face]}
            fillOpacity={0.14 + ((point.faceDepth + 1) / 2) * 0.74}
            fontFamily="monospace"
            fontSize={12 + pulse * 3}
            textAnchor="middle"
            x={point.x}
            y={point.y}
          >
            {point.glyph}
          </text>
        ))}
      </g>
    );
  } else if (id === "launchpad") {
    const activity = new Map<string, number>();
    for (const note of recentNotes) {
      const key = getLaunchpadKey(note);
      const energy =
        note.velocity * Math.max(0, 1 - (time - note.startSeconds) / 1.5);
      activity.set(key, Math.min(1, (activity.get(key) ?? 0) + energy));
    }
    chart = Array.from({ length: 16 }, (_, index) => {
      const pad = launchpadPads[index];
      const x = 63 + (index % 4) * 94;
      const y = 112 + Math.floor(index / 4) * 62;
      if (!pad) {
        return (
          <g key={`empty-${index}`}>
            <rect
              fill="#0a141a"
              height="56"
              rx="3"
              stroke="#263740"
              width="84"
              x={x}
              y={y}
            />
            <text
              fill="#425761"
              fontFamily="MatrixType"
              fontSize="10"
              textAnchor="middle"
              x={x + 42}
              y={y + 35}
            >
              {String(index + 1).padStart(2, "0")}
            </text>
          </g>
        );
      }
      const key = getLaunchpadKey(pad);
      const energy = activity.get(key) ?? 0;
      const color =
        pad.channel === 9
          ? VISUALIZER_ACCENTS[pad.midi % VISUALIZER_ACCENTS.length]
          : getInstrumentColor(pad);
      return (
        <g key={key}>
          <rect
            fill={energy ? color : "#0a141a"}
            fillOpacity={energy ? 0.22 + energy * 0.68 : 1}
            height="56"
            rx="3"
            stroke={energy ? color : "#263740"}
            strokeWidth={energy ? 2 + energy * 2 : 1}
            width="84"
            x={x}
            y={y}
          />
          <circle
            cx={x + 72}
            cy={y + 10}
            fill={energy ? color : "#273740"}
            r="3"
          />
          <text
            fill={energy ? "#e8fffa" : "#6d838b"}
            fontFamily="MatrixType"
            fontSize="10"
            textAnchor="middle"
            x={x + 42}
            y={y + 35}
          >
            {pad.channel === 9 ? pad.noteName : `T${pad.track + 1}`}
          </text>
        </g>
      );
    });
  } else if (id === "singer") {
    const singingNotes = recentNotes.filter(isLeadOrVoice);
    const energy = singingNotes.reduce(
      (loudest, note) =>
        Math.max(
          loudest,
          note.velocity * Math.max(0, 1 - (time - note.startSeconds) / 1.5),
        ),
      0,
    );
    const color = singingNotes.length
      ? getInstrumentColor(singingNotes[singingNotes.length - 1])
      : "#65e7ff";
    const floatY = Math.sin(time * Math.PI * 1.3) * 4;
    const shakeX = Math.sin(time * Math.PI * 20) * energy * 2.5;
    const shakeY = Math.sin(time * Math.PI * 26) * energy * 1.5;
    chart = (
      <g transform={`translate(${shakeX} ${floatY + shakeY}) translate(246 236) scale(1.25) translate(-246 -236)`}>
        <circle
          cx="246"
          cy="218"
          fill="#09161d"
          r="104"
          stroke={color}
          strokeOpacity={0.55 + energy * 0.45}
          strokeWidth="3"
        />
        <path
          d="M190 194 L208 202 M284 202 L302 194"
          stroke={color}
          strokeWidth="5"
        />
        <circle cx="207" cy="218" fill={color} r="6" />
        <circle cx="285" cy="218" fill={color} r="6" />
        <rect fill={color} height="7" rx="3" width="18" x="172" y="240" />
        <rect fill={color} height="7" rx="3" width="18" x="302" y="240" />
        {energy > 0.06 ? (
          <ellipse
            cx="246"
            cy="258"
            fill={color}
            rx={14 + energy * 16}
            ry={7 + energy * 20}
          />
        ) : (
          <path
            d="M220 252 Q246 278 272 252"
            fill="none"
            stroke={color}
            strokeWidth="6"
          />
        )}
      </g>
    );
  } else if (id === "orbit") {
    const pitchSpan = Math.max(1, maxPitch - minPitch);
    const sweepAngle = (time * Math.PI) / 2 - Math.PI / 2;
    const sweepStart = sweepAngle - 0.14;
    const sweepEnd = sweepAngle + 0.14;
    const sweepX = 246 + Math.cos(sweepStart) * 144;
    const sweepY = 236 + Math.sin(sweepStart) * 144;
    const sweepEndX = 246 + Math.cos(sweepEnd) * 144;
    const sweepEndY = 236 + Math.sin(sweepEnd) * 144;
    chart = (
      <>
        {[42, 76, 110, 144].map((radius) => (
          <circle
            key={radius}
            cx="246"
            cy="236"
            fill="none"
            r={radius}
            stroke="#273640"
          />
        ))}
        <path d="M100 236 H392 M246 90 V382" stroke="#273640" />
        <path
          d={`M246 236 L${sweepX} ${sweepY} A144 144 0 0 1 ${sweepEndX} ${sweepEndY} Z`}
          fill="#65e7ff"
          fillOpacity="0.12"
        />
        {notes.map((note, index) => {
          const pitch = (note.midi - minPitch) / pitchSpan;
          const angle = pitch * Math.PI * 2 - Math.PI / 2;
          const pulseAge =
            ((((sweepAngle - angle) % (Math.PI * 2)) + Math.PI * 2) %
              (Math.PI * 2)) /
            (Math.PI / 2);
          if (pulseAge > RADAR_PULSE_SECONDS) return null;
          const radius = 144 - (pulseAge / RADAR_PULSE_SECONDS) * 104;
          const x = 246 + Math.cos(angle) * radius;
          const y = 236 + Math.sin(angle) * radius;
          return (
            <g key={`${note.track}-${note.startSeconds}-${note.midi}-${index}`}>
              <circle
                cx={x}
                cy={y}
                fill={getInstrumentColor(note)}
                opacity={
                  (1 - pulseAge / RADAR_PULSE_SECONDS) *
                  (0.3 + note.velocity * 0.7)
                }
                r={1.5 + note.velocity * 3.5}
              />
            </g>
          );
        })}
        <line
          stroke="#7ef9e5"
          strokeOpacity="0.72"
          strokeWidth="2"
          x1="246"
          x2={246 + Math.cos(sweepAngle) * 144}
          y1="236"
          y2={236 + Math.sin(sweepAngle) * 144}
        />
        <circle cx="246" cy="236" fill="#dffefa" r="4" />
      </>
    );
  } else if (id === "waterfall") {
    chart = Array.from({ length: 32 }, (_, column) => {
      const sampleFrame = Math.max(0, frame - (31 - column) * 2);
      return Array.from({ length: 16 }, (_, row) => {
        const value = Math.max(
          0,
          spectrum[sampleFrame * SPECTRUM_BANDS + row * 2] ?? 0,
        );
        return (
          <rect
            key={`${column}-${row}`}
            fill={VISUALIZER_ACCENTS[(row + column) % VISUALIZER_ACCENTS.length]}
            fillOpacity={0.35 + value * 0.65}
            height="14.75"
            shapeRendering="crispEdges"
          width="12.375"
          x={32 + column * 13.375}
            y={112 + (15 - row) * 15.75}
          />
        );
      });
    });
  } else if (id === "horizon") {
    const rows = Array.from({ length: 10 }, (_, index) => index / 9);
    const pitchSpan = Math.max(1, maxPitch - minPitch);
    chart = (
      <>
        {rows.map((depth) => {
          const y = 112 + depth * depth * 250;
          const halfWidth = depth * 210;
          return (
            <path
              key={depth}
              d={`M${246 - halfWidth} ${y}H${246 + halfWidth}`}
              stroke={depth === 0 ? "#91ad62" : "#263a33"}
              strokeOpacity={0.35 + depth * 0.4}
            />
          );
        })}
        {Array.from({ length: 9 }, (_, index) => (
          <path
            key={index}
            d={`M${246 + (index - 4) * 3} 112L${36 + index * 52.5} 362`}
            stroke="#263a33"
          />
        ))}
        {sequenceNotes.filter((note) => note.startSeconds >= time - 2 && note.startSeconds <= time + 12).slice(-96).map((note, index) => {
          const secondsToHit = note.startSeconds - time;
          const depth = Math.max(0, Math.min(1, secondsToHit / 12));
          const x = 246 + ((note.midi - minPitch) / pitchSpan - 0.5) * 330 * depth;
          const y = 116 + depth * depth * 244;
          const width = Math.max(4, Math.min(56, note.durationSeconds * 54)) * (0.55 + depth * 0.45);
          const opacity = secondsToHit >= 0 ? 0.42 + note.velocity * 0.58 :
            (0.42 + note.velocity * 0.58) * Math.max(0, 1 + secondsToHit / 2);
          return (
            <rect
              key={`${note.track}-${note.startSeconds}-${index}`}
              fill={getInstrumentColor(note)}
              fillOpacity={opacity}
              height={2 + depth * 7}
              width={width}
              x={x - width / 2}
              y={y}
            />
          );
        })}
        <path d="M246 112V366" stroke="#b6f477" strokeOpacity="0.3" />
      </>
    );
  } else if (id === "helix") {
    const railPoints = Array.from({ length: 36 }, (_, index) => {
      const progress = index / 35;
      const y = 92 + progress * 266;
      const radius = 18 + progress * 94;
      const angle = time * 1.35 + index * 0.4;
      return [0, Math.PI].map((offset) => ({
        x: 246 + Math.cos(angle + offset) * radius,
        y,
        z: Math.sin(angle + offset),
      }));
    });
    const railSegments = [0, 1].flatMap((rail) =>
      railPoints.slice(0, -1).map((point, index) => {
        const start = point[rail];
        const end = railPoints[index + 1][rail];
        const depth = (start.z + end.z) / 2;
        return { start, end, depth, rail, index };
      }),
    ).sort((a, b) => a.depth - b.depth);
    chart = (
      <>
        <ellipse cx="246" cy="358" fill="#7ef9e5" fillOpacity="0.04" rx="112" ry="12" stroke="#47614a" strokeOpacity="0.65" />
        <ellipse cx="246" cy="92" fill="none" rx="18" ry="5" stroke="#47614a" strokeOpacity="0.8" />
        {railSegments.map(({ start, end, depth, rail, index }) => (
          <line
            key={`${rail}-${index}`}
            stroke={rail ? "#65e7ff" : "#c2f56a"}
            strokeOpacity={0.18 + ((depth + 1) / 2) * 0.78}
            strokeWidth={1.25 + ((depth + 1) / 2) * 1.4}
            x1={start.x}
            x2={end.x}
            y1={start.y}
            y2={end.y}
          />
        ))}
        {railPoints.filter((_, index) => index % 3 === 0).map((point, index) => {
          const depth = (point[0].z + 1) / 2;
          return (
            <line
              key={index}
              stroke="#b2d87c"
              strokeOpacity={0.2 + depth * 0.55}
              strokeWidth={0.75 + depth}
              x1={point[0].x}
              x2={point[1].x}
              y1={point[0].y}
              y2={point[1].y}
            />
          );
        })}
        {sequenceNotes.filter((note) => time - note.startSeconds >= 0 && time - note.startSeconds <= 14).map((note, index) => {
          const age = time - note.startSeconds;
          const progress = Math.min(1, age / 12);
          const angle = progress * 35 * 0.4 + time * 1.35 + (note.midi % 12) * 0.4;
          const radius = 18 + progress * 94;
          const x = 246 + Math.cos(angle) * radius;
          const y = 358 - progress * 266;
          const opacity = (0.55 + note.velocity * 0.4) * (age <= 12 ? 1 : (14 - age) / 2);
          return (
            <g key={`${note.track}-${note.startSeconds}-${index}`}>
              <circle cx={x} cy={y} fill={getInstrumentColor(note)} opacity={opacity * 0.18} r={5 + note.velocity * 5} />
              <circle cx={x} cy={y} fill={getInstrumentColor(note)} opacity={opacity} r={2 + note.velocity * 2.5} />
            </g>
          );
        })}
      </>
    );
  } else if (id === "stardust") {
    chart = (
      <>
        {[36, 72, 108, 144].map((radius) => (
          <circle key={radius} cx="246" cy="236" fill="none" r={radius} stroke="#22372f" />
        ))}
        {Array.from({ length: 72 }, (_, index) => {
          const energy = level(index % SPECTRUM_BANDS);
          const angle = index * 2.399 + time * (0.08 + energy * 0.4);
          const radius = 18 + (index % 12) * 10 + energy * 34;
          const x = 246 + Math.cos(angle) * radius;
          const y = 236 + Math.sin(angle) * radius * 0.72;
          const size = 1 + energy * 3.5;
          return (
            <rect
              key={index}
              fill={VISUALIZER_ACCENTS[index % VISUALIZER_ACCENTS.length]}
              opacity={0.2 + energy * 0.8}
              shapeRendering="crispEdges"
              height={size}
              width={size}
              x={x}
              y={y}
            />
          );
        })}
        {recentNotes.slice(-30).map((note, index) => {
          const angle = note.midi * 0.42 + time * 0.7;
          const radius = 24 + (note.midi % 24) * 5;
          return (
            <circle
              key={`${note.track}-${note.startSeconds}-${index}`}
              cx={246 + Math.cos(angle) * radius}
              cy={236 + Math.sin(angle) * radius * 0.72}
              fill={getInstrumentColor(note)}
              opacity={0.4 + note.velocity * 0.6}
              r={1.5 + note.velocity * 3}
            />
          );
        })}
      </>
    );
  } else if (id === "chroma-wheel") {
    const pitchEnergy = Array.from({ length: 12 }, () => 0);
    for (const note of notes) {
      const age = Math.max(0, time - note.startSeconds);
      pitchEnergy[note.midi % 12] += note.velocity * Math.max(0, 1 - age / 8);
    }
    const peak = Math.max(0.001, ...pitchEnergy);
    chart = Array.from({ length: 48 }, (_, column) => {
      const chromatic = (column / 48) * 12 + time * 0.65;
      const pitch = Math.floor(chromatic) % 12;
      const strength = pitchEnergy[pitch] / peak;
      const hue = (chromatic * 30) % 360;
      const columnWidth = 428 / 48;
      return (
        <rect
          key={column}
          fill={`hsl(${hue} 92% ${30 + strength * 30}%)`}
          fillOpacity={0.72 + strength * 0.28}
          height="254"
          width={columnWidth}
          x={32 + column * columnWidth}
          y="112"
        />
      );
    });
  } else if (id === "pulse-bloom") {
    const points = Array.from({ length: SPECTRUM_BANDS * 2 }, (_, index) => {
      const band = index % SPECTRUM_BANDS;
      const value = level(band);
      const angle = (index / (SPECTRUM_BANDS * 2)) * Math.PI * 2 - Math.PI / 2;
      const radius = 58 + value * 64 + Math.sin(angle * 6 + time * 2) * (3 + value * 8);
      return `${246 + Math.cos(angle) * radius},${236 + Math.sin(angle) * radius}`;
    });
    chart = (
      <>
        {[40, 70, 100, 130].map((radius) => (
          <circle key={radius} cx="246" cy="236" fill="none" r={radius} stroke="#22372f" />
        ))}
        <path
          d={`M${points.join(" L")} Z`}
          fill="#7ef9e5"
          fillOpacity="0.08"
          stroke="#7ef9e5"
          strokeOpacity="0.78"
          strokeWidth="2"
        />
        <circle cx="246" cy="236" fill="#c8d993" r={3 + beatPulse * 5} />
      </>
    );
  } else if (id === "dvd-bounce") {
    const logoWidth = 184;
    const logoHeight = 90;
    const reflect = (distance: number, limit: number) => {
      const phase = ((distance % (limit * 2)) + limit * 2) % (limit * 2);
      return phase <= limit ? phase : limit * 2 - phase;
    };
    const drumHits = sequenceNotes.filter((note) => note.channel === 9 && note.startSeconds <= time).length;
    const color = drumHits ? VISUALIZER_ACCENTS[(drumHits - 1) % VISUALIZER_ACCENTS.length] : "#c8d993";
    const x = 106 + reflect(time * 116, 280);
    const y = 164 + reflect(time * 74, 150);
    chart = (
      <g transform={`translate(${x} ${y}) scale(${1 + beatPulse * 0.08})`}>
        <defs>
          <mask id={logoMaskId} maskUnits="userSpaceOnUse" x={-logoWidth / 2} y={-logoHeight / 2} width={logoWidth} height={logoHeight}>
            <image href={midiBounceLogo} height={logoHeight} imageRendering="pixelated" preserveAspectRatio="xMidYMid meet" width={logoWidth} x={-logoWidth / 2} y={-logoHeight / 2} />
          </mask>
        </defs>
        <rect fill={color} height={logoHeight} mask={`url(#${logoMaskId})`} style={{ filter: `drop-shadow(0 0 ${2 + beatPulse * 7}px ${color})` }} width={logoWidth} x={-logoWidth / 2} y={-logoHeight / 2} />
      </g>
    );
  } else if (id === "chord-fireworks") {
    const eventsByInstrument = new Map<string, { time: number; notes: MidiNote[] }[]>();
    for (const note of sequenceNotes) {
      const key = getInstrumentKey(note);
      const events = eventsByInstrument.get(key) ?? [];
      const lastEvent = events.at(-1);
      if (lastEvent && note.startSeconds - lastEvent.time <= 0.08) {
        lastEvent.notes.push(note);
      } else {
        events.push({ time: note.startSeconds, notes: [note] });
      }
      eventsByInstrument.set(key, events);
    }
    // shortcut: display eight instrument lanes, add compact lanes when larger ensembles need full coverage.
    const instruments = [...eventsByInstrument.keys()].slice(0, 8);
    const pitchRange = Math.max(1, maxPitch - minPitch);
    const town = [
      "    /\\        /\\         /\\",
      " __/  \\___  _/  \\___  ___/  \\__",
      "/          \\/          \\/       \\",
      "   |[]|      _|____|_    |[]|",
      "___|  |_____| []  |_____|  |___",
      "| []  []  []|    | []    []   |",
      "|___________|____|____________|",
    ];
    chart = (
      <>
        {Array.from({ length: 18 }, (_, index) => (
          <rect key={index} fill="#afc77b" fillOpacity="0.28" height="2" width="2" x={40 + (index * 79) % 410} y={118 + (index * 37) % 86} />
        ))}
        {Array.from({ length: 8 }, (_, lane) => {
          const launchY = 320 - lane * 9;
          const burstY = 196 - lane * 8;
          const key = instruments[lane];
          const events = key ? eventsByInstrument.get(key) ?? [] : [];
          return (
            <g key={key ?? `empty-${lane}`}>
              <line stroke="#273a33" strokeOpacity="0.24" x1="34" x2="458" y1={launchY} y2={launchY} />
              <rect fill={VISUALIZER_ACCENTS[lane % VISUALIZER_ACCENTS.length]} fillOpacity="0.75" height="3" width="12" x="34" y={launchY - 1} />
              {events.filter((event) => event.time <= time && time - event.time < 2.4).map((event) => {
                const age = time - event.time;
                const note = event.notes[0];
                const meanPitch = event.notes.reduce((sum, item) => sum + item.midi, 0) / event.notes.length;
                const originX = 42 + ((meanPitch - minPitch) / pitchRange) * 400;
                const color = getInstrumentColor(note);
                const burstAge = Math.max(0, (age - 0.5) / 1.9);
                const rocketY = launchY - (launchY - burstY) * Math.min(1, age / 0.5);
                return (
                  <g key={`${event.time}-${lane}`}>
                    {age < 0.5 ? (
                      <g>
                        <line stroke={color} strokeOpacity="0.55" strokeWidth="2" x1={originX} x2={originX} y1={launchY} y2={rocketY} />
                        <circle cx={originX} cy={rocketY} fill={color} r="2.5" />
                      </g>
                    ) : (
                      <g>
                        <circle cx={originX} cy={burstY} fill="none" r={3 + burstAge * 19} stroke={color} strokeOpacity={(1 - burstAge) * 0.7} strokeWidth="1.5" />
                        {Array.from({ length: 12 }, (_, spark) => {
                          const angle = (spark / 12) * Math.PI * 2 - Math.PI / 2;
                          const distance = 4 + burstAge * Math.min(26, 18 + event.notes.length * 1.2);
                          const x2 = originX + Math.cos(angle) * distance;
                          const y2 = burstY + Math.sin(angle) * distance;
                          return (
                            <line
                              key={spark}
                              stroke={getInstrumentColor(event.notes[spark % event.notes.length])}
                              strokeOpacity={1 - burstAge}
                              strokeWidth="2"
                              x1={originX + Math.cos(angle) * (distance - 5)}
                              x2={x2}
                              y1={burstY + Math.sin(angle) * (distance - 5)}
                              y2={y2}
                            />
                          );
                        })}
                        <circle cx={originX} cy={burstY} fill={color} fillOpacity={1 - burstAge} r="3" />
                      </g>
                    )}
                  </g>
                );
              })}
            </g>
          );
        })}
        <g fill="#c8d993" fillOpacity="0.88" fontFamily="monospace" fontSize="20" textAnchor="middle">
          {town.map((line, index) => (
            <text key={line} x="246" y={228 + index * 18}>{line}</text>
          ))}
        </g>
      </>
    );
  } else if (id === "space-invaders") {
    const instruments = Array.from(new Map(sequenceNotes.map((note) => [getInstrumentKey(note), note])).values()).filter((note) => !isLeadOrVoice(note)).slice(0, 3);
    const projectileFlight = 0.32;
    const vocalTriggers = sequenceNotes.filter(isLeadOrVoice);
    const triggerEvents = vocalTriggers.length ? vocalTriggers : sequenceNotes;
    const rowOrders = Array.from({ length: 3 }, (_, row) => {
      const columns = Array.from({ length: 8 }, (_, column) => column);
      let seed = (Math.floor((sequenceNotes[row * 8]?.startSeconds ?? row + 1) * 1_000_000) ^ Math.imul(row + 1, 0x9e3779b9)) >>> 0;
      for (let index = columns.length - 1; index > 0; index--) {
        seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0;
        const swapIndex = seed % (index + 1);
        [columns[index], columns[swapIndex]] = [columns[swapIndex], columns[index]];
      }
      return columns;
    });
    const shots = triggerEvents.map((event, index) => {
      const waveIndex = index % 24;
      const row = Math.floor(waveIndex / 8);
      return { event, targetIndex: row * 8 + rowOrders[row][waveIndex % 8], time: event.startSeconds };
    });
    const startedShots = shots.filter((shot) => shot.time <= time);
    const impacts = startedShots.filter((shot) => time - shot.time >= projectileFlight);
    const currentWaveImpacts = impacts.slice(Math.floor(impacts.length / 24) * 24);
    const destroyed = new Set(currentWaveImpacts.map((shot) => shot.targetIndex));
    const waveOffset = Math.sin(time * 2) * 8;
    const alienPosition = (index: number) => {
      const row = Math.floor(index / 8);
      const column = index % 8;
      return { x: 82 + column * 46 + waveOffset, y: 154 + row * 34 };
    };
    const targetXAt = (targetIndex: number, atTime: number) =>
      91 + (targetIndex % 8) * 46 + Math.sin(atTime * 2) * 8;
    const lastShot = startedShots[startedShots.length - 1];
    const nextShot = shots[startedShots.length];
    const firing = lastShot !== undefined && time - lastShot.time < 0.06;
    const parkedX = lastShot ? targetXAt(lastShot.targetIndex, lastShot.time) : 246;
    const moveStart = lastShot ? lastShot.time + 0.06 : 0;
    const moveProgress = nextShot
      ? Math.max(0, Math.min(1, (time - moveStart) / Math.max(0.001, nextShot.time - moveStart)))
      : 0;
    const shipX = firing && lastShot
      ? alienPosition(lastShot.targetIndex).x + 9
      : nextShot
        ? parkedX + (targetXAt(nextShot.targetIndex, nextShot.time) - parkedX) * moveProgress
        : parkedX;
    chart = (
      <>
        {Array.from({ length: 16 }, (_, index) => (
          <rect key={index} fill="#afc77b" fillOpacity={0.2 + ((index + Math.floor(time * 3)) % 3) * 0.1} height="2" width="2" x={48 + (index * 67) % 396} y={124 + (index * 43) % 100} />
        ))}
        {Array.from({ length: 24 }, (_, index) => {
          const row = Math.floor(index / 8);
          const { x, y } = alienPosition(index);
          const color = instruments[row] ? getInstrumentColor(instruments[row]) : VISUALIZER_ACCENTS[row];
          if (destroyed.has(index)) return null;
          return (
            <g key={index} fill={color} fillOpacity="0.9" shapeRendering="crispEdges">
              <rect height="10" width="8" x={x + 5} y={y} />
              <rect height="12" width="20" x={x - 1} y={y + 9} />
              <rect height="5" width="28" x={x - 5} y={y + 20} />
              <rect height="7" width="5" x={x - 5} y={y + 27} />
              <rect height="7" width="5" x={x + 18} y={y + 27} />
              <rect fill="#10170f" height="4" width="4" x={x + 3} y={y + 14} />
              <rect fill="#10170f" height="4" width="4" x={x + 12} y={y + 14} />
            </g>
          );
        })}
        {startedShots.map((shot, index) => {
          const age = time - shot.time;
          if (age < 0 || age >= projectileFlight) return null;
          const target = alienPosition(shot.targetIndex);
          const y = 344 - (age / projectileFlight) * (344 - target.y - 18);
          const x = target.x + 9;
          const color = getInstrumentColor(shot.event);
          return (
            <g key={`${shot.time}-${index}`}>
              <line stroke={color} strokeOpacity="0.5" strokeWidth="2" x1={x} x2={x} y1={y + 12} y2={344} />
              <rect fill={color} height="12" width="5" x={x - 2.5} y={y} />
            </g>
          );
        })}
        {startedShots.map((shot, index) => {
          const age = time - shot.time;
          if (age < projectileFlight || age >= projectileFlight + 0.18) return null;
          const target = alienPosition(shot.targetIndex);
          const hitY = target.y + 15;
          return <path key={`${shot.time}-${index}-hit`} d={`M${target.x + 3} ${hitY}l6 -6m-3 7l6 5m-9 -3l-5 4`} fill="none" stroke="#efffc3" strokeWidth="2" />;
        })}
        <path d={`M${shipX - 28} 356L${shipX - 16} 340H${shipX + 16}L${shipX + 28} 356H${shipX + 12}L${shipX} 348L${shipX - 12} 356Z`} fill="#c8d993" shapeRendering="crispEdges" />
        <rect fill="#efffc3" height="8" width="4" x={shipX - 2} y="330" />
      </>
    );
  } else if (id === "beat-pong") {
    // shortcut: assumes 4/4; read project meter when time-signature metadata is available.
    const beatIndex = Math.floor(beatPosition);
    const progress = beatPosition - beatIndex;
    const beatInMeasure = beatIndex % 4;
    const superBounce = beatInMeasure === 3;
    const fromX = beatIndex % 2 === 0 ? 58 : 434;
    const toX = beatIndex % 2 === 0 ? 434 : 58;
    const ballX = fromX + (toX - fromX) * progress;
    const reflect = (distance: number, limit: number) => {
      const phase = ((distance % (limit * 2)) + limit * 2) % (limit * 2);
      return phase <= limit ? phase : limit * 2 - phase;
    };
    const ballY = 142 + reflect(time * 90 + 97, 194);
    const paddleMinY = 142;
    const paddleRange = 194;
    const advancePaddle = (position: number, direction: number, distance: number) => {
      const phase = direction > 0 ? position - paddleMinY : 2 * paddleRange - (position - paddleMinY);
      const next = ((phase + distance) % (2 * paddleRange) + 2 * paddleRange) % (2 * paddleRange);
      return paddleMinY + (next <= paddleRange ? next : 2 * paddleRange - next);
    };
    const vocals = sequenceNotes.filter((note) => isLeadOrVoice(note) && note.startSeconds <= time);
    let leftPaddleY = paddleMinY + paddleRange / 2;
    let direction = -1;
    let previousTime = 0;
    vocals.forEach((note, index) => {
      const triggerTime = Math.max(previousTime, note.startSeconds);
      leftPaddleY = advancePaddle(leftPaddleY, direction, (triggerTime - previousTime) * 96);
      direction = index % 2 === 0 ? -1 : 1;
      previousTime = triggerTime;
    });
    leftPaddleY = advancePaddle(leftPaddleY, direction, Math.max(0, time - previousTime) * 96);
    const rightPaddleY = paddleMinY + paddleRange - leftPaddleY;
    const ballColor = superBounce ? "#ffad45" : "#c8d993";
    chart = (
      <>
        <path d="M246 112V366" stroke="#34442f" strokeDasharray="5 8" />
        <rect fill="#c8d993" height="60" rx="2" width="14" x="48" y={leftPaddleY - 30} />
        <rect fill="#65e7ff" height="60" rx="2" width="14" x="430" y={rightPaddleY - 30} />
        <path d={`M${fromX} 236L${ballX} ${ballY}`} stroke={ballColor} strokeOpacity="0.5" strokeWidth="3" />
        {superBounce && <path d={`M${ballX - 7} ${ballY + 12}l-5 10 8 -3 -2 11 11 -15 -8 2 3 -8Z`} fill="#f06432" shapeRendering="crispEdges" />}
        <circle cx={ballX} cy={ballY} fill={ballColor} fillOpacity="0.22" r={12 + beatPulse * 5} />
        <rect fill={ballColor} height={14 + beatPulse * 4} width={14 + beatPulse * 4} x={ballX - 7 - beatPulse * 2} y={ballY - 7 - beatPulse * 2} />
      </>
    );
  } else if (id === "snare-flight") {
    const snares = sequenceNotes.filter((note) => note.channel === 9 && (note.midi === 38 || note.midi === 40) && note.startSeconds <= time);
    const lastSnare = snares[snares.length - 1];
    const snareAge = lastSnare ? time - lastSnare.startSeconds : 2;
    const birdY = lastSnare
      ? Math.max(128, Math.min(342, 160 + 220 * snareAge * snareAge - 200 * snareAge))
      : 224 + Math.sin(time * 2) * 20;
    const beatDuration = 60 / Math.max(1, bpm);
    const pipeX = 460 - ((time * (bpm / 60) * 110) % 520);
    const gapCenter = 228 + Math.sin(Math.floor(time / beatDuration) * 0.55) * 36;
    const pipeColor = "#91ad62";
    chart = (
      <>
        {[pipeX, pipeX + 280].map((x, index) => (
          <g key={index} fill="#18231a" stroke={pipeColor} strokeWidth="3">
            <rect height={Math.max(0, gapCenter - 42 - 112)} width="34" x={x} y="112" />
            <rect height="12" width="40" x={x - 3} y={gapCenter - 42 - 12} />
            <rect height={Math.max(0, 366 - gapCenter - 42)} width="34" x={x} y={gapCenter + 42} />
            <rect height="12" width="40" x={x - 3} y={gapCenter + 42} />
          </g>
        ))}
        <path d="M32 354H460" stroke="#a68c54" strokeWidth="3" />
        <g transform={`translate(150 ${birdY})`} shapeRendering="crispEdges">
          <rect fill="#c8d993" height="16" width="25" x="-12" y="-8" />
          <rect fill="#e9a84f" height="6" width="12" x="8" y="-2" />
          <rect fill="#d7e8a3" height="8" width="10" x="-16" y={snareAge < 0.15 ? -15 : 2} />
          <rect fill="#10170f" height="4" width="4" x="3" y="-5" />
          <rect fill="#8e5834" height="4" width="10" x="-5" y="8" />
        </g>
        <text fill="#73865b" fontFamily="monospace" fontSize="10" textAnchor="end" x="448" y="130">SNARE {snares.length.toString().padStart(2, "0")}</text>
      </>
    );
  } else if (id === "beat-breaker") {
    const kicks = sequenceNotes.filter((note) => note.channel === 9 && (note.midi === 35 || note.midi === 36) && note.startSeconds <= time);
    const destroyed = kicks.length % 25;
    const reflect = (distance: number, limit: number) => {
      const phase = ((distance % (limit * 2)) + limit * 2) % (limit * 2);
      return phase <= limit ? phase : limit * 2 - phase;
    };
    const ballX = 48 + reflect(time * 132 + kicks.length * 18, 396);
    const ballY = 226 + Math.sin(time * 3 + kicks.length * 0.35) * 82;
    const paddleX = 196 + Math.sin(time * bpm / 60 * 0.7) * 70;
    const brickColors = ["#91ad62", "#65e7ff", "#c89852", "#a8df67"];
    chart = (
      <>
        {Array.from({ length: 24 }, (_, index) => {
          const row = Math.floor(index / 8);
          const column = index % 8;
          const alive = index >= destroyed;
          const color = brickColors[row % brickColors.length];
          return (
            <g key={index} fill={color} fillOpacity={alive ? 0.65 + beatPulse * 0.25 : 0.08} shapeRendering="crispEdges">
              <rect height="15" stroke={color} strokeWidth="1" width="44" x={42 + column * 51} y={128 + row * 23} />
              {alive && <rect height="2" width="36" x={46 + column * 51} y={131 + row * 23} />}
            </g>
          );
        })}
        <path d={`M${ballX - 22} ${ballY - 6}L${ballX - 7} ${ballY - 2}`} stroke="#dcecae" strokeOpacity="0.4" strokeWidth="3" />
        <circle cx={ballX} cy={ballY} fill="#efffc3" r={4 + beatPulse * 2} />
        <rect fill="#c8d993" height="9" width="96" x={paddleX} y="350" />
        <text fill="#758858" fontFamily="monospace" fontSize="10" x="38" y="352">KICKS {kicks.length.toString().padStart(2, "0")}</text>
      </>
    );
  } else {
    const pitchClasses = [
      "C",
      "C#",
      "D",
      "D#",
      "E",
      "F",
      "F#",
      "G",
      "G#",
      "A",
      "A#",
      "B",
    ];
    const binCount = maxPitch - minPitch + 1;
    const density = Array.from({ length: binCount }, () => 0);
    for (const note of notes) {
      const age = time - note.startSeconds;
      const bin = note.midi - minPitch;
      if (bin >= 0 && bin < binCount) {
        const attack = Math.max(0, Math.min(1, age / 0.12));
        const tween = attack * attack * (3 - 2 * attack);
        density[bin] += note.velocity * tween * Math.max(0, 1 - age / 8);
      }
    }
    const peak = Math.max(0.001, ...density);
    const plot = { x: 32, y: 112, width: 428, height: 254 };
    const binWidth = plot.width / binCount;
    chart = (
      <>
        {[0.25, 0.5, 0.75, 1].map((level) => (
          <g key={level}>
            <line
              stroke="#273640"
              x1={plot.x}
              x2={plot.x + plot.width}
              y1={plot.y + plot.height * (1 - level)}
              y2={plot.y + plot.height * (1 - level)}
            />
            <text
              fill="#78909b"
              fontFamily="MatrixType"
              fontSize="10"
              textAnchor="end"
              x={plot.x - 6}
              y={plot.y + plot.height * (1 - level) - 3}
            >
              {level.toFixed(2)}
            </text>
          </g>
        ))}
        {density.map((value, index) => {
          const pitch = minPitch + index;
          const intensity = value / peak;
          const height = intensity * plot.height;
          const x = plot.x + index * binWidth;
          return (
            <rect
              key={pitch}
              fill={VISUALIZER_ACCENTS[pitch % VISUALIZER_ACCENTS.length]}
              fillOpacity={0.36 + intensity * 0.64}
              height={height}
              width={Math.max(0.75, binWidth - 1)}
              x={x + 0.5}
              y={plot.y + plot.height - height}
            />
          );
        })}
        {density.map((_, index) => {
          const pitch = minPitch + index;
          if (pitch % 12 !== 0) return null;
          return (
            <text
              key={`octave-${pitch}`}
              fill="#9aabb0"
              fontFamily="MatrixType"
              fontSize="10"
              textAnchor="middle"
              x={plot.x + index * binWidth}
              y={plot.y + plot.height + 18}
            >
              {`${pitchClasses[0]}${Math.floor(pitch / 12) - 1}`}
            </text>
          );
        })}
      </>
    );
  }

  return (
    <svg
      aria-hidden="true"
      className="block h-full w-full"
      viewBox="0 0 492 474"
    >
      <rect fill="#050705" height="474" width="492" />
      <g>
        {chart}
        <path
          d={Array.from(
            { length: 108 },
            (_, index) => `M48 ${62 + index * 3}H444`,
          ).join(" ")}
          fill="none"
          stroke="#c8d993"
          strokeOpacity="0.07"
          strokeWidth="1"
        />
      </g>
    </svg>
  );
}

function isLeadOrVoice(note: MidiNote) {
  // GM programs 52–54 are voice patches; 80–87 are lead synths.
  return (
    note.channel !== 9 &&
    ((note.program >= 80 && note.program <= 87) ||
      (note.program >= 52 && note.program <= 54))
  );
}
