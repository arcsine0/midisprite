import { useMemo } from "react";
import type { MidiNote, MidiTempo } from "../../core/project/midiProject";
import {
  SPECTRUM_BANDS,
  WAVEFORM_SAMPLES_PER_FRAME,
} from "../../core/project/audioFeatures";
import {
  getInstrumentColor,
  getInstrumentKey,
  getLaunchpadKey,
} from "../midi/instrumentColors";
import { getRecentNoteEvents } from "../midi/recentNoteEvents";
import { ModuleChart } from "./ModuleChart";
import { MonitorScreenLayer } from "./MonitorScreenLayer";
import type { ModuleIds } from "./registry";
import pixelMonitorSprite from "../../../assets/sprites/module-monitor-pixel.png";
import pianoRollSprite from "../../../assets/sprites/piano-roll-monitor-pixel.png";
import knobSprite from "../../../assets/sprites/monitor-knob-pixel.png";
import headerMonitorSprite from "../../../assets/sprites/header-monitor-pixel.png";
import machineBackplate from "../../../assets/sprites/main-machine-backplate.png";

type Props = {
  frame: number;
  fps: number;
  durationInFrames: number;
  filename: string;
  modules: ModuleIds;
  moduleEffects: { opacity: number; offset: number }[];
  notes: MidiNote[];
  htmlInCanvasSupported: boolean;
  tempos: MidiTempo[];
  waveform: number[];
  spectrum: number[];
};

const MUTED = "#78909b";
const MODULE_POSITIONS = [
  [48, 132],
  [540, 132],
  [48, 1304],
  [540, 1304],
] as const;
const PANEL_WIDTH = 492;
const PANEL_HEIGHT = 474;
const ROLL = { x: 48, y: 614, width: 984, height: 682 };
const TITLE_GLITCH_CHARACTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*+?";

function getTitleText(
  filename: string,
  frame: number,
  durationInFrames: number,
  fps: number,
) {
  if (!filename) return "NO MIDI FILE";

  const characters = Array.from(filename);
  const transitionFrames = Math.min(
    Math.ceil(fps * 0.8),
    Math.max(1, Math.floor(durationInFrames / 3)),
  );
  if (frame < transitionFrames) {
    const settled = Math.floor((frame / transitionFrames) * characters.length);
    return characters
      .map((character, index) =>
        index < settled
          ? character
          : getGlitchCharacter(frame, index, character),
      )
      .join("");
  }

  const outroStart = durationInFrames - transitionFrames;
  if (frame >= outroStart) {
    if (frame >= durationInFrames - 1) return "";
    const removed = Math.floor(
      ((frame - outroStart) / transitionFrames) * characters.length,
    );
    const flickerIndex = characters.length - removed - 1;
    return flickerIndex < 0
      ? ""
      : `${characters.slice(0, flickerIndex).join("")}${getGlitchCharacter(frame, flickerIndex, characters[flickerIndex])}`;
  }

  return filename;
}

function getGlitchCharacter(frame: number, index: number, character: string) {
  if (character === " ") return character;
  const hash =
    ((frame + 1) * 31 + (index + 1) * 17 + character.codePointAt(0)!) >>> 0;
  const glitchIndex = hash % TITLE_GLITCH_CHARACTERS.length;
  const glitchCharacter = TITLE_GLITCH_CHARACTERS[glitchIndex];
  return glitchCharacter === character.toUpperCase()
    ? TITLE_GLITCH_CHARACTERS[
        (glitchIndex + 1) % TITLE_GLITCH_CHARACTERS.length
      ]
    : glitchCharacter;
}

function getNotesInRange(
  notes: MidiNote[],
  startTime: number,
  endTime: number,
) {
  let start = 0;
  let end = notes.length;
  while (start < end) {
    const middle = (start + end) >>> 1;
    if (notes[middle].startSeconds < startTime) start = middle + 1;
    else end = middle;
  }
  const first = start;
  end = notes.length;
  while (start < end) {
    const middle = (start + end) >>> 1;
    if (notes[middle].startSeconds <= endTime) start = middle + 1;
    else end = middle;
  }
  return notes.slice(Math.max(first, start - 1000), start);
}

