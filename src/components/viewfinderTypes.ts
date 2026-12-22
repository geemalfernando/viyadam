import type { Ref } from 'react';

export type CameraProblem = 'blocked' | 'missing';

export type ViewfinderHandle = {
  /** Takes the photo and gives its address. */
  take: () => Promise<string>;
};

export type ViewfinderProps = {
  ref: Ref<ViewfinderHandle>;
  light: boolean;
  onReady: (info: { hasLight: boolean }) => void;
  onProblem: (problem: CameraProblem) => void;
};
