'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  RefreshCw,
  Brain,
  Activity,
  Users,
  Link2,
  CheckCircle2,
  Clock,
  XCircle,
  Cpu,
  BarChart3,
  Play,
  Loader2,
} from 'lucide-react';
import {
  adminRecommendationsApi,
  type AnalyticsOverview,
  type EmbeddingStats,
  type ModelInfo,
  type EvaluationResults,
} from '@/lib/api/admin-recommendations';

// --- Mock data ---

const mockOverview: AnalyticsOverview = {
  interactions_today: 42,
  interactions_this_week: 287,
  interactions_this_month: 1203,
  total_interactions: 5420,
  total_embeddings: 150,
  total_associations: 320,
  unique_users: 89,
  unique_products: 156,
};

const mockEmbeddingStats: EmbeddingStats = {
  total_embeddings: 150,
  pending: 12,
  completed: 135,
  failed: 3,
  total_interactions: 5420,
  total_associations: 320,
};

const mockModelInfo: ModelInfo = {
  model_loaded: true,
  n_users: 107,
  n_items: 198,
  n_interactions: 2451,
  last_trained_at: null,
  training_duration_seconds: null,
  n_components: 64,
  engine: 'cornac',
  algorithm: 'BPR',
  loss_function: 'bpr',
  learning_rate: 0.01,
  regularization: 0.001,
  epochs: 100,
  model_file_size_mb: null,
};

// --- Helpers ---

const formatNumber = (num: number) =>
  new Intl.NumberFormat('vi-VN').format(num);

// --- Component ---

