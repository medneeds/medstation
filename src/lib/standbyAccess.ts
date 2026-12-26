/** Em stand-by, o médico não perde a consulta aos registros que já criou (só as ferramentas pausam). */
export function isStandbyReadablePath(pathname: string): boolean {
  if (pathname === "/prescricoes/nova") return false;
  return /^\/(patients|prescricoes|documentos)(\/[^/]+)?\/?$/.test(pathname);
}
