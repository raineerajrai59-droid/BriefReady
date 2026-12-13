import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { AnalyzeResponse } from '../types/analysis';

const MOCK_ANALYSIS: AnalyzeResponse = {
  request_text: 'Build a modern website for my restaurant quickly.',
  project_type: 'website',
  project_type_confidence: 'high',
  project_type_reason: 'Detected from explicit signals in request (website, restaurant).',
  counts: { confirmed: 1, unclear: 2, missing: 1, total_findings: 4 },
  findings: [
    {
      id: 'f-1',
      title: 'Website purpose & domain',
      category: 'purpose',
      status: 'confirmed',
      priority: 'HIGH',
      source_phrase: 'website for my restaurant',
      evidence: {
        phrase: 'website for my restaurant',
        start_char: 15,
        end_char: 40,
        verified_by_code: true,
      },
      explanation: 'Confirmed via exact backend-verified phrase.',
      vague_terms_detected: [],
      checklist_slot_id: 'website_purpose',
      brief_section: 'Project Overview',
      origin: 'rule_detected',
      question_id: null,
      user_edited: false,
      parent_id: null,
      depends_on: [],
      related_finding_ids: ['f-2', 'f-3', 'f-4'],
      source_type: 'explicit_evidence',
      reasoning: 'Verified directly from exact phrase "website for my restaurant" at chars 15-40.',
    },
    {
      id: 'f-2',
      title: "Unclear design: 'modern'",
      category: 'design',
      status: 'unclear',
      priority: 'MEDIUM',
      source_phrase: 'modern',
      evidence: {
        phrase: 'modern',
        start_char: 8,
        end_char: 14,
        verified_by_code: true,
      },
      explanation: "Subjective wording 'modern' needs reference sites.",
      vague_terms_detected: ['modern'],
      checklist_slot_id: 'design_references',
      brief_section: 'Design Direction',
      origin: 'rule_detected',
      question_id: 'q-1',
      user_edited: false,
      parent_id: 'f-1',
      depends_on: [],
      related_finding_ids: ['f-1'],
      source_type: 'rule_detected',
      reasoning: 'Flagged by vague-term dictionary matching "modern" at chars 8-14.',
    },
    {
      id: 'f-3',
      title: "Unclear timeline: 'quickly'",
      category: 'timeline',
      status: 'unclear',
      priority: 'HIGH',
      source_phrase: 'quickly',
      evidence: {
        phrase: 'quickly',
        start_char: 41,
        end_char: 48,
        verified_by_code: true,
      },
      explanation: "Vague timeline 'quickly' lacks a target date.",
      vague_terms_detected: ['quickly'],
      checklist_slot_id: 'deadline',
      brief_section: 'Timeline',
      origin: 'rule_detected',
      question_id: 'q-2',
      user_edited: false,
      parent_id: 'f-1',
      depends_on: [],
      related_finding_ids: ['f-1', 'f-4'],
      source_type: 'rule_detected',
      reasoning: 'Flagged vague timeline expression "quickly" at chars 41-48.',
    },
    {
      id: 'f-4',
      title: 'Hosting',
      category: 'decision',
      status: 'missing',
      priority: 'MEDIUM',
      source_phrase: 'Not specified in the original request.',
      evidence: null,
      explanation: 'Missing Website decision: Hosting.',
      vague_terms_detected: [],
      checklist_slot_id: 'hosting',
      brief_section: 'Open Decisions',
      origin: 'checklist_gap',
      question_id: 'q-3',
      user_edited: false,
      parent_id: 'f-1',
      depends_on: ['f-3'],
      related_finding_ids: ['f-1', 'f-3'],
      source_type: 'checklist_inference',
      reasoning: 'Inferred from Website decision checklist (hosting) because no explicit info was present.',
    },
  ],
  questions: [
    {
      id: 'q-2',
      finding_id: 'f-3',
      priority: 'HIGH',
      question: 'What is your expected delivery date?',
      related_topic: "Unclear timeline: 'quickly'",
      status_context: 'unclear',
      why_needed: 'Timeline affects sprint schedule.',
      selection_mode: 'single',
      options: ['1 Week', '2 Weeks', '1 Month', 'Flexible Timeline'],
      allow_other: true,
      allow_not_decided: true,
      selected_options: [],
      custom_answer: '',
      not_decided: false,
      answer_status: 'unanswered',
      brief_category: 'timeline',
      source_evidence_phrase: 'quickly',
      user_edited: false,
    },
    {
      id: 'q-1',
      finding_id: 'f-2',
      priority: 'MEDIUM',
      question: 'Can you share two or three websites that represent your preferred design?',
      related_topic: "Unclear design: 'modern'",
      status_context: 'unclear',
      why_needed: 'Aligns aesthetic expectations.',
      selection_mode: 'multiple',
      options: ['Minimal design', 'Professional business design', 'Reference website available'],
      allow_other: true,
      allow_not_decided: true,
      selected_options: [],
      custom_answer: '',
      not_decided: false,
      answer_status: 'unanswered',
      brief_category: 'design_preferences',
      source_evidence_phrase: 'modern',
      user_edited: false,
    },
    {
      id: 'q-3',
      finding_id: 'f-4',
      priority: 'MEDIUM',
      question: 'Do you have a preferred hosting provider?',
      related_topic: 'Hosting',
      status_context: 'missing',
      why_needed: 'Determines deployment setup.',
      selection_mode: 'single',
      options: ['Client already has hosting', 'Recommend cloud hosting'],
      allow_other: true,
      allow_not_decided: true,
      selected_options: [],
      custom_answer: '',
      not_decided: false,
      answer_status: 'unanswered',
      brief_category: 'technical_requirements',
      source_evidence_phrase: null,
      user_edited: false,
    },
  ],
  brief: {
    banner: 'DRAFT — REVIEW BEFORE SHARING',
    project_type_label: 'Website',
    sections: [
      { key: 'project_overview', title: 'Project Overview', items: ['Website purpose & domain (Evidence: "website for my restaurant")'], summary: '1 item(s)', status_tag: 'confirmed_only', user_edited: false },
      { key: 'project_type', title: 'Project Type', items: ['Website'], summary: 'Website', status_tag: 'confirmed_only', user_edited: false },
      { key: 'confirmed_scope', title: 'Confirmed Scope', items: ['To be confirmed.'], summary: 'To be confirmed.', status_tag: 'to_be_confirmed', user_edited: false },
      { key: 'confirmed_deliverables', title: 'Confirmed Deliverables', items: ['Website purpose & domain'], summary: '1 item(s)', status_tag: 'confirmed_only', user_edited: false },
      { key: 'features', title: 'Features', items: ['To be confirmed.'], summary: 'To be confirmed.', status_tag: 'to_be_confirmed', user_edited: false },
      { key: 'design_direction', title: 'Design Direction', items: ["Unclear design: 'modern' (\"modern\") — To be clarified."], summary: '1 item(s)', status_tag: 'to_be_clarified', user_edited: false },
      { key: 'timeline', title: 'Timeline', items: ["Unclear timeline: 'quickly' (\"quickly\") — To be clarified."], summary: '1 item(s)', status_tag: 'to_be_clarified', user_edited: false },
      { key: 'responsibilities', title: 'Responsibilities', items: ['To be confirmed.'], summary: 'To be confirmed.', status_tag: 'to_be_confirmed', user_edited: false },
      { key: 'open_decisions', title: 'Open Decisions', items: ['Hosting — To be confirmed.'], summary: '1 item(s)', status_tag: 'to_be_confirmed', user_edited: false },
      { key: 'acceptance_criteria', title: 'Acceptance Criteria', items: ['To be confirmed.'], summary: 'To be confirmed.', status_tag: 'to_be_confirmed', user_edited: false },
    ],
  },
  deliverables: [
    {
      id: 'del-1',
      name: 'Restaurant Website',
      description: 'Confirmed from verified client phrase: "website for my restaurant"',
      group: 'confirmed',
      status: 'confirmed',
      source_finding_id: 'f-1',
      completed: false,
      notes: '',
      user_edited: false,
    },
    {
      id: 'del-2',
      name: 'Timeline Clarification',
      description: 'To be clarified — based on "quickly".',
      group: 'unresolved',
      status: 'unresolved',
      source_finding_id: 'f-3',
      completed: false,
      notes: '',
      user_edited: false,
    },
    {
      id: 'del-3',
      name: 'Post-launch analytics & SEO check',
      description: 'Optional suggestion.',
      group: 'optional_suggestion',
      status: 'optional',
      source_finding_id: null,
      completed: false,
      notes: '',
      user_edited: false,
    },
  ],
  rule_scan: {
    vague_terms: [
      {
        term: 'modern',
        category: 'design',
        priority: 'MEDIUM',
        start_char: 8,
        end_char: 14,
        reason: 'Subjective design preference',
        question: 'Can you share reference websites?',
      },
    ],
    dates_detected: [],
    numbers_detected: [],
    technologies_detected: [],
    integrations_detected: [],
    explicit_features_detected: [],
    prompt_injection_flagged: false,
    prompt_injection_signals: [],
  },
  meta: {
    schema_version: '1.0',
    mode: 'rules_only',
    notice: 'Rule-only analysis — AI extraction unavailable.',
    fallback_reason: 'no_api_key',
    vague_dict_version: '1.0.0',
    checklist_version: '1.0.0',
    ai_provider: 'none',
    prompt_injection_flagged: false,
    rejected_candidates_count: 0,
    processing_ms: 4,
  },
  discovery: {
    archetype_id: 'restaurant_website',
    archetype_label: 'Restaurant Website',
    archetype_description: 'Restaurant brand website with digital menu, reservations, and online ordering.',
    client_objective: 'Launch a restaurant website.',
    target_audience: 'Diners & local customers',
    default_user_roles: ['Customer', 'Restaurant Manager'],
    detected_feature_ids: ['business_website'],
    missing_feature_ids: ['online_ordering', 'payment_gateway'],
    suggested_advanced_ids: ['table_reservations'],
    recommended_next: [
      {
        feature_id: 'payment_gateway',
        feature_name: 'Payment Gateway Integration',
        category: 'E-Commerce Features',
        priority: 'required',
        level: 'basic',
        depth: 1,
        source_feature_id: 'business_website',
        source_feature_name: 'Business Website',
        reason: 'Accept online table deposits and food payments.',
        dependencies: [],
        complexity: 'medium',
      },
    ],
    completeness: {
      overall_percent: 45,
      breakdown: [
        { key: 'core_features', label: 'Core Features', percent: 60, covered: 1, target: 2, applicable: true, missing_items: ['Online Ordering'] },
        { key: 'user_management', label: 'User Management', percent: 40, covered: 1, target: 2, applicable: true, missing_items: ['Authentication'] },
        { key: 'payment_system', label: 'Payment System', percent: 0, covered: 0, target: 1, applicable: true, missing_items: ['Payment Gateway'] },
        { key: 'security', label: 'Security', percent: 50, covered: 1, target: 2, applicable: true, missing_items: [] },
        { key: 'notifications', label: 'Notifications', percent: 50, covered: 1, target: 2, applicable: true, missing_items: [] },
        { key: 'admin_management', label: 'Admin Management', percent: 40, covered: 1, target: 2, applicable: true, missing_items: [] },
      ],
      critical_missing: ['Payment Gateway'],
    },
    scope_estimation: {
      project_archetype: 'Restaurant Website',
      selected_count: 1,
      mandatory_features: ['Business Website'],
      recommended_features: [],
      optional_features: [],
      custom_features: [],
      technical_dependencies: [],
      suggested_tech_stack: ['React + Vite', 'FastAPI'],
      frontend_requirements: ['Responsive Menu UI'],
      backend_requirements: ['REST API'],
      database_requirements: ['PostgreSQL'],
      api_requirements: ['/api/v1/menu'],
      third_party_integrations: [],
      security_requirements: ['HTTPS / TLS'],
      complexity_tier: 'Medium',
      estimated_days_range: '10–14 working days',
      estimated_timeline: '2–3 weeks',
      indicative_estimate_usd: '$3,500 – $4,900 USD (indicative only)',
    },
  },
};