export function DashboardScene({
  durationInFrames,
  filename,
  frame,
  fps,
  modules,
  moduleEffects,
  notes,
  htmlInCanvasSupported,
  tempos,
  waveform,
  spectrum,
}: Props) {
  const time = frame / fps;
  const titleText = getTitleText(filename, frame, durationInFrames, fps);
  const sampleStart = frame * WAVEFORM_SAMPLES_PER_FRAME;
  let waveformLevel = 0;
  const waveformPoints = Array.from(
    { length: WAVEFORM_SAMPLES_PER_FRAME },
    (_, index) => {
      const sample = waveform[sampleStart + index] ?? 0;
      waveformLevel = Math.max(waveformLevel, Math.abs(sample));
      const x = 36 + (index / (WAVEFORM_SAMPLES_PER_FRAME - 1)) * 420;
      const y = 236 - sample * 120;
      return `${x},${y}`;
    },
  );
  const waveformPeak = (offset: number) => {
    let peak = 0;
    for (
      let index = offset;
      index < offset + WAVEFORM_SAMPLES_PER_FRAME;
      index++
    ) {
      peak = Math.max(peak, Math.abs(waveform[index] ?? 0));
    }
    return peak;
  };
  let beatPulse = 0;
  for (let age = 0; age < 4; age++) {
    const currentFrame = frame - age;
    if (currentFrame <= 0) continue;
    const start = currentFrame * WAVEFORM_SAMPLES_PER_FRAME;
    const attack = Math.max(
      0,
      waveformPeak(start) -
        waveformPeak(start - WAVEFORM_SAMPLES_PER_FRAME) -
        0.025,
    );
    beatPulse = Math.max(
      beatPulse,
      Math.min(1, attack * 16) * Math.exp(-age / 2),
    );
  }
  const spectrumStart = frame * SPECTRUM_BANDS;
  const recentNotes = getRecentNoteEvents(notes, time, 1.5);
  const instrumentCount = useMemo(
    () => new Set(notes.map(getInstrumentKey)).size,
    [notes],
  );
  const launchpadPads = useMemo(() => {
    const pads = new Map<string, MidiNote>();
    for (const note of notes) {
      pads.set(getLaunchpadKey(note), note);
      if (pads.size === 16) break;
    }
    return Array.from(pads.values());
  }, [notes]);
  const maxNoteDuration = useMemo(
    () =>
      notes.reduce(
        (longest, note) => Math.max(longest, note.durationSeconds),
        0,
      ),
    [notes],
  );
  const { minPitch, maxPitch } = useMemo(() => {
    if (notes.length === 0) return { minPitch: 60, maxPitch: 72 };
    const lowest = notes.reduce(
      (pitch, note) => Math.min(pitch, note.midi),
      127,
    );
    const highest = notes.reduce(
      (pitch, note) => Math.max(pitch, note.midi),
      0,
    );
    let minPitch = Math.max(0, lowest - 1);
    let maxPitch = Math.min(127, highest + 1);
    if (maxPitch - minPitch < 12) {
      const center = (lowest + highest) / 2;
      minPitch = Math.max(0, Math.floor(center - 6));
      maxPitch = Math.min(127, minPitch + 12);
      minPitch = Math.max(0, maxPitch - 12);
    }
    return { minPitch, maxPitch };
  }, [notes]);
  const rollStart = Math.max(0, time - 2);
  const rollEnd = rollStart + 8;
  const rollNotes = getNotesInRange(
    notes,
    Math.max(0, rollStart - maxNoteDuration),
    rollEnd,
  ).filter(
    (note) =>
      note.startSeconds + note.durationSeconds > rollStart &&
      note.midi >= minPitch &&
      note.midi <= maxPitch,
  );
  const pitchNotes = getNotesInRange(notes, Math.max(0, time - 8), time);
  const plotX = 72;
  const plotWidth = ROLL.width - plotX * 2;
  const plotY = 126;
  const pitchHeight = 390;
  const pitchCount = maxPitch - minPitch + 1;
  const noteHeight = pitchHeight / pitchCount;
  const playheadX = ((time - rollStart) / 8) * plotWidth;
  const tempo = tempos.reduce(
    (current, item) => (item.time <= time ? item.bpm : current),
    120,
  );
  const tempoMap = tempos.length ? tempos : [{ time: 0, bpm: 120 }];
  const beatPosition = tempoMap.reduce((beats, item, index) => {
    const start = Math.max(0, item.time);
    const end = Math.min(time, tempoMap[index + 1]?.time ?? time);
    return beats + Math.max(0, end - start) * item.bpm / 60;
  }, Math.max(0, Math.min(time, tempoMap[0].time)) * 2);
  const beatMarks = tempoMap.flatMap((item, index) => {
    const start = Math.max(rollStart, item.time);
    const nextTempoTime = tempoMap[index + 1]?.time ?? rollEnd;
    const end = Math.min(rollEnd, nextTempoTime);
    const beatSeconds = 60 / item.bpm;
    const firstBeat = Math.ceil((start - item.time) / beatSeconds);
    const count = Math.max(0, Math.ceil((end - start) / beatSeconds) + 1);
    return Array.from({ length: count }, (_, beat) => {
      const beatNumber = firstBeat + beat;
      return {
        time: item.time + beatNumber * beatSeconds,
        strong: beatNumber % 4 === 0,
      };
    }).filter((mark) => mark.time >= start && mark.time < end);
  });
  const activity = Math.min(
    1,
    Math.max(
      beatPulse,
      ...spectrum.slice(spectrumStart, spectrumStart + SPECTRUM_BANDS),
      ...recentNotes.map(
        (note) =>
          note.velocity * Math.max(0, 1 - (time - note.startSeconds) / 1.5),
      ),
    ),
  );
  const knobAngle = (frame * 1.25) % 360;

  return (
    <div style={{ height: 1920, position: "relative", width: 1080 }}>
      <svg
        aria-hidden="true"
        className="block h-full w-full"
        style={{ inset: 0, position: "absolute" }}
        viewBox="0 0 1080 1920"
      >
        <defs>
        </defs>
        <image
          href={machineBackplate}
          height="1920"
          imageRendering="pixelated"
          preserveAspectRatio="none"
          width="1080"
        />
        <svg
          height="74"
          preserveAspectRatio="none"
          viewBox="0 0 1484 150"
          width="864"
          x="108"
          y="23"
        >
          <image
            href={headerMonitorSprite}
            height="150"
            imageRendering="pixelated"
            preserveAspectRatio="none"
            width="1484"
          />
        </svg>
        <rect fill="#91ad62" height="8" shapeRendering="crispEdges" width="8" x="128" y="50" />
        <rect fill="#c8d993" height="4" shapeRendering="crispEdges" width="4" x="130" y="52" />
        <text
          fill="#c8d993"
          fontFamily="MatrixType Display"
          fontSize="22"
          fontWeight="700"
          x="146"
          y="68"
        >
          {titleText}
        </text>
        <text
          fill="#9aa878"
          fontFamily="MatrixType"
          fontSize="14"
          textAnchor="end"
          x="934"
          y="67"
        >
          MIDI / {tempo.toFixed(0)} BPM / {time.toFixed(2)} SEC
        </text>
        <rect fill="#708d4c" height="8" shapeRendering="crispEdges" width="8" x="946" y="54" />
        <rect fill="#c8d993" height="4" shapeRendering="crispEdges" width="4" x="948" y="56" />

      </svg>
      <div style={{ height: 1920, position: "relative", width: 1080 }}>
        <div
          style={{
            backgroundColor: "#050705",
            height: ROLL.height,
            left: ROLL.x,
            position: "absolute",
            top: ROLL.y,
            width: ROLL.width,
          }}
        >
          <MonitorScreenLayer
            height={ROLL.height}
            left={0}
            htmlInCanvasSupported={htmlInCanvasSupported}
            top={0}
            width={ROLL.width}
          >
            <svg
              aria-hidden="true"
              className="block h-full w-full"
              shapeRendering="crispEdges"
              viewBox={`0 0 ${ROLL.width} ${ROLL.height}`}
            >
              <rect fill="#050705" height={ROLL.height} width={ROLL.width} />
              <text
                fill="#c8d993"
                fontFamily="MatrixType"
                fontSize="18"
                fontWeight="600"
                x="88"
                y="104"
              >
                PIANO ROLL
              </text>
              <text
                fill="#8c9d68"
                fontFamily="MatrixType"
                fontSize="14"
                textAnchor="end"
                x="912"
                y="104"
              >
                {instrumentCount} PARTS / {notes.length} EVENTS
              </text>
              <g transform={`translate(${plotX} ${plotY})`}>
                {Array.from({ length: pitchCount }, (_, index) => {
                  const pitch = maxPitch - index;
                  const y = index * noteHeight;
                  const octave = pitch % 12 === 0;
                  return (
                    <g key={pitch}>
                      {octave && (
                        <rect
                          fill="#11180f"
                          height={noteHeight}
                          width={plotWidth}
                          x="0"
                          y={y}
                        />
                      )}
                      <line
                        stroke={octave ? "#34422a" : "#1b261b"}
                        strokeWidth={octave ? 1.5 : 1}
                        x1="0"
                        x2={plotWidth}
                        y1={y + noteHeight}
                        y2={y + noteHeight}
                      />
                      {octave && (
                        <text
                          fill={MUTED}
                          fontFamily="MatrixType"
                          fontSize="13"
                          x="-26"
                          y={y + noteHeight - 2}
                        >{`C${Math.floor(pitch / 12) - 1}`}</text>
                      )}
                    </g>
                  );
                })}
                {beatMarks.map((mark, index) => {
                  const x = ((mark.time - rollStart) / 8) * plotWidth;
                  return (
                    <line
                      key={`${mark.time}-${index}`}
                      stroke={mark.strong ? "#34422a" : "#1b261b"}
                      strokeWidth={mark.strong ? 2 : 1}
                      x1={x}
                      x2={x}
                      y1="0"
                      y2={pitchHeight}
                    />
                  );
                })}
                {rollNotes.map((note, index) => {
                  const visibleStart = Math.max(note.startSeconds, rollStart);
                  const visibleEnd = Math.min(
                    note.startSeconds + note.durationSeconds,
                    rollEnd,
                  );
                  const x = ((visibleStart - rollStart) / 8) * plotWidth;
                  const width = Math.max(
                    3,
                    ((visibleEnd - visibleStart) / 8) * plotWidth,
                  );
                  const y = (maxPitch - note.midi) * noteHeight + 1;
                  return (
                    <rect
                      key={`${note.track}-${note.startSeconds}-${note.midi}-${index}`}
                      fill={getInstrumentColor(note)}
                      height={Math.max(3, noteHeight - 2)}
                      opacity={0.48 + note.velocity * 0.52}
                      width={Math.min(width, plotWidth - x)}
                      x={x}
                      y={y}
                    />
                  );
                })}
                <line
                  stroke="#c8d993"
                  strokeOpacity="0.8"
                  strokeWidth="2"
                  x1={playheadX}
                  x2={playheadX}
                  y1="0"
                  y2={pitchHeight}
                />
                {notes.length === 0 && (
                  <text
                    fill={MUTED}
                    fontFamily="MatrixType"
                    fontSize="18"
                    textAnchor="middle"
                    x={plotWidth / 2}
                    y={pitchHeight / 2}
                  >
                    NO MIDI LOADED
                  </text>
                )}
              </g>
              <path
                d={Array.from({ length: 130 }, (_, index) => `M72 ${126 + index * 3}H912`).join(" ")}
                fill="none"
                stroke="#b6ce82"
                strokeOpacity="0.055"
                strokeWidth="1"
              />
              <text
                fill="#8c9d68"
                fontFamily="MatrixType"
                fontSize="13"
                x="270"
                y="505"
              >{`${rollStart.toFixed(1)} SEC`}</text>
              <text
                fill="#8c9d68"
                fontFamily="MatrixType"
                fontSize="13"
                textAnchor="end"
                x="714"
                y="505"
              >{`${rollEnd.toFixed(1)} SEC`}</text>
            </svg>
          </MonitorScreenLayer>
        </div>
        {MODULE_POSITIONS.map(([left, top], slot) => (
          <div
            key={`module-${slot}`}
            style={{
              backgroundColor: "#050705",
              height: PANEL_HEIGHT,
              left,
              opacity: moduleEffects[slot].opacity,
              position: "absolute",
              top,
              transform: `translateX(${moduleEffects[slot].offset}px)`,
              width: PANEL_WIDTH,
            }}
          >
            <MonitorScreenLayer
              height={PANEL_HEIGHT}
              left={0}
              htmlInCanvasSupported={htmlInCanvasSupported}
              top={0}
              width={PANEL_WIDTH}
            >
              <div
                style={{
                  height: PANEL_HEIGHT,
                  position: "relative",
                  width: PANEL_WIDTH,
                }}
              >
                <ModuleChart
                  beatPulse={beatPulse}
                  beatPosition={beatPosition}
                  bpm={tempo}
                  frame={frame}
                  id={modules[slot]}
                  launchpadPads={launchpadPads}
                  maxPitch={maxPitch}
                  minPitch={minPitch}
                  notes={pitchNotes}
                  recentNotes={recentNotes}
                  sequenceNotes={notes}
                  spectrum={spectrum}
                  spectrumStart={spectrumStart}
                  time={time}
                  waveformPoints={waveformPoints}
                />
              </div>
            </MonitorScreenLayer>
          </div>
        ))}
      </div>
      <svg
        aria-hidden="true"
        className="block h-full w-full"
        pointerEvents="none"
        style={{ inset: 0, position: "absolute" }}
        viewBox="0 0 1080 1920"
      >
        {MODULE_POSITIONS.map(([x, y], slot) => (
          <g
            key={slot}
            opacity={moduleEffects[slot].opacity}
            transform={`translate(${x + moduleEffects[slot].offset} ${y})`}
          >
            <ModulePanel activity={activity} knobAngle={knobAngle} />
          </g>
        ))}
        <g transform={`translate(${ROLL.x} ${ROLL.y})`}>
          <image
            href={pianoRollSprite}
            height={ROLL.height}
            imageRendering="pixelated"
            preserveAspectRatio="none"
            width={ROLL.width}
          />
          <MonitorControls
            activity={activity}
            knobAngle={knobAngle}
            knobCenter={{ x: 884, y: 616 }}
            knobSize={68}
            lightSize={16}
            lights={[[64, 610], [99, 610], [133, 610]]}
          />
        </g>
      </svg>
    </div>
  );
}

