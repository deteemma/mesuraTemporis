// Appels à l'API de l'application, avec le jeton d'accès de la connexion en cours.
// Mêmes routes et mêmes corps que le web : les règles sont celles du serveur.
import type {
  ActivityDto,
  ActivitySearchResultDto,
  AdmissionDto,
  Day,
  EditedTimeEntryDto,
  HistoryPageDto,
  InlineEditInput,
  MyProjectsDto,
  ProjectSummaryDto,
  StartedTimerDto,
  StartTimerInput,
  TimeEntryDto,
  TimerStatusDto,
} from '@app/shared';
import { readApiError } from './api-error';
import { API_URL } from './config';
import { getAccessToken, renewAccessToken } from './session';

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const send = (token: string) =>
    fetch(`${API_URL}/api${path}`, {
      ...init,
      headers: {
        // Fastify refuse un corps JSON vide (ex. DELETE) : en-tête seulement si corps.
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        Authorization: `Bearer ${token}`,
      },
    });
  let response = await send(await getAccessToken());
  // Jeton refusé avant son expiration (compte supprimé, rôle retiré) : une seule
  // nouvelle tentative ; si Keycloak a coupé la session, le renouvellement la ferme.
  if (response.status === 401) response = await send(await renewAccessToken());
  if (!response.ok) throw await readApiError(response);
  return (response.status === 204 ? undefined : await response.json()) as T;
}

const post = <T>(path: string, body?: unknown) =>
  request<T>(path, { method: 'POST', ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

export const api = {
  /** Admission de la personne connectée : admise, ou Demande d'accès en attente ou refusée (ADR-0028). */
  admission: () => request<AdmissionDto>('/admission'),
  /** Projets dont on est Affecté (tous pour l'Administrateur, comme sur le web). */
  projects: () => request<ProjectSummaryDto[]>('/projects'),
  activities: (projectId: string) => request<ActivityDto[]>(`/projects/${projectId}/activities`),
  searchActivities: (text: string) => request<ActivitySearchResultDto[]>(`/activities/search?q=${encodeURIComponent(text)}`),
  renameActivity: (projectId: string, activityId: string, name: string) =>
    request<ActivityDto>(`/projects/${projectId}/activities/${activityId}`, { method: 'PATCH', body: JSON.stringify({ name }) }),
  timer: () => request<TimerStatusDto>('/time-entries/timer'),
  today: () => request<TimeEntryDto[]>('/time-entries/today'),
  startTimer: (start: StartTimerInput) => post<StartedTimerDto>('/time-entries/timer/start', start),
  stopTimer: () => post<TimeEntryDto>('/time-entries/timer/stop'),
  /** Saisie manuelle : début et fin à la minute, en instants ISO. */
  addEntry: (entry: { projectId: string; activityId: string; startedAt: string; endedAt: string }) =>
    post<TimeEntryDto>('/time-entries', entry),
  /** Page de l'historique des Journées précédentes, à partir de la Journée `before` incluse. */
  history: (before?: Day) =>
    request<HistoryPageDto>(`/time-entries/history${before ? `?before=${encodeURIComponent(before)}` : ''}`),
  /** Édition à la volée ; la Scission éventuelle est décidée par le serveur (ADR-0013). */
  editEntry: (id: string, edit: InlineEditInput) =>
    request<EditedTimeEntryDto>(`/time-entries/${id}`, { method: 'PATCH', body: JSON.stringify(edit) }),
  removeEntry: (id: string) => request<void>(`/time-entries/${id}`, { method: 'DELETE' }),
  /** Durées totales de l'Utilisateur courant (ADR-0016), calculées par le serveur comme pour le web. */
  myProjects: () => request<MyProjectsDto>('/reports/projects'),
};
