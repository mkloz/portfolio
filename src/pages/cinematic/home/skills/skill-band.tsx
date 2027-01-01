import {
  type CSSProperties,
  forwardRef,
  Fragment,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState
} from 'react';

import { RollText } from '@/components/motion/roll-text';
import { projectTechnologyKeys, skillGroups, skillProjects, technologyKeyByName } from '@/data/cinematic/home-skills';
import { clamp, lerp, segmentProgress } from '@/lib/cinematic/easing';
import { reducedMotion } from '@/lib/media';
import { getProjectAccent } from '@/lib/project-accent';

import { attribute, setInert, style } from '../frame-dom';

type Skill = keyof typeof technologyKeyByName;
type Project = keyof typeof skillProjects;

// Keep the project's approval order, including items that have no link in this set.
const projectSkills = (Object.entries(projectTechnologyKeys) as [Project, string][]).map(
  ([project, keys]) => [project, new Set(keys.split(' '))] as const
);
const skillsFor = (skill: Skill) =>
  projectSkills.filter(([, keys]) => keys.has(technologyKeyByName[skill])).map(([project]) => project);
const uses = (project: Project, skill: Skill) =>
  projectSkills.some(([name, keys]) => name === project && keys.has(technologyKeyByName[skill]));
const USAGE_LEAVE_MS = 260;
const USAGE_TRANSITION_MS = 320;

export interface SkillBandHandle {
  getBaseHeight(): number;
  detailHeight(now: number, reducedMotion: boolean): number;
  /** `clip` is the part of it that the sheet has opened, for `clip-path`. */
  paint(top: number, opacity: number, clip: string, interactive: boolean, keyboard: boolean): void;
  focusFirst(): void;
  clearUsage(): void;
  transitioning(now: number): boolean;
}

interface SkillBandProps {
  readonly group: (typeof skillGroups)[number];
  readonly id: string;
  readonly invalidate: () => void;
}

// The prototype's disclosure timing is cubic-bezier(.2, .75, .2, 1).
function disclosureEase(progress: number) {
  let low = 0;
  let high = 1;
  for (let step = 0; step < 14; step++) {
    const p = (low + high) / 2;
    const u = 1 - p;
    const x = 0.6 * u * u * p + 0.6 * u * p * p + p * p * p;
    if (x < progress) low = p;
    else high = p;
  }
  const p = (low + high) / 2;
  const u = 1 - p;
  return 2.25 * u * u * p + 3 * u * p * p + p * p * p;
}