const MOCK_CATALOG = {
  version: '1.0.0',
  categories: [
    { code: 'A', name: 'Website Development' },
    { code: 'D', name: 'E-Commerce Features' },
  ],
  features: [
    {
      id: 'business_website',
      name: 'Business Website',
      category: 'Website Development',
      category_code: 'A',
      completeness_domain: 'core_features',
      description: 'Core responsive website pages.',
      why_useful: 'Establishes brand presence.',
      real_world_example: 'Restaurant homepage & menu.',
      level: 'basic',
      project_types: ['website'],
      priority: 'required',
      complexity: 'low',
      effort_days: 4,
      dependencies: [],
      related_features: [],
      recommended_next: [{ feature_id: 'payment_gateway', reason: 'Collect online payments.' }],
      incompatible_with: [],
      technical_tags: ['react'],
    },
    {
      id: 'online_ordering',
      name: 'Online Ordering',
      category: 'E-Commerce Features',
      category_code: 'D',
      completeness_domain: 'core_features',
      description: 'Direct meal ordering workflow.',
      why_useful: 'Captures direct revenue.',
      real_world_example: 'Pickup & delivery checkout.',
      level: 'intermediate',
      project_types: ['website', 'ecommerce'],
      priority: 'required',
      complexity: 'medium',
      effort_days: 6,
      dependencies: ['payment_gateway'],
      related_features: [],
      recommended_next: [],
      incompatible_with: [],
      technical_tags: ['orders'],
    },
    {
      id: 'payment_gateway',
      name: 'Payment Gateway Integration',
      category: 'E-Commerce Features',
      category_code: 'D',
      completeness_domain: 'payment_system',
      description: 'Accept online card & UPI payments.',
      why_useful: 'Enables digital checkout.',
      real_world_example: 'Stripe & Razorpay checkout.',
      level: 'basic',
      project_types: ['ecommerce', 'website'],
      priority: 'required',
      complexity: 'medium',
      effort_days: 5,
      dependencies: [],
      related_features: [],
      recommended_next: [{ feature_id: 'stripe_integration', reason: 'Global card processing.' }],
      incompatible_with: [],
      technical_tags: ['stripe'],
    },
    {
      id: 'stripe_integration',
      name: 'Stripe Integration',
      category: 'E-Commerce Features',
      category_code: 'D',
      completeness_domain: 'payment_system',
      description: 'Card checkout and webhooks via Stripe.',
      why_useful: 'Fast international payment onboarding.',
      real_world_example: 'Saved cards & refunds.',
      level: 'intermediate',
      project_types: ['ecommerce', 'website'],
      priority: 'recommended',
      complexity: 'low',
      effort_days: 3,
      dependencies: ['payment_gateway'],
      related_features: [],
      recommended_next: [],
      incompatible_with: [],
      technical_tags: ['stripe'],
    },
  ],
  archetypes: [
    {
      id: 'restaurant_website',
      label: 'Restaurant Website',
      core_project_type: 'website',
      domain_context: 'restaurant',
      description: 'Restaurant site with menu, ordering, and reservations.',
      core_feature_ids: ['business_website'],
      missing_essential_ids: ['online_ordering', 'payment_gateway'],
      suggested_advanced_ids: [],
      target_audience: 'Diners',
      default_user_roles: ['Customer', 'Manager'],
      requires_payment: true,
      requires_notifications: true,
    },
  ],
};

