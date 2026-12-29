export type Kind = 'photo' | 'video';

export type Item = {
  /** `ph://` identifier. Works directly as an expo-image source. */
  id: string;
  kind: Kind;
  filename: string;
  width: number;
  height: number;
  /** Milliseconds, 0 for photos. */
  duration: number;
  /** Epoch milliseconds, null when iOS has no capture date. */
  createdAt: number | null;
  screenshot: boolean;
  recording: boolean;
  live: boolean;
};

export type Status = 'keep' | 'bin';

/** 'all', a category, or a month key such as '2026-04'. */
export type Scope = 'all' | 'screenshots' | 'videos' | 'selfies' | (string & {});
