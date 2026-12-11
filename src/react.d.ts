import type { CSSProperties, ReactElement } from "react";
import type { DateInput, MoonOptions } from "./index.js";

export interface DitherMoonProps extends Omit<MoonOptions, "date" | "container"> {
  className?: string;
  style?: CSSProperties;
  /** Moment to show. Default: now, kept current. */
  date?: DateInput | null;
  /** Show the phase, % lit and next full moon under the image (in a <p class="dither-moon-info">). */
  info?: boolean;
  /** Caption language: "en" (default) or "es". */
  lang?: string;
  /** With info, also when the Moon rises and sets here today (in a <span class="dither-moon-times">). North and east positive. */
  latitude?: number;
  longitude?: number;
}

export declare function DitherMoon(props: DitherMoonProps): ReactElement;