describe('BriefReady Enterprise Application', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();

    const cloudProjectsStore: Array<Record<string, unknown>> = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = (init?.method || 'GET').toUpperCase();

      if (url.includes('/api/v1/health')) {
        return new Response(
          JSON.stringify({
            status: 'ok',
            app_name: 'BriefReady API',
            version: '1.1.0',
            schema_version: '1.0',
            ai_configured: false,
            ai_provider: 'none',
            vague_dict_version: '1.1.0',
            checklist_version: '1.1.0',
            auth_enabled: true,
            smtp_configured: false,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      if (url.includes('/api/v1/auth/register')) {
        const body = JSON.parse(String(init?.body || '{}'));
        return new Response(
          JSON.stringify({
            access_token: 'tok-reg-123',
            token_type: 'bearer',
            expires_at: '2027-01-01T00:00:00Z',
            remember_me: true,
            user: {
              id: 'usr-1',
              full_name: body.full_name,
              email: body.email.toLowerCase(),
              created_at: '2026-12-13T00:00:00Z',
            },
            workspaces: [
              {
                id: 'ws-1',
                name: 'Personal Workspace',
                description: 'Default workspace',
                project_count: 0,
                created_at: '2026-12-13T00:00:00Z',
                updated_at: '2026-12-13T00:00:00Z',
              },
            ],
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        );
      }

      if (url.includes('/api/v1/auth/me')) {
        return new Response(
          JSON.stringify({
            user: {
              id: 'usr-1',
              full_name: 'Alex Morgan',
              email: 'alex@example.com',
              created_at: '2026-12-13T00:00:00Z',
            },
            workspaces: [
              {
                id: 'ws-1',
                name: 'Personal Workspace',
                description: 'Default workspace',
                project_count: cloudProjectsStore.length,
                created_at: '2026-12-13T00:00:00Z',
                updated_at: '2026-12-13T00:00:00Z',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      if (url.includes('/api/v1/auth/logout')) {
        return new Response(JSON.stringify({ status: 'signed_out' }), { status: 200 });
      }

      if (url.includes('/api/v1/projects') && method === 'GET') {
        return new Response(JSON.stringify(cloudProjectsStore), { status: 200 });
      }

      if (url.includes('/api/v1/projects') && method === 'POST') {
        const body = JSON.parse(String(init?.body || '{}'));
        const created = {
          id: `cloud-${cloudProjectsStore.length + 1}`,
          workspace_id: body.workspace_id || 'ws-1',
          ...body,
          version: 1,
          created_at: '2026-12-13T00:00:00Z',
          updated_at: '2026-12-13T00:00:00Z',
        };
        cloudProjectsStore.push(created);
        return new Response(JSON.stringify(created), { status: 201 });
      }

      if (url.includes('/api/v1/features/catalog')) {
        return new Response(JSON.stringify(MOCK_CATALOG), { status: 200 });
      }

      if (url.includes('/api/v1/features/recommend')) {
        const body = JSON.parse(String(init?.body || '{}'));
        const selected: string[] = body.selected_feature_ids || [];
        const hasPayment = selected.includes('payment_gateway');
        return new Response(
          JSON.stringify({
            recommendations: hasPayment
              ? [
                  {
                    feature_id: 'stripe_integration',
                    feature_name: 'Stripe Integration',
                    category: 'E-Commerce Features',
                    priority: 'recommended',
                    level: 'intermediate',
                    depth: 1,
                    source_feature_id: 'payment_gateway',
                    source_feature_name: 'Payment Gateway Integration',
                    reason: 'Recommended payment processor after adding Payment Gateway.',
                    dependencies: ['payment_gateway'],
                    complexity: 'low',
                  },
                ]
              : MOCK_ANALYSIS.discovery!.recommended_next,
            missing_dependencies: [],
            incompatibilities: [],
            completeness: {
              ...MOCK_ANALYSIS.discovery!.completeness,
              overall_percent: hasPayment ? 75 : 45,
            },
            scope_estimation: {
              ...MOCK_ANALYSIS.discovery!.scope_estimation,
              selected_count: selected.length + (body.custom_features?.length || 0),
            },
          }),
          { status: 200 },
        );
      }

      if (url.includes('/api/v1/features/custom-analyze')) {
        const body = JSON.parse(String(init?.body || '{}'));
        return new Response(
          JSON.stringify({
            id: 'custom-1',
            name: body.name,
            description: body.description,
            category: 'Custom Client Requirement',
            complexity: 'medium',
            inferred_dependencies: ['payment_gateway'],
            related_feature_ids: ['online_ordering'],
          }),
          { status: 200 },
        );
      }

      if (url.includes('/api/v1/discovery/report')) {
        return new Response(
          JSON.stringify({
            report: {
              banner: 'DRAFT — REVIEW BEFORE SHARING',
              project_type_label: 'Restaurant Website',
              sections: [
                {
                  key: 'project_overview',
                  title: 'Project Overview',
                  items: ['Restaurant website scope confirmed.'],
                  summary: 'Confirmed summary.',
                  status_tag: 'confirmed_only',
                  user_edited: false,
                },
              ],
            },
            completeness: MOCK_ANALYSIS.discovery!.completeness,
            scope_estimation: MOCK_ANALYSIS.discovery!.scope_estimation,
          }),
          { status: 200 },
        );
      }

      if (url.includes('/api/v1/analyze')) {
        return new Response(JSON.stringify(MOCK_ANALYSIS), { status: 200 });
      }

      if (url.includes('/api/v1/brief/generate')) {
        const body = JSON.parse(String(init?.body || '{}'));
        const answered = (body.questions || []).filter(
          (q: { answer_status: string }) => q.answer_status === 'answered',
        );
        return new Response(
          JSON.stringify({
            brief: {
              banner: 'DRAFT — REVIEW BEFORE SHARING',
              project_type_label: 'Website',
              sections: [
                {
                  key: 'project_overview',
                  title: 'Project Overview',
                  items: ['Project Type: Website'],
                  summary: '1 item(s)',
                  status_tag: 'confirmed_only',
                  user_edited: false,
                },
                {
                  key: 'project_timeline',
                  title: 'Project Timeline',
                  items: answered.map(
                    (q: { related_topic: string; selected_options: string[]; custom_answer: string }) =>
                      `${q.related_topic}: ${[...q.selected_options, q.custom_answer ? `Other: ${q.custom_answer}` : ''].filter(Boolean).join(', ')}`,
                  ),
                  summary: '1 item(s)',
                  status_tag: 'confirmed_only',
                  user_edited: false,
                },
              ],
            },
            deliverables: MOCK_ANALYSIS.deliverables,
            summary: {
              total_requirements: 4,
              confirmed_requirements: 1,
              answered_questions: answered.length,
              remaining_questions: 3 - answered.length,
            },
          }),
          { status: 200 },
        );
      }

      return new Response('{}', { status: 404 });
    });
  });

  it('offers equal Sign In / Create Account and Continue as Guest options, then supports full Guest analysis, Evidence highlighting, Questions, and Brief', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Both options appear clearly on initial welcome/auth screen
    expect(screen.getByRole('tab', { name: 'Sign In' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continue as Guest' })).toBeInTheDocument();

    // Guest enters immediately without registration
    await user.click(screen.getByRole('button', { name: 'Continue as Guest' }));

    expect(
      screen.getByRole('heading', { name: /Turn unclear client requests into structured project briefs/i }),
    ).toBeInTheDocument();

    // New sidebar destinations present
    const nav = screen.getByRole('navigation', { name: 'Workspace navigation' });
    expect(within(nav).getByRole('button', { name: /Workspaces/i })).toBeInTheDocument();
    expect(within(nav).getByRole('button', { name: /Traceability/i })).toBeInTheDocument();
    expect(within(nav).getByRole('button', { name: /Documents/i })).toBeInTheDocument();
    expect(within(nav).getByRole('button', { name: /Project History/i })).toBeInTheDocument();

    // Create New Project flow
    await user.click(screen.getAllByRole('button', { name: /Create New Project/i })[0]);
    await user.click(screen.getByRole('button', { name: 'Restaurant Website' }));
    await user.click(screen.getByRole('button', { name: /Analyse Request/i }));

    await waitFor(() => {
      expect(
        screen.getAllByText('Rule-only analysis — AI extraction unavailable.').length,
      ).toBeGreaterThanOrEqual(1);
    });

    // Evidence highlighting tab renders marked spans
    await user.click(screen.getByRole('tab', { name: /Evidence Highlighter/i }));
    const highlightedRegion = screen.getByLabelText('Highlighted client request text');
    expect(within(highlightedRegion).getByText('website for my restaurant').tagName).toBe('MARK');

    // Interactive questions & brief
    await user.click(screen.getByRole('tab', { name: /Client Questions/i }));
    expect(screen.getByText('What is your expected delivery date?')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Project Brief' }));
    expect(screen.getByText('DRAFT — REVIEW BEFORE SHARING')).toBeInTheDocument();
    expect(screen.getByText('1. Project Overview')).toBeInTheDocument();
  });

  it('supports 3-panel Requirement Graph Workspace, node selection, comments, structured list toggle, and preserves user-edited brief sections', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Continue as Guest' }));
    await user.click(screen.getByRole('button', { name: /Restaurant Website/i }));

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: 'Project Brief' })).toBeInTheDocument();
    });

    // Edit Timeline manually in Brief tab
    await user.click(screen.getByRole('tab', { name: 'Project Brief' }));
    await user.click(screen.getByRole('button', { name: 'Edit section Timeline' }));
    const briefEditor = screen.getByLabelText('Edit Timeline');
    await user.clear(briefEditor);
    await user.type(briefEditor, 'Client confirmed target launch on 2027-01-15 during call.');
    await user.click(screen.getByRole('button', { name: 'Save Section' }));

    // Open 3-panel Requirements & Graph workspace
    await user.click(screen.getByRole('tab', { name: /Requirements & Graph/i }));
    expect(screen.getByRole('region', { name: 'Interactive requirement relationship graph' })).toBeInTheDocument();

    // Select graph node & post comment in Right Detail Panel
    await user.click(screen.getByRole('button', { name: /Requirement node Unclear design/i }));
    const commentInput = screen.getByLabelText('Add requirement comment or note');
    await user.type(commentInput, 'Ask client for two competitor links.');
    await user.click(screen.getByRole('button', { name: 'Post comment' }));
    expect(screen.getByText('Ask client for two competitor links.')).toBeInTheDocument();

    // Change classification status in Detail Panel
    const statusSelect = screen.getByLabelText(/Change classification for Unclear design/i);
    await user.selectOptions(statusSelect, 'confirmed');

    // Toggle to Structured List View
    await user.click(screen.getByRole('button', { name: /Structured List View/i }));
    expect(screen.getByText(/Manual edits marked/i)).toBeInTheDocument();

    // Verify manual Timeline edit in Brief tab was NOT overwritten
    await user.click(screen.getByRole('tab', { name: 'Project Brief' }));
    expect(
      screen.getByText('Client confirmed target launch on 2027-01-15 during call.'),
    ).toBeInTheDocument();
  });

  it('supports Traceability matrix, Feature Library, Documents, Project History, and Help & Support', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Continue as Guest' }));
    await user.click(screen.getByRole('button', { name: /Restaurant Website/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Explore Feature Library/i })).toBeInTheDocument();
    });

    // Traceability view shows verified source spans and inferred gaps honestly
    await user.click(screen.getByRole('button', { name: /^Traceability$/i }));
    expect(screen.getByText('Requirement Traceability Matrix')).toBeInTheDocument();
    expect(screen.getByText(/Not explicitly stated — inferred checklist gap/i)).toBeInTheDocument();

    // Feature Library + Custom Feature + Continue to Documents
    await user.click(screen.getByRole('button', { name: /^Feature Library/i }));
    await waitFor(() => {
      expect(screen.getByText(/45% Complete/i)).toBeInTheDocument();
    });
    await user.click(screen.getAllByRole('button', { name: 'Add Feature' })[0]);
    await waitFor(() => {
      expect(screen.getAllByText('Stripe Integration').length).toBeGreaterThanOrEqual(1);
    });

    await user.click(screen.getByRole('button', { name: /Add Custom Feature/i }));
    const modal = screen.getByRole('dialog', { name: /Add Custom Feature/i });
    await user.type(within(modal).getByLabelText(/Feature Name/i), 'Loyalty QR Coupon Scanner');
    await user.type(within(modal).getByLabelText(/Feature Description/i), 'QR coupon discount scan.');
    await user.click(within(modal).getByRole('button', { name: /Save Custom Feature/i }));

    await user.click(screen.getByRole('button', { name: /Continue/i }));
    expect(screen.getByRole('button', { name: /Generate Report/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Save Project/i }));
    await user.click(screen.getByRole('button', { name: 'Generate Report' }));
    await waitFor(() => {
      expect(screen.getByText(/Restaurant website scope confirmed\./i)).toBeInTheDocument();
    });

    // Project History & Help & Support
    await user.click(screen.getByRole('button', { name: /Project History/i }));
    expect(screen.getAllByText('Restaurant Website').length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole('button', { name: /Help & Support/i }));
    expect(screen.getByText('BriefReady Help & Support')).toBeInTheDocument();
  });

  it('supports real account registration, authenticated workspace save, and sign out', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Register an account
    await user.click(screen.getByRole('tab', { name: 'Create Account' }));
    await user.type(screen.getByLabelText(/Full Name/i), 'Alex Morgan');
    await user.type(screen.getByLabelText(/Email Address/i), 'alex@example.com');
    await user.type(screen.getByLabelText(/^Password$/i), 'Password123');
    await user.type(screen.getByLabelText(/Confirm Password/i), 'Password123');
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Create Account' }));

    await waitFor(() => {
      expect(screen.getByText('Cloud Workspace Synced.')).toBeInTheDocument();
    });

    // Verify Sign Out returns cleanly to Welcome / Auth Screen
    await user.click(screen.getByRole('button', { name: 'Open account menu' }));
    await user.click(screen.getByRole('button', { name: 'Sign Out' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Continue as Guest' })).toBeInTheDocument();
    });
  });
});
