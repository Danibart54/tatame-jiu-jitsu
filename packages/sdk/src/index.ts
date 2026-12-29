export * from './generated';
export * from './http';
import * as api from './generated';
import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './http';
export const tatame = {
  techniques: {
    get: api.libraryDetail,
    list: api.libraryList,
    defenses: api.libraryDefenses,
  },
  progress: { get: api.studentProgress },
  recommendations: { get: api.studentRecommend },
  training: {
    create: api.trainingCreate,
    edit: api.trainingPatch,
    remove: api.trainingRemove,
  },
  quizzes: { daily: api.quizzesDaily, submit: api.quizzesGrade },
};
// Uma instância por sessão. Descarte o cliente ao sair ou mudar de conta.
export function createTatameClient() {
  const client: QueryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 0,
        retry: (count, error) =>
          count < 2 && (!(error instanceof ApiError) || error.status >= 500),
      },
      mutations: { retry: false, onSuccess: () => client.invalidateQueries() },
    },
  });
  return client;
}
