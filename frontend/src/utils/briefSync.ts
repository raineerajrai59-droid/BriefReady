import {
  AnalyzeResponse,
  BriefSection,
  ClarificationQuestion,
  DeliverableItem,
  FindingItem,
  ProjectBrief,
} from '../types/analysis';

export interface ClarificationStats {
  totalRequirements: number;
  confirmedRequirements: number;
  totalQuestions: number;
  answeredQuestions: number;
  notDecidedQuestions: number;
  remainingQuestions: number;
  completedCount: number;
  completionTotal: number;
  percentComplete: number;
}

export function getClarificationStats(analysis: AnalyzeResponse): ClarificationStats {
  const totalRequirements = analysis.findings.length;
  const confirmedRequirements = analysis.findings.filter((f) => f.status === 'confirmed').length;
  const totalQuestions = analysis.questions.length;
  const answeredQuestions = analysis.questions.filter((q) => q.answer_status === 'answered').length;
  const notDecidedQuestions = analysis.questions.filter(
    (q) => q.answer_status === 'not_decided',
  ).length;
  const remainingQuestions = analysis.questions.filter(
    (q) => q.answer_status !== 'answered',
  ).length;
  const completedCount = confirmedRequirements + answeredQuestions;
  const completionTotal = Math.max(totalRequirements, confirmedRequirements + totalQuestions);
  const percentComplete =
    completionTotal > 0 ? Math.round((completedCount / completionTotal) * 100) : 100;

  return {
    totalRequirements,
    confirmedRequirements,
    totalQuestions,
    answeredQuestions,
    notDecidedQuestions,
    remainingQuestions,
    completedCount,
    completionTotal,
    percentComplete,
  };
}

export function formatQuestionAnswerSummary(q: ClarificationQuestion): string | null {
  if (q.answer_status !== 'answered') return null;
  const parts = q.selected_options.filter((s) => s.trim().length > 0);
  if (q.custom_answer.trim()) {
    parts.push(`Other: ${q.custom_answer.trim()}`);
  }
  return parts.length > 0 ? parts.join(', ') : null;
}

export function computeCounts(findings: FindingItem[]) {
  const confirmed = findings.filter((f) => f.status === 'confirmed').length;
  const unclear = findings.filter((f) => f.status === 'unclear').length;
  const missing = findings.filter((f) => f.status === 'missing').length;
  return {
    confirmed,
    unclear,
    missing,
    total_findings: findings.length,
  };
}

function sectionForFinding(f: FindingItem): string {
  if (f.brief_section) return f.brief_section;
  const map: Record<string, string> = {
    purpose: 'Project Overview',
    scope: 'Confirmed Scope',
    deliverable: 'Confirmed Deliverables',
    feature: 'Features',
    integration: 'Features',
    design: 'Design Direction',
    timeline: 'Timeline',
    responsibility: 'Responsibilities',
    decision: 'Open Decisions',
    acceptance: 'Acceptance Criteria',
    constraint: 'Confirmed Scope',
  };
  return map[f.category] || 'Confirmed Scope';
}

function formatFindingLine(f: FindingItem): string {
  const editTag = f.user_edited ? ' [User-edited]' : '';
  if (f.status === 'confirmed') {
    const evText = f.evidence ? `Evidence: "${f.source_phrase}"` : `User-confirmed: "${f.source_phrase}"`;
    return `${f.title} (${evText})${editTag}`;
  }
  if (f.status === 'unclear') {
    return `${f.title} ("${f.source_phrase}") — To be clarified.${editTag}`;
  }
  return `${f.title} — To be confirmed.${editTag}`;
}

/**
 * Re-sync derived brief sections and deliverables when findings change,
 * strictly preserving any section or deliverable already marked `user_edited`.
 */
