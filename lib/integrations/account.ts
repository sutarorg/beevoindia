export type AccountIntegration = {
  signupUrl: string | null;
  loginUrl: string | null;
  verificationUrl: string | null;
};

/**
 * Prompt 6 can replace these null values with verified application routes.
 * Null means the public frontend must not imply that an account flow exists.
 */
export const accountIntegration: AccountIntegration = {
  signupUrl: null,
  loginUrl: null,
  verificationUrl: null,
};
