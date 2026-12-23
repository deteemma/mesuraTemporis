/** Refus ou panne du serveur : son statut HTTP et le texte de sa réponse. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