export const SkillBand = forwardRef<SkillBandHandle, SkillBandProps>(function SkillBand(
  { group, id, invalidate },
  ref
) {
  const panel = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const clip = useRef<HTMLDivElement>(null);
  const usageStrip = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const usageLink = useRef<HTMLAnchorElement>(null);
  const leaveTimer = useRef<number | undefined>(undefined);
  const focusUsage = useRef(false);
  const transition = useRef({ from: 0, to: 0, start: 0, value: 0 });
  const heights = useRef({ base: 66, usage: 0 });
  const current = useRef<Skill | null>(null);
  const [detail, setDetail] = useState<{ skill: Skill; expanded: boolean } | null>(null);
  // Pointing at a project lights the skills of this group that it used, and the rest steps back.
  const [pointed, setPointed] = useState<Project | null>(null);

  function cancelLeave() {
    window.clearTimeout(leaveTimer.current);
  }
  function expand(skill: Skill) {
    cancelLeave();
    if (current.current === skill) return;
    current.current = skill;
    setDetail({ skill, expanded: true });
  }
  /** The pointer has opened the list already, so a press has it show itself: what is in it hops, one after the other. */
  function show(skill: Skill) {
    expand(skill);
    if (reducedMotion()) return;
    [...(usageStrip.current?.querySelectorAll('.cin-skill-usage-label, a') ?? [])].forEach((item, i) =>
      item.animate({ translate: ['0 0', '0 -6px', '0 0'] }, { duration: 420, delay: 55 * i, easing: 'ease-in-out' })
    );
  }
  function collapse() {
    cancelLeave();
    focusUsage.current = false;
    if (!current.current) return;
    current.current = null;
    setPointed(null);
    if (usageStrip.current) usageStrip.current.inert = true;
    setDetail((last) => last && { ...last, expanded: false });
  }
  function deferLeave() {
    cancelLeave();
    leaveTimer.current = window.setTimeout(() => {
      if (usageStrip.current?.contains(document.activeElement) || row.current?.contains(document.activeElement)) return;
      collapse();
    }, USAGE_LEAVE_MS);
  }
  useLayoutEffect(() => {
    const band = panel.current;
    const line = row.current;
    const usage = usageStrip.current;
    if (!band || !line || !usage) return;
    band.inert = true;
    usage.inert = true;
    const measure = () => {
      heights.current.base = line.offsetHeight;
      // The strip's inverse scale cancels its clipping wrapper; its natural layout height is stable.
      heights.current.usage = usage.offsetHeight;
      invalidate();
    };
    // It tells of the first size too, once the page has been laid out for it to be drawn.
    const observer = new ResizeObserver(measure);
    observer.observe(line);
    observer.observe(usage);
    return () => {
      observer.disconnect();
      window.clearTimeout(leaveTimer.current);
    };
  }, [invalidate]);
  useLayoutEffect(() => {
    const usage = usageStrip.current;
    if (!usage) return;
    const to = detail?.expanded ? 1 : 0;
    const state = transition.current;
    if (to !== state.to) {
      state.from = state.value;
      state.to = to;
      state.start = performance.now();
    }
    usage.inert = !detail?.expanded;
    if (detail) heights.current.usage = usage.offsetHeight;
    if (focusUsage.current) {
      focusUsage.current = false;
      usageLink.current?.focus({ preventScroll: true });
    }
    invalidate();
  }, [detail, invalidate]);

  useImperativeHandle(ref, () => ({
    getBaseHeight: () => heights.current.base,
    detailHeight(now, reducedMotion) {
      const state = transition.current;
      const t = reducedMotion ? 1 : segmentProgress(now, state.start, state.start + USAGE_TRANSITION_MS);
      state.value = t === 1 ? state.to : lerp(state.from, state.to, disclosureEase(t));
      const visible = clamp(state.value);
      if (clip.current && usageStrip.current) {
        style(clip.current, 'visibility', visible > 0 ? 'inherit' : 'hidden');
        style(clip.current, 'transform', `scaleY(${visible})`);
        style(usageStrip.current, 'transform', `scaleY(${visible ? 1 / visible : 1})`);
      }
      return heights.current.usage * visible;
    },
    paint(top, opacity, clip, interactive, keyboard) {
      if (!panel.current) return;
      // Written every frame for each group, so only what changed reaches the element.
      style(panel.current, 'transform', `translateY(${top}px)`);
      style(panel.current, 'opacity', opacity.toFixed(3));
      style(panel.current, 'visibility', opacity > 0 ? 'visible' : 'hidden');
      style(panel.current, 'clipPath', clip);
      attribute(panel.current, 'data-keyboard', String(keyboard));
      style(panel.current, 'pointerEvents', interactive ? 'auto' : 'none');
      setInert(panel.current, !(interactive || keyboard));
    },
    focusFirst: () => first.current?.focus({ preventScroll: true }),
    clearUsage: collapse,
    transitioning: (now) => {
      const state = transition.current;
      return state.value !== state.to && now < state.start + USAGE_TRANSITION_MS;
    }
  }));

  const projects = detail ? skillsFor(detail.skill) : [];
  return (
    <div ref={panel} id={id} className="cin-skill-band" role="group" aria-labelledby={`${id}-name`}>
      <div ref={row} className="cin-skill-row">
        <div className="cin-skill-group">
          <b id={`${id}-name`}>{group[0]}</b>
          <span>{group[1].length} skills</span>
        </div>
        <div className="cin-skill-list" data-links>
          {group[1].map((skill, index) => (
            <Fragment key={skill}>
              {index > 0 && (
                <span className="cin-skill-separator" aria-hidden="true">
                  ·
                </span>
              )}
              <button
                type="button"
                ref={index === 0 ? first : undefined}
                aria-controls={`${id}-usage`}
                aria-expanded={detail?.skill === skill && detail.expanded}
                aria-label={skill}
                data-apart={(pointed && !uses(pointed, skill)) || undefined}
                onClick={() => show(skill)}
                onPointerEnter={() => expand(skill)}
                onPointerLeave={deferLeave}
                onFocus={() => expand(skill)}
                onKeyDown={(event) => {
                  if (!['Enter', ' ', 'ArrowDown'].includes(event.key)) return;
                  event.preventDefault();
                  if (current.current === skill) usageLink.current?.focus({ preventScroll: true });
                  else {
                    focusUsage.current = true;
                    expand(skill);
                  }
                }}>
                <RollText text={skill} hover />
              </button>
            </Fragment>
          ))}
        </div>
      </div>
      <div ref={clip} className="cin-skill-usage-clip">
        <div
          ref={usageStrip}
          id={`${id}-usage`}
          className="cin-skill-usage"
          onPointerEnter={cancelLeave}
          onPointerLeave={deferLeave}>
          <span className="cin-skill-usage-label">
            {detail ? (projects.length ? `${detail.skill} is used in` : `${detail.skill} isn't in these projects`) : ''}
          </span>
          <span className="cin-skill-projects">
            {projects.map((project, index) => {
              const [name, href] = skillProjects[project];
              return (
                <a
                  key={project}
                  ref={index === 0 ? usageLink : undefined}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={name + ' ↗'}
                  data-apart={(pointed && pointed !== project) || undefined}
                  style={{ '--own': getProjectAccent(project) } as CSSProperties}
                  onPointerEnter={() => setPointed(project)}
                  onPointerLeave={() => setPointed(null)}
                  onFocus={(event) => {
                    if (event.currentTarget.matches(':focus-visible')) setPointed(project);
                  }}
                  onBlur={() => setPointed(null)}>
                  <RollText text={name + ' ↗'} hover />
                </a>
              );
            })}
          </span>
        </div>
      </div>
    </div>
  );
});
