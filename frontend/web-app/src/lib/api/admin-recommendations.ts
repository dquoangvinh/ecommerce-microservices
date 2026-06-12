import { api } from './client';
import type { ApiResponse } from '@/types';

// --- Admin-only types (not exported to types/index.ts) ---

export interface AnalyticsOverview {
  interactions_today: number;
  interactions_this_week: number;
  interactions_this_month: number;
  total_interactions: number;
  total_embeddings: number;
  total_associations: number;
  unique_users: number;
  unique_products: number;
}

export interface EmbeddingStats {
  total_embeddings: number;
  pending: number;
  completed: number;
  failed: number;
  total_interactions: number;
  total_associations: number;
}

export interface ModelInfo {
  model_loaded: boolean;
  n_users: number;
  n_items: number;
  n_interactions: number;
  last_trained_at: string | null;
  training_duration_seconds: number | null;
  n_components: number;
  engine: string;
  algorithm: string;
  loss_function: string;
  learning_rate: number;
  regularization: number;
  epochs: number;
  model_file_size_mb: number | null;
}

export interface EvaluationResults {
  engine: string;
  precision_at_k: Record<string, number>;
  recall_at_k: Record<string, number>;
  ndcg_at_k: Record<string, number>;
  auc: number;
  n_users_train: number;
  n_users_test: number;
  n_items: number;
  n_interactions: number;
  train_interactions: number;
  test_interactions: number;
  last_trained_at: string | null;
}

// --- Admin Recommendations API ---

const BASE = '/api/v1/admin/recommendations';

export const adminRecommendationsApi = {
  getAnalyticsOverview: (token: string) =>
    api.get<ApiResponse<AnalyticsOverview>>(`${BASE}/analytics/overview`, { token }),

  getEmbeddingStats: (token: string) =>
    api.get<ApiResponse<EmbeddingStats>>(`${BASE}/embeddings/stats`, { token }),

  getModelInfo: (token: string) =>
    api.get<ApiResponse<ModelInfo>>(`${BASE}/ml/model-info`, { token }),

  evaluateModel: (token: string, kValues: number[] = [5, 10]) => {
    const params = kValues.map((k) => `k=${k}`).join('&');
    return api.post<ApiResponse<EvaluationResults>>(`${BASE}/ml/evaluate?${params}`, {}, { token });
  },
};
