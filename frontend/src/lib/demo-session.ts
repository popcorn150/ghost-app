"use client";

const demoSubscription = { unsubscribe() {} };
const demoSession = {
  auth: {
    async getSession() {
      return { data: { session: { access_token: "portfolio-demo-token", user: { id: "demo-profile", email: "demo@ghostplay.example" } } }, error: null };
    },
    onAuthStateChange(_callback: (_event: string, _session: { access_token: string } | null) => void) {
      return { data: { subscription: demoSubscription } };
    },
    async signOut(_options?: unknown) {},
    async signInWithOAuth() { return { data: {}, error: null }; },
    async refreshSession() { return { data: { session: { access_token: "portfolio-demo-token", user: { id: "demo-profile", email: "demo@ghostplay.example" } } }, error: null }; },
  },
};

export function getDemoSession() {
  return demoSession;
}
