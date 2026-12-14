interface ImportMeta {
  readonly env?: {
    readonly DEV?: boolean;
    readonly PROD?: boolean;
    readonly MODE?: string;
  };
}

declare module 'world-atlas/*.json' {
  const topology: Record<string, unknown>;
  export default topology;
}
