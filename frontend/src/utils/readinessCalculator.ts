import {
  AnalyzeResponse,
  CompletenessScore,
  FeatureDependencyAlert,
  FeatureIncompatibilityAlert,
  ReadinessInsights,
} from '../types/analysis';
import { ClarificationStats } from './briefSync';

export function computeReadinessInsights(params: {
  analysis: AnalyzeResponse | null;
  completeness: CompletenessScore | null;
  clarificationStats: ClarificationStats | null;
  missingDependencies: FeatureDependencyAlert[];
  incompatibilities: FeatureIncompatibilityAlert[];
}): ReadinessInsights {
  const { analysis, completeness, clarificationStats, missingDependencies, incompatibilities } = params;

  if (!analysis) {
    return {
      overallScore: 0,
      clarificationRatio: 0,
      architecturePercent: completeness?.overall_percent ?? 0,
      dependencyHealthPercent: 100,
      missingCount: 0,
      unresolvedQuestionsCount: 0,
      highPriorityOpenCount: 0,
      scopeRisks: [],
      dependencyWarnings: [],
      disclaimer:
        'Estimated score combining verified requirement clarity (50%), feature completeness (30%), and dependency health (20%). Indicative guidance only.',
    };
  }

  const clarificationRatio = clarificationStats ? clarificationStats.percentComplete : 0;
  const architecturePercent = completeness?.overall_percent ?? 0;

  const openHighQuestions = analysis.questions.filter(
    (q) => q.priority === 'HIGH' && q.answer_status !== 'answered',
  );
  const dependencyPenalty =
    openHighQuestions.length * 12 + missingDependencies.length * 10 + incompatibilities.length * 15;
  const dependencyHealthPercent = Math.max(0, 100 - dependencyPenalty);

  const weighted =
    clarificationRatio * 0.5 + architecturePercent * 0.3 + dependencyHealthPercent * 0.2;
  const overallScore = Math.max(0, Math.min(100, Math.round(weighted)));

  // Deterministic scope risks
  const scopeRisks: string[] = [];
  if (analysis.rule_scan.vague_terms.length > 0) {
    const terms = analysis.rule_scan.vague_terms
      .slice(0, 4)
      .map((v) => `"${v.term}"`)
      .join(', ');
    scopeRisks.push(
      `Subjective terms detected (${terms}) increase rework risk until measurable criteria are agreed.`,
    );
  }
  if (openHighQuestions.length > 0) {
    scopeRisks.push(
      `${openHighQuestions.length} HIGH-priority decision(s) (${openHighQuestions
        .slice(0, 2)
        .map((q) => q.related_topic)
        .join(', ')}) directly affect cost, timeline, or core scope.`,
    );
  }
  if (analysis.counts.missing > 0 && analysis.counts.confirmed <= 1) {
    scopeRisks.push(
      `Only ${analysis.counts.confirmed} requirement(s) backed by explicit evidence vs ${analysis.counts.missing} unconfirmed checklist decisions.`,
    );
  }
  if (analysis.meta.prompt_injection_flagged) {
    scopeRisks.push(
      'Instruction-like text detected inside pasted message — review carefully as passive client input.',
    );
  }
  if (incompatibilities.length > 0) {
    incompatibilities.forEach((inc) => scopeRisks.push(inc.reason));
  }

  // Deterministic dependency warnings (feature prerequisites + finding graph)
  const dependencyWarnings: string[] = [];
  missingDependencies.forEach((dep) => {
    dependencyWarnings.push(dep.reason);
  });

  const findingById = new Map(analysis.findings.map((f) => [f.id, f]));
  analysis.findings.forEach((f) => {
    (f.depends_on ?? []).forEach((depId) => {
      const target = findingById.get(depId);
      if (target && target.status !== 'confirmed' && f.status !== 'missing') {
        dependencyWarnings.push(
          `"${f.title}" depends on "${target.title}", which is currently ${target.status.toUpperCase()}.`,
        );
      }
    });
  });

  return {
    overallScore,
    clarificationRatio,
    architecturePercent,
    dependencyHealthPercent,
    missingCount: analysis.counts.missing,
    unresolvedQuestionsCount: clarificationStats?.remainingQuestions ?? 0,
    highPriorityOpenCount: openHighQuestions.length,
    scopeRisks: Array.from(new Set(scopeRisks)),
    dependencyWarnings: Array.from(new Set(dependencyWarnings)),
    disclaimer:
      'Transparent estimate computed as 50% requirement clarification + 30% architecture coverage + 20% dependency health. Not a guarantee of delivery outcome.',
  };
}
