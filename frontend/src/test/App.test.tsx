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
  counts: { confirmed: 1, unclear: 2, missing: 8, total_findings: 11 },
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
    vague_terms: [],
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
    {
      id: 'table_reservations',
      name: 'Table Reservations',
      category: 'Booking & Appointment Features',
      category_code: 'H',
      completeness_domain: 'core_features',
      description: 'Online table time-slot booking.',
      why_useful: 'Reduces phone booking load.',
      real_world_example: 'Party size & slot selector.',
      level: 'intermediate',
      project_types: ['website'],
      priority: 'recommended',
      complexity: 'medium',
      effort_days: 4,
      dependencies: [],
      related_features: [],
      recommended_next: [],
      incompatible_with: [],
      technical_tags: ['booking'],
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
      suggested_advanced_ids: ['table_reservations'],
      target_audience: 'Diners',
      default_user_roles: ['Customer', 'Manager'],
      requires_payment: true,
      requires_notifications: true,
    },
  ],
};

describe('BriefReady Frontend App', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/v1/health')) {
        return new Response(
          JSON.stringify({
            status: 'ok',
            app_name: 'BriefReady API',
            version: '1.0.0',
            schema_version: '1.0',
            ai_configured: false,
            ai_provider: 'none',
            vague_dict_version: '1.0.0',
            checklist_version: '1.0.0',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/api/v1/features/catalog')) {
        return new Response(JSON.stringify(MOCK_CATALOG), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/api/v1/features/recommend')) {
        const body = JSON.parse(String(init?.body || '{}'));
        const selected: string[] = body.selected_feature_ids || [];
        const hasOrdering = selected.includes('online_ordering');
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
            missing_dependencies:
              hasOrdering && !hasPayment
                ? [
                    {
                      feature_id: 'payment_gateway',
                      feature_name: 'Payment Gateway Integration',
                      required_by_id: 'online_ordering',
                      required_by_name: 'Online Ordering',
                      reason: 'Online Ordering requires Payment Gateway Integration.',
                    },
                  ]
                : [],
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
          { status: 200, headers: { 'Content-Type': 'application/json' } },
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
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/api/v1/discovery/report')) {
        return new Response(
          JSON.stringify({
            report: {
              banner: 'DRAFT — REVIEW BEFORE SHARING',
              project_type_label: 'Restaurant Website',
              sections: [
                { key: 'project_overview', title: 'Project Overview', items: ['Restaurant website scope confirmed.'], summary: 'Confirmed summary.', status_tag: 'confirmed_only', user_edited: false },
                { key: 'estimated_timeline', title: 'Estimated Timeline', items: ['2–3 weeks indicative delivery'], summary: 'Estimated timeline.', status_tag: 'mixed', user_edited: false },
              ],
            },
            completeness: MOCK_ANALYSIS.discovery!.completeness,
            scope_estimation: MOCK_ANALYSIS.discovery!.scope_estimation,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/api/v1/analyze')) {
        return new Response(JSON.stringify(MOCK_ANALYSIS), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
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
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 404 });
    });
  });

  it('navigates Dashboard -> New Project -> Requirement Analysis, renders Evidence highlights, Questions, and 10-section Brief', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Dashboard welcome & sidebar items visible
    expect(
      screen.getByRole('heading', { name: /Turn unclear client requests into structured project briefs/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Feature Library/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Saved Requirements/i })).toBeInTheDocument();

    // Create New Project flow
    await user.click(screen.getAllByRole('button', { name: /Create New Project/i })[0]);
    await user.click(screen.getByRole('button', { name: 'Restaurant Website' }));
    const textarea = screen.getByLabelText(/Client Request Message/i) as HTMLTextAreaElement;
    expect(textarea.value).toBe('Build a modern website for my restaurant quickly.');

    await user.click(screen.getByRole('button', { name: /Analyse Request/i }));

    await waitFor(() => {
      expect(
        screen.getAllByText('Rule-only analysis — AI extraction unavailable.').length,
      ).toBeGreaterThanOrEqual(1);
    });

    // Evidence highlighting tab renders marked exact spans
    await user.click(screen.getByRole('tab', { name: /Evidence Highlighter/i }));
    const highlightedRegion = screen.getByLabelText('Highlighted client request text');
    expect(within(highlightedRegion).getByText('website for my restaurant').tagName).toBe('MARK');
    expect(within(highlightedRegion).getByText('modern').tagName).toBe('MARK');

    // Client questions editing works and preserves edit badge
    await user.click(screen.getByRole('tab', { name: /Client Questions/i }));
    expect(screen.getByText('What is your expected delivery date?')).toBeInTheDocument();
    const editButtons = screen.getAllByRole('button', { name: 'Edit question' });
    await user.click(editButtons[0]);
    const qInput = screen.getByLabelText('Edit clarification question');
    await user.clear(qInput);
    await user.type(qInput, 'What exact date do you need the restaurant website live?');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(
      screen.getByText('What exact date do you need the restaurant website live?'),
    ).toBeInTheDocument();

    // Project brief displays DRAFT banner & all 10 sections
    await user.click(screen.getByRole('tab', { name: 'Project Brief' }));
    expect(screen.getByText('DRAFT — REVIEW BEFORE SHARING')).toBeInTheDocument();
    expect(screen.getByText('1. Project Overview')).toBeInTheDocument();
    expect(screen.getByText('10. Acceptance Criteria')).toBeInTheDocument();
  });

  it('preserves user-edited brief sections when a requirement status is changed', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Quick-launch sample right from Dashboard
    await user.click(screen.getByRole('button', { name: /Restaurant Website/i }));

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: 'Project Brief' })).toBeInTheDocument();
    });

    // Edit Timeline section manually in Brief tab
    await user.click(screen.getByRole('tab', { name: 'Project Brief' }));
    await user.click(screen.getByRole('button', { name: 'Edit section Timeline' }));
    const briefEditor = screen.getByLabelText('Edit Timeline');
    await user.clear(briefEditor);
    await user.type(briefEditor, 'Client confirmed target launch on 2027-01-15 during call.');
    await user.click(screen.getByRole('button', { name: 'Save Section' }));

    // Now change status of a finding in Requirements tab
    await user.click(screen.getByRole('tab', { name: /Requirements/i }));
    const statusSelect = screen.getByLabelText(/Change classification for Unclear design/i);
    await user.selectOptions(statusSelect, 'confirmed');

    // Return to Project Brief and verify manual Timeline edit was NOT overwritten
    await user.click(screen.getByRole('tab', { name: 'Project Brief' }));
    expect(
      screen.getByText('Client confirmed target launch on 2027-01-15 during call.'),
    ).toBeInTheDocument();
  });

  it('supports interactive option selection, custom answers, progress updates, and final brief generation', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Restaurant Website/i }));

    await waitFor(() => {
      expect(screen.getByText('Requirements Clarification: 1/4 Completed')).toBeInTheDocument();
    });

    // Jump via Answer Questions CTA
    await user.click(screen.getByRole('button', { name: /Answer Questions \(/i }));

    // Clicking Save Answer without selecting an option shows validation message
    const saveButtons = screen.getAllByRole('button', { name: 'Save Answer' });
    await user.click(saveButtons[0]);
    expect(screen.getByRole('alert')).toHaveTextContent(/Please select at least one option/i);

    // Select a timeline option and save
    await user.click(screen.getByLabelText('2 Weeks'));
    await user.click(screen.getAllByRole('button', { name: 'Save Answer' })[0]);

    expect(screen.getByText('Requirements Clarification: 2/4 Completed')).toBeInTheDocument();

    // Multi-select + custom Other answer on design question
    await user.click(screen.getByLabelText('Minimal design'));
    const otherCheckboxes = screen.getAllByLabelText('Other (custom preference)');
    await user.click(otherCheckboxes[0]);
    const customInput = screen.getByLabelText(/Custom answer for Unclear design/i);
    await user.type(customInput, 'Warm earth tones');
    await user.click(screen.getAllByRole('button', { name: 'Save Answer' })[0]);

    expect(screen.getByText('Requirements Clarification: 3/4 Completed')).toBeInTheDocument();

    // Reopen works
    const reopenButtons = screen.getAllByRole('button', { name: 'Reopen' });
    await user.click(reopenButtons[1]);
    expect(screen.getByText('Requirements Clarification: 2/4 Completed')).toBeInTheDocument();

    // Generate Final Project Brief reflects saved answer
    await user.click(
      screen.getAllByRole('button', { name: /Generate Final Project Brief/i })[0],
    );

    await waitFor(() => {
      expect(screen.getByText(/2\. Project Timeline/i)).toBeInTheDocument();
      expect(screen.getByText(/2 Weeks/i)).toBeInTheDocument();
    });
  });

  it('supports 3-pane Feature Library with 12 categories, Add Custom Feature modal, Project Summary tables, Save to My Projects, 19-section Report, and Settings', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Quick launch project
    await user.click(screen.getByRole('button', { name: /Restaurant Website/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Explore Feature Library/i })).toBeInTheDocument();
    });

    // Open 3-pane Feature Library
    await user.click(screen.getByRole('button', { name: /Explore Feature Library/i }));

    await waitFor(() => {
      expect(screen.getByText(/45% Complete/i)).toBeInTheDocument();
    });

    // Verify 12 sidebar categories exist
    expect(screen.getByRole('button', { name: /Authentication/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Payments/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /AI & Automation/i })).toBeInTheDocument();

    // Click Add Feature inside Smart Next-Level Recommendations
    await user.click(screen.getAllByRole('button', { name: 'Add Feature' })[0]);

    await waitFor(() => {
      expect(screen.getAllByText('Stripe Integration').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/75% Complete/i)).toBeInTheDocument();
    });

    // Open Add Custom Feature modal and save custom capability with category selection
    await user.click(screen.getByRole('button', { name: /Add Custom Feature/i }));
    const modal = screen.getByRole('dialog', { name: /Add Custom Feature/i });
    await user.type(within(modal).getByLabelText(/Feature Name/i), 'Loyalty QR Coupon Scanner');
    await user.selectOptions(within(modal).getByLabelText(/Category/i), 'Payments');
    await user.type(
      within(modal).getByLabelText(/Feature Description/i),
      'Allow guests to scan QR table coupons during checkout.',
    );
    await user.click(within(modal).getByRole('button', { name: /Save Custom Feature/i }));

    await waitFor(() => {
      expect(screen.getByText('Loyalty QR Coupon Scanner')).toBeInTheDocument();
    });

    // Continue from Right Sidebar -> Saved Requirements (Project Summary Page)
    await user.click(screen.getByRole('button', { name: /Continue/i }));

    expect(screen.getByText(/Selected Features \(3\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Missing Requirements/i)).toBeInTheDocument();
    expect(screen.getByText(/\$3,500 – \$4,900 USD/i)).toBeInTheDocument();

    // Save Project -> verify appears inside My Projects table
    await user.click(screen.getByRole('button', { name: /Save Project/i }));
    await user.click(screen.getByRole('button', { name: /My Projects/i }));
    expect(screen.getAllByText('Restaurant Website').length).toBeGreaterThanOrEqual(1);

    // Return to Saved Requirements and generate 19-section report
    await user.click(screen.getByRole('button', { name: /Saved Requirements/i }));
    await user.click(screen.getByRole('button', { name: 'Generate Report' }));

    await waitFor(() => {
      expect(screen.getByText(/Restaurant website scope confirmed\./i)).toBeInTheDocument();
    });

    // Verify Settings page renders Verification Engine Status
    await user.click(screen.getByRole('button', { name: /Settings/i }));
    expect(screen.getByText(/Verification Engine Status/i)).toBeInTheDocument();
    expect(screen.getByText(/Connected \(Stateless\)/i)).toBeInTheDocument();
  });
});
