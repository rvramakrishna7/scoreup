import { PERSONA_IDS, type PersonaId } from "./personas";

// D-057: the home page's persona cards link to /dashboard?persona=P2, so a tap works before
// the page hydrates. The dashboard reads the id here, saves it and removes the parameter.
export const PERSONA_PARAM = "persona";

export const personaHref = (id: PersonaId) => `/dashboard?${PERSONA_PARAM}=${id}`;

/** The persona named in a query string, or null when there is none or it is unknown. */
export function personaFromSearch(search: string): PersonaId | null {
  const id = new URLSearchParams(search).get(PERSONA_PARAM);
  return (PERSONA_IDS as readonly string[]).includes(id ?? "") ? (id as PersonaId) : null;
}

/** The same URL without the persona parameter (other parameters and the hash are kept). */
export function withoutPersonaParam(pathname: string, search: string, hash: string): string {
  const params = new URLSearchParams(search);
  params.delete(PERSONA_PARAM);
  const rest = params.toString();
  return `${pathname}${rest ? `?${rest}` : ""}${hash}`;
}