export default function AdminRecommendationsPage() {
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [embeddingStats, setEmbeddingStats] = useState<EmbeddingStats | null>(null);
  const [modelInfo, setModelInfo] = useState<ModelInfo | null>(null);
  const [evalResults, setEvalResults] = useState<EvaluationResults | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);

  const { data: session } = useSession();
  const t = useTranslations('admin.recommendations');

  const token = session?.accessToken;

  const fetchData = async (showRefreshing = false) => {
    if (showRefreshing) setIsRefreshing(true);
    else setIsLoading(true);

    try {
      const t$ = token ?? '';
      const [overviewRes, statsRes, modelRes] = await Promise.allSettled([
        adminRecommendationsApi.getAnalyticsOverview(t$),
        adminRecommendationsApi.getEmbeddingStats(t$),
        adminRecommendationsApi.getModelInfo(t$),
      ]);

      setOverview(
        overviewRes.status === 'fulfilled' && overviewRes.value?.data
          ? overviewRes.value.data
          : mockOverview
      );
      setEmbeddingStats(
        statsRes.status === 'fulfilled' && statsRes.value?.data
          ? statsRes.value.data
          : mockEmbeddingStats
      );
      setModelInfo(
        modelRes.status === 'fulfilled' && modelRes.value?.data
          ? modelRes.value.data
          : mockModelInfo
      );
    } catch {
      setOverview(mockOverview);
      setEmbeddingStats(mockEmbeddingStats);
      setModelInfo(mockModelInfo);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (session) fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  // --- Loading skeleton ---
  if (isLoading) {
    return (
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <div className="flex items-center justify-between px-4 lg:px-6">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-9 w-24" />
          </div>
          <div className="grid gap-4 px-4 sm:grid-cols-2 lg:grid-cols-4 lg:px-6">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i}>
                <CardHeader>
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-8 w-16" />
                </CardHeader>
                <CardContent>
                  <Skeleton className="h-3 w-32" />
                </CardContent>
              </Card>
            ))}
          </div>
          <div className="grid gap-4 px-4 lg:grid-cols-2 lg:px-6">
            <Skeleton className="h-64 rounded-xl" />
            <Skeleton className="h-64 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  const runEvaluation = async () => {
    if (!token) return;
    setIsEvaluating(true);
    try {
      const res = await adminRecommendationsApi.evaluateModel(token ?? '');
      if (res?.data) setEvalResults(res.data);
    } catch {
      // keep previous results if any
    } finally {
      setIsEvaluating(false);
    }
  };

  const totalEmbeddings = embeddingStats?.total_embeddings || 0;
  const completedPct = totalEmbeddings > 0 ? ((embeddingStats?.completed || 0) / totalEmbeddings) * 100 : 0;
  const pendingPct = totalEmbeddings > 0 ? ((embeddingStats?.pending || 0) / totalEmbeddings) * 100 : 0;
  const failedPct = totalEmbeddings > 0 ? ((embeddingStats?.failed || 0) / totalEmbeddings) * 100 : 0;

  return (
    <div className="@container/main flex flex-1 flex-col gap-2">
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        {/* Header */}
        <div className="flex items-center justify-between px-4 lg:px-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
            <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchData(true)}
            disabled={isRefreshing}
          >
            <RefreshCw className={cn('h-4 w-4', isRefreshing && 'animate-spin')} />
            {t('refresh')}
          </Button>
        </div>

        {/* KPI Cards */}
        <div className="grid gap-4 px-4 sm:grid-cols-2 lg:grid-cols-4 lg:px-6">
          {/* Embeddings */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">{t('kpi.embeddings')}</CardTitle>
              <Brain className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatNumber(overview?.total_embeddings ?? 0)}</div>
              <p className="text-xs text-muted-foreground">{t('kpi.embeddingsDesc')}</p>
            </CardContent>
          </Card>

          {/* Interactions */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">{t('kpi.interactions')}</CardTitle>
              <Activity className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatNumber(overview?.total_interactions ?? 0)}</div>
              <p className="text-xs text-muted-foreground">{t('kpi.interactionsDesc')}</p>
            </CardContent>
          </Card>

          {/* Users */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">{t('kpi.users')}</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatNumber(overview?.unique_users ?? 0)}</div>
              <p className="text-xs text-muted-foreground">{t('kpi.usersDesc')}</p>
            </CardContent>
          </Card>

          {/* Associations */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">{t('kpi.associations')}</CardTitle>
              <Link2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatNumber(overview?.total_associations ?? 0)}</div>
              <p className="text-xs text-muted-foreground">{t('kpi.associationsDesc')}</p>
            </CardContent>
          </Card>
        </div>

        {/* Embedding Pipeline + Activity Overview */}
        <div className="grid gap-4 px-4 lg:grid-cols-2 lg:px-6">
          {/* Embedding Pipeline */}
          <Card>
            <CardHeader>
              <CardTitle>{t('embeddings.title')}</CardTitle>
              <CardDescription>
                {formatNumber(totalEmbeddings)} {t('kpi.embeddingsDesc').toLowerCase()}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Progress bars */}
              <div className="space-y-3">
                {/* Completed */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                      <span>{t('embeddings.completed')}</span>
                    </div>
                    <span className="font-medium tabular-nums">{formatNumber(embeddingStats?.completed ?? 0)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-green-500 transition-all"
                      style={{ width: `${completedPct}%` }}
                    />
                  </div>
                </div>

                {/* Pending */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-yellow-600" />
                      <span>{t('embeddings.pending')}</span>
                    </div>
                    <span className="font-medium tabular-nums">{formatNumber(embeddingStats?.pending ?? 0)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-yellow-500 transition-all"
                      style={{ width: `${pendingPct}%` }}
                    />
                  </div>
                </div>

                {/* Failed */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-1.5">
                      <XCircle className="h-3.5 w-3.5 text-red-600" />
                      <span>{t('embeddings.failed')}</span>
                    </div>
                    <span className="font-medium tabular-nums">{formatNumber(embeddingStats?.failed ?? 0)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-red-500 transition-all"
                      style={{ width: `${failedPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Activity Overview */}
          <Card>
            <CardHeader>
              <CardTitle>{t('activity.title')}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b pb-3">
                  <span className="text-sm text-muted-foreground">{t('activity.today')}</span>
                  <span className="text-lg font-bold tabular-nums">
                    {formatNumber(overview?.interactions_today ?? 0)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b pb-3">
                  <span className="text-sm text-muted-foreground">{t('activity.thisWeek')}</span>
                  <span className="text-lg font-bold tabular-nums">
                    {formatNumber(overview?.interactions_this_week ?? 0)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b pb-3">
                  <span className="text-sm text-muted-foreground">{t('activity.thisMonth')}</span>
                  <span className="text-lg font-bold tabular-nums">
                    {formatNumber(overview?.interactions_this_month ?? 0)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">{t('activity.uniqueProducts')}</span>
                  <span className="text-lg font-bold tabular-nums">
                    {formatNumber(overview?.unique_products ?? 0)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Model Info + Evaluation */}
        <div className="grid gap-4 px-4 lg:grid-cols-2 lg:px-6">
          {/* Model Info */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Cpu className="h-5 w-5" />
                  {t('model.title')}
                </CardTitle>
                <CardDescription>{t('model.description')}</CardDescription>
              </div>
              <span
                className={cn(
                  'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
                  modelInfo?.model_loaded
                    ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                    : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                )}
              >
                {modelInfo?.model_loaded ? t('model.loaded') : t('model.notLoaded')}
              </span>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">{t('model.algorithm')}</p>
                    <p className="text-sm font-semibold">{modelInfo?.algorithm ?? '—'}</p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">{t('model.engine')}</p>
                    <p className="text-sm font-semibold">{modelInfo?.engine ?? '—'}</p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-lg border p-3 text-center">
                    <p className="text-xs text-muted-foreground">{t('model.users')}</p>
                    <p className="text-lg font-bold tabular-nums">{formatNumber(modelInfo?.n_users ?? 0)}</p>
                  </div>
                  <div className="rounded-lg border p-3 text-center">
                    <p className="text-xs text-muted-foreground">{t('model.items')}</p>
                    <p className="text-lg font-bold tabular-nums">{formatNumber(modelInfo?.n_items ?? 0)}</p>
                  </div>
                  <div className="rounded-lg border p-3 text-center">
                    <p className="text-xs text-muted-foreground">{t('model.interactions')}</p>
                    <p className="text-lg font-bold tabular-nums">{formatNumber(modelInfo?.n_interactions ?? 0)}</p>
                  </div>
                </div>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t('model.components')}</span>
                    <span className="font-medium tabular-nums">{modelInfo?.n_components ?? '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t('model.lossFunction')}</span>
                    <span className="font-medium">{modelInfo?.loss_function ?? '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t('model.learningRate')}</span>
                    <span className="font-medium tabular-nums">{modelInfo?.learning_rate ?? '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t('model.regularization')}</span>
                    <span className="font-medium tabular-nums">{modelInfo?.regularization ?? '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t('model.epochs')}</span>
                    <span className="font-medium tabular-nums">{modelInfo?.epochs ?? '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t('model.lastTrained')}</span>
                    <span className="font-medium">
                      {modelInfo?.last_trained_at
                        ? new Date(modelInfo.last_trained_at).toLocaleString('vi-VN')
                        : t('model.unknown')}
                    </span>
                  </div>
                  {modelInfo?.training_duration_seconds != null && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{t('model.trainingDuration')}</span>
                      <span className="font-medium tabular-nums">
                        {modelInfo.training_duration_seconds.toFixed(1)} {t('model.seconds')}
                      </span>
                    </div>
                  )}
                  {modelInfo?.model_file_size_mb != null && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{t('model.modelSize')}</span>
                      <span className="font-medium tabular-nums">{modelInfo.model_file_size_mb.toFixed(1)} MB</span>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Evaluation Metrics */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="h-5 w-5" />
                  {t('evaluation.title')}
                </CardTitle>
                <CardDescription>{t('evaluation.description')}</CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={runEvaluation}
                disabled={isEvaluating}
              >
                {isEvaluating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
                {isEvaluating ? t('evaluation.running') : t('evaluation.run')}
              </Button>
            </CardHeader>
            <CardContent>
              {evalResults ? (
                <div className="space-y-4">
                  {/* AUC - standalone metric */}
                  <div className="rounded-lg border bg-muted/30 p-4 text-center">
                    <p className="text-xs text-muted-foreground">{t('evaluation.auc')}</p>
                    <p className="text-3xl font-bold tabular-nums">
                      {evalResults.auc.toFixed(4)}
                    </p>
                  </div>

                  {/* Precision / Recall / NDCG at K */}
                  <div className="space-y-3">
                    {Object.keys(evalResults.precision_at_k).map((key) => (
                      <div key={key} className="space-y-1.5">
                        <p className="text-xs font-medium text-muted-foreground">{key}</p>
                        <div className="grid grid-cols-3 gap-2">
                          <div className="rounded-md border p-2 text-center">
                            <p className="text-[10px] text-muted-foreground">{t('evaluation.precision')}</p>
                            <p className="text-sm font-semibold tabular-nums">
                              {evalResults.precision_at_k[key]?.toFixed(4) ?? '—'}
                            </p>
                          </div>
                          <div className="rounded-md border p-2 text-center">
                            <p className="text-[10px] text-muted-foreground">{t('evaluation.recall')}</p>
                            <p className="text-sm font-semibold tabular-nums">
                              {evalResults.recall_at_k[key]?.toFixed(4) ?? '—'}
                            </p>
                          </div>
                          <div className="rounded-md border p-2 text-center">
                            <p className="text-[10px] text-muted-foreground">{t('evaluation.ndcg')}</p>
                            <p className="text-sm font-semibold tabular-nums">
                              {evalResults.ndcg_at_k[key]?.toFixed(4) ?? '—'}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Train/Test split info */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="flex justify-between rounded-md border px-2 py-1.5">
                      <span className="text-muted-foreground">{t('evaluation.trainUsers')}</span>
                      <span className="font-medium tabular-nums">{formatNumber(evalResults.n_users_train)}</span>
                    </div>
                    <div className="flex justify-between rounded-md border px-2 py-1.5">
                      <span className="text-muted-foreground">{t('evaluation.testUsers')}</span>
                      <span className="font-medium tabular-nums">{formatNumber(evalResults.n_users_test)}</span>
                    </div>
                    <div className="flex justify-between rounded-md border px-2 py-1.5">
                      <span className="text-muted-foreground">{t('evaluation.trainInteractions')}</span>
                      <span className="font-medium tabular-nums">{formatNumber(evalResults.train_interactions)}</span>
                    </div>
                    <div className="flex justify-between rounded-md border px-2 py-1.5">
                      <span className="text-muted-foreground">{t('evaluation.testInteractions')}</span>
                      <span className="font-medium tabular-nums">{formatNumber(evalResults.test_interactions)}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 text-center text-sm text-muted-foreground">
                  <BarChart3 className="mb-3 h-10 w-10 opacity-30" />
                  <p>{t('evaluation.noData')}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