export function syncDerivedOutputs(
  findings: FindingItem[],
  currentBrief: ProjectBrief,
  currentDeliverables: DeliverableItem[],
  projectTypeReason: string,
): { brief: ProjectBrief; deliverables: DeliverableItem[] } {
  const findingById = new Map(findings.map((f) => [f.id, f]));

  const updatedDeliverables = currentDeliverables.map((d) => {
    if (d.user_edited || !d.source_finding_id) return d;
    const f = findingById.get(d.source_finding_id);
    if (!f) return d;
    if (f.status === 'confirmed') {
      return {
        ...d,
        group: 'confirmed' as const,
        status: 'confirmed' as const,
        description: `Confirmed from verified phrase: "${f.source_phrase}"`,
      };
    }
    return {
      ...d,
      group: 'unresolved' as const,
      status: 'unresolved' as const,
      description:
        f.status === 'unclear'
          ? `To be clarified — based on "${f.source_phrase}".`
          : 'To be confirmed — not specified in the original request.',
    };
  });

  const updatedSections: BriefSection[] = currentBrief.sections.map((section) => {
    if (section.user_edited) return section;

    if (section.key === 'project_type') {
      return {
        ...section,
        items: [`${currentBrief.project_type_label} — ${projectTypeReason}`],
      };
    }

    if (section.key === 'confirmed_deliverables') {
      const confirmedDel = updatedDeliverables.filter((d) => d.group === 'confirmed');
      const unresolvedDel = updatedDeliverables.filter((d) => d.group === 'unresolved');
      const items = [
        ...confirmedDel.map((d) => `${d.name} — ${d.description}`),
        ...unresolvedDel.map((d) => {
          const tag = d.description.toLowerCase().includes('clarified')
            ? 'To be clarified.'
            : 'To be confirmed.';
          return `${d.name} — ${tag}`;
        }),
      ];
      return {
        ...section,
        items: items.length
          ? items
          : ['No confirmed items verified yet — clarify open questions before committing scope.'],
        status_tag: items.length ? deriveStatusTag(items) : 'to_be_confirmed',
        summary: items.length ? `${items.length} item(s) documented.` : 'To be confirmed.',
      };
    }

    if (section.key === 'open_decisions') {
      const openItems = findings
        .filter((f) => f.status !== 'confirmed' && sectionForFinding(f) === 'Open Decisions')
        .map(formatFindingLine);
      const fallbackOpen =
        openItems.length > 0
          ? openItems
          : findings.filter((f) => f.status !== 'confirmed').map(formatFindingLine);
      return {
        ...section,
        items: fallbackOpen.length ? fallbackOpen : ['No open decisions remaining.'],
        status_tag: fallbackOpen.length ? deriveStatusTag(fallbackOpen) : 'confirmed_only',
        summary: `${fallbackOpen.length} item(s) documented.`,
      };
    }

    const matched = findings
      .filter((f) => sectionForFinding(f) === section.title)
      .map(formatFindingLine);

    if (matched.length === 0) {
      const defaultMsg =
        section.key === 'confirmed_scope'
          ? 'No confirmed items verified yet — clarify open questions before committing scope.'
          : section.key === 'design_direction' || section.key === 'timeline'
            ? 'To be clarified.'
            : 'To be confirmed.';
      return {
        ...section,
        items: [defaultMsg],
        status_tag: defaultMsg === 'To be clarified.' ? 'to_be_clarified' : 'to_be_confirmed',
        summary: defaultMsg,
      };
    }

    return {
      ...section,
      items: matched,
      status_tag: deriveStatusTag(matched),
      summary: `${matched.length} item(s) documented.`,
    };
  });

  return {
    brief: { ...currentBrief, sections: updatedSections },
    deliverables: updatedDeliverables,
  };
}

function deriveStatusTag(items: string[]): BriefSection['status_tag'] {
  const hasConfirmed = items.some(
    (it) => !it.includes('To be clarified.') && !it.includes('To be confirmed.'),
  );
  const hasUnclear = items.some((it) => it.includes('To be clarified.'));
  const hasMissing = items.some((it) => it.includes('To be confirmed.'));
  if (hasConfirmed && !hasUnclear && !hasMissing) return 'confirmed_only';
  if (hasUnclear && !hasConfirmed && !hasMissing) return 'to_be_clarified';
  if (hasMissing && !hasConfirmed && !hasUnclear) return 'to_be_confirmed';
  return 'mixed';
}

export function formatBriefAsText(brief: ProjectBrief): string {
  const lines: string[] = [
    'BRIEFREADY — PROJECT BRIEF',
    brief.banner,
    `Project Type: ${brief.project_type_label}`,
    '',
  ];
  brief.sections.forEach((sec, idx) => {
    lines.push(`${idx + 1}. ${sec.title.toUpperCase()}`);
    sec.items.forEach((item) => {
      lines.push(`  - ${item}`);
    });
    lines.push('');
  });
  return lines.join('\n').trim();
}

export function formatQuestionsAsText(questions: ClarificationQuestion[]): string {
  if (questions.length === 0) return 'No clarification questions remaining.';
  const lines = ['Clarification Questions & Decisions:', ''];
  questions.forEach((q, i) => {
    const ans = formatQuestionAnswerSummary(q);
    const suffix = ans
      ? ` -> Answer: ${ans}`
      : q.answer_status === 'not_decided'
        ? ' -> Not decided yet (To be confirmed)'
        : ' -> Unanswered (To be confirmed)';
    lines.push(`${i + 1}. [${q.priority}] ${q.question} (Topic: ${q.related_topic})${suffix}`);
  });
  return lines.join('\n');
}
