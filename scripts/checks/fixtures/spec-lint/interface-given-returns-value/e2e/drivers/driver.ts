export interface Driver {
  givenAccount(email: string): Promise<boolean>;
  givenFreshLimits: () => Promise<void>;
  openSignInPage(): Promise<void>;
  isSignedIn(): Promise<boolean>;
  welcomeText(): Promise<string>;
}
