// The footer's version, legacy's "2.<year>.<month>.<day>" of the build, without leading zeros
// (MasterPage.master.cs:73-93). The build writes it (vite.config.ts); it is never computed while a request runs.
declare const __BUILD_VERSION__: string;

export const VERSION: string = __BUILD_VERSION__;