function ModulePanel({
  activity,
  knobAngle,
}: {
  activity: number;
  knobAngle: number;
}) {
  return (
    <g>
      <image
        href={pixelMonitorSprite}
        height={PANEL_HEIGHT}
        imageRendering="pixelated"
        preserveAspectRatio="none"
        width={PANEL_WIDTH}
      />
      <MonitorControls
        activity={activity}
        knobAngle={knobAngle}
        knobCenter={{ x: 422, y: 442 }}
        knobSize={44}
        lightSize={9}
        lights={[[49, 437], [68, 437], [87, 437]]}
      />
    </g>
  );
}

function MonitorControls({
  activity,
  knobAngle,
  knobCenter,
  knobSize,
  lightSize,
  lights,
}: {
  activity: number;
  knobAngle: number;
  knobCenter: { x: number; y: number };
  knobSize: number;
  lightSize: number;
  lights: [number, number][];
}) {
  return (
    <g>
      {lights.map(([x, y], index) => {
        const level = Math.max(0, activity - index * 0.12);
        return (
          <rect
            key={x}
            fill="#b6f477"
            height={lightSize}
            opacity={0.12 + level * 0.82}
            shapeRendering="crispEdges"
            width={lightSize}
            x={x}
            y={y}
          />
        );
      })}
      <image
        href={knobSprite}
        height={knobSize}
        imageRendering="pixelated"
        transform={`rotate(${knobAngle} ${knobCenter.x} ${knobCenter.y})`}
        width={knobSize}
        x={knobCenter.x - knobSize / 2}
        y={knobCenter.y - knobSize / 2}
      />
    </g>
  );
}
