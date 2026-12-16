import { Suspense, lazy, useEffect, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { ToastContainer } from './components/ToastContainer';
import { AuthScreen } from './features/auth/AuthScreen';
import { DashboardView } from './features/dashboard/DashboardView';
import { NewProjectView } from './features/projects/NewProjectView';
import { useAuth } from './hooks/useAuth';
import { MAX_CHARS, useBriefReadyWorkspace } from './hooks/useBriefReadyWorkspace';

const WorkspacesView = lazy(() =>
  import('./features/workspaces/WorkspacesView').then((m) => ({ default: m.WorkspacesView })),
);
const ProjectHistoryView = lazy(() =>
  import('./features/projects/ProjectHistoryView').then((m) => ({
    default: m.ProjectHistoryView,
  })),
);
const RequirementAnalysisView = lazy(() =>
  import('./features/analysis/RequirementAnalysisView').then((m) => ({
    default: m.RequirementAnalysisView,
  })),
);
const ClientQuestionsHubView = lazy(() =>
  import('./features/collaboration/ClientQuestionsHubView').then((m) => ({
    default: m.ClientQuestionsHubView,
  })),
);
const ClientReviewApprovalView = lazy(() =>
  import('./features/collaboration/ClientReviewApprovalView').then((m) => ({
    default: m.ClientReviewApprovalView,
  })),
);
const VersionHistoryView = lazy(() =>
  import('./features/collaboration/VersionHistoryView').then((m) => ({
    default: m.VersionHistoryView,
  })),
);
const ScopeComparisonView = lazy(() =>
  import('./features/collaboration/ScopeComparisonView').then((m) => ({
    default: m.ScopeComparisonView,
  })),
);
const ClientPortalView = lazy(() =>
  import('./features/portal/ClientPortalView').then((m) => ({ default: m.ClientPortalView })),
);
const FeatureDiscoveryView = lazy(() =>
  import('./features/discovery/FeatureDiscoveryView').then((m) => ({
    default: m.FeatureDiscoveryView,
  })),
);
const TraceabilityView = lazy(() =>
  import('./features/traceability/TraceabilityView').then((m) => ({
    default: m.TraceabilityView,
  })),
);
const DocumentsView = lazy(() =>
  import('./features/documents/DocumentsView').then((m) => ({ default: m.DocumentsView })),
);
const SettingsView = lazy(() =>
  import('./features/settings/SettingsView').then((m) => ({ default: m.SettingsView })),
);
const HelpSupportView = lazy(() =>
  import('./features/help/HelpSupportView').then((m) => ({ default: m.HelpSupportView })),
);

function ViewLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[240px] items-center justify-center rounded-xl border border-[#E5E7EB] bg-white p-8 text-sm font-medium text-[#475569]"
    >
      Loading workspace module...
    </div>
  );
}

function extractShareTokenFromLocation(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const qToken = params.get('share');
    if (qToken && qToken.trim()) return qToken.trim();
    const hashMatch = window.location.hash.match(/^#\/?share\/([^/?#]+)/);
    if (hashMatch?.[1]) return decodeURIComponent(hashMatch[1]);
  } catch {
    // ignore URL parsing errors
  }
  return null;
}

export default function App() {
  const [shareToken, setShareToken] = useState<string | null>(() => extractShareTokenFromLocation());
  const [comparePreselect, setComparePreselect] = useState<{ baseId?: string; targetId?: string }>({});
  const auth = useAuth();
  const ws = useBriefReadyWorkspace({
    authToken: auth.token,
    isAuthenticated: auth.isAuthenticated,
    activeWorkspaceId: auth.activeWorkspaceId,
    userName: auth.user?.full_name,
  });

  useEffect(() => {
    const syncToken = () => setShareToken(extractShareTokenFromLocation());
    window.addEventListener('popstate', syncToken);
    window.addEventListener('hashchange', syncToken);
    return () => {
      window.removeEventListener('popstate', syncToken);
      window.removeEventListener('hashchange', syncToken);
    };
  }, []);

  // Automatically sync/refresh live collaboration state when navigating into Round 3 hubs
  useEffect(() => {
    const isCollabPage =
      ws.activePage === 'client_questions' ||
      ws.activePage === 'client_review' ||
      ws.activePage === 'version_history' ||
      ws.activePage === 'scope_comparison';
    if (!isCollabPage || !ws.analysis) return;
    if (ws.collabProjectId) {
      void ws.refreshCollabState();
    } else {
      void ws.ensureCollabSynced();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ws.activePage]);

  if (shareToken) {
    return (
      <Suspense fallback={<ViewLoadingFallback />}>
        <ClientPortalView
          shareToken={shareToken}
          onExitToWorkspace={() => {
            window.history.replaceState({}, '', '/');
            setShareToken(null);
          }}
        />
      </Suspense>
    );
  }

  if (auth.restoring) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F8FB] text-sm font-medium text-[#475569]">
        Restoring BriefReady workspace...
      </div>
    );
  }

  // Show Welcome / Sign In / Continue as Guest screen on initial visit or when requested
  if (auth.accessMode === 'welcome' || auth.authModalOpen) {
    return (
      <>
        <AuthScreen
          onSignIn={auth.signIn}
          onRegister={auth.register}
          onForgotPassword={auth.requestReset}
          onContinueAsGuest={auth.continueAsGuest}
          canReturnToGuestWorkspace={auth.isGuest}
          onCancelToGuest={() => auth.setAuthModalOpen(false)}
        />
        <ToastContainer toasts={ws.toasts} onDismiss={ws.dismissToast} />
      </>
    );
  }

  const activeWorkspaceName = auth.isAuthenticated
    ? auth.workspaces.find((w) => w.id === auth.activeWorkspaceId)?.name || 'Personal Workspace'
    : 'Guest Workspace';

  return (
    <div className="flex min-h-screen bg-[#F8F8FB] text-[#181826]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#4E31D4] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>
      {/* Persistent Collapsible Navigation Sidebar */}
      <Sidebar
        activePage={ws.activePage}
        onNavigate={ws.navigateTo}
        collapsed={ws.sidebarCollapsed}
        onToggleCollapse={() => ws.setSidebarCollapsed((v) => !v)}
        mobileOpen={ws.mobileMenuOpen}
        onCloseMobile={() => ws.setMobileMenuOpen(false)}
        selectedFeaturesCount={ws.selectedFeatureIds.length + ws.customFeatures.length}
        savedProjectsCount={ws.savedProjects.length}
        isAuthenticated={auth.isAuthenticated}
        onOpenAuth={() => auth.setAuthModalOpen(true)}
      />

      {/* Right Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          activePage={ws.activePage}
          workspaceName={activeWorkspaceName}
          projectName={ws.projectName || (ws.analysis ? ws.archetypeLabel : '')}
          completenessPercent={ws.completeness ? ws.completeness.overall_percent : null}
          health={ws.health}
          isAuthenticated={auth.isAuthenticated}
          user={auth.user}
          notifications={ws.notifications}
          onMarkAllRead={ws.markAllNotificationsRead}
          onSearchGlobal={ws.searchGlobalItems}
          onOpenMobileMenu={() => ws.setMobileMenuOpen(true)}
          onCreateNewProject={ws.startNewProject}
          onNavigate={ws.navigateTo}
          onOpenAuth={() => auth.setAuthModalOpen(true)}
          onSignOut={() => void auth.signOut()}
        />

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 focus:outline-none sm:px-6 lg:px-8"
        >
          <Suspense fallback={<ViewLoadingFallback />}>
          {ws.activePage === 'dashboard' && (
            <DashboardView
              workspaceName={activeWorkspaceName}
              isAuthenticated={auth.isAuthenticated}
              guestProjectsCount={ws.guestProjects.length}
              onMigrateGuestProjects={ws.handleMigrateGuestProjects}
              projectName={ws.projectName}
              analysis={ws.analysis}
              clarificationStats={ws.clarificationStats}
              readinessInsights={ws.readinessInsights}
              dashboardStats={ws.dashboardStats}
              selectedFeaturesCount={ws.selectedFeatureIds.length + ws.customFeatures.length}
              archetypeLabel={ws.archetypeLabel}
              savedProjects={ws.savedProjects}
              documents={ws.documents}
              activityLog={ws.activityLog}
              onCreateNewProject={ws.startNewProject}
              onNavigate={ws.navigateTo}
              onJumpToQuestions={() => {
                ws.setAnalysisSubTab('questions');
                ws.navigateTo('requirement_analysis');
              }}
              onLaunchExample={ws.launchExample}
              onLoadSavedProject={(id, page) => void ws.handleLoadSavedProject(id, page)}
            />
          )}

          {ws.activePage === 'workspaces' && (
            <WorkspacesView
              isAuthenticated={auth.isAuthenticated}
              workspaces={auth.workspaces}
              activeWorkspaceId={auth.activeWorkspaceId}
              onSelectWorkspace={auth.setActiveWorkspaceId}
              onCreateWorkspace={auth.addWorkspace}
              savedProjects={ws.savedProjects}
              guestProjectsCount={ws.guestProjects.length}
              onMigrateGuestProjects={ws.handleMigrateGuestProjects}
              onOpenAuth={() => auth.setAuthModalOpen(true)}
              onLoadProject={(id) => void ws.handleLoadSavedProject(id)}
              onCreateNewProject={ws.startNewProject}
            />
          )}

          {ws.activePage === 'new_project' && (
            <NewProjectView
              projectName={ws.projectName}
              onChangeProjectName={ws.setProjectName}
              requestText={ws.requestText}
              onChangeRequestText={ws.setRequestText}
              projectTypeHint={ws.projectTypeHint}
              onChangeProjectTypeHint={ws.setProjectTypeHint}
              isAuthenticated={auth.isAuthenticated}
              workspaces={auth.workspaces}
              activeWorkspaceId={auth.activeWorkspaceId}
              onChangeWorkspaceId={auth.setActiveWorkspaceId}
              maxChars={MAX_CHARS}
              loading={ws.loading}
              error={ws.error}
              health={ws.health}
              onAnalyse={() => void ws.runAnalysis()}
            />
          )}

          {ws.activePage === 'requirement_analysis' && (
            <RequirementAnalysisView
              projectName={ws.projectName}
              onChangeProjectName={ws.setProjectName}
              requestText={ws.requestText}
              onChangeRequestText={ws.setRequestText}
              projectTypeHint={ws.projectTypeHint}
              onChangeProjectTypeHint={ws.setProjectTypeHint}
              maxChars={MAX_CHARS}
              loading={ws.loading}
              error={ws.error}
              health={ws.health}
              analysis={ws.analysis}
              clarificationStats={ws.clarificationStats}
              readinessInsights={ws.readinessInsights}
              activeSubTab={ws.analysisSubTab}
              onChangeSubTab={ws.setAnalysisSubTab}
              selectedFindingId={ws.selectedFindingId}
              onSelectFinding={ws.setSelectedFindingId}
              commentsByFinding={ws.commentsByFinding}
              onAddComment={ws.handleAddFindingComment}
              onAnalyse={() => void ws.runAnalysis()}
              onUpdateFinding={ws.handleUpdateFinding}
              onAddRequirement={ws.handleAddRequirement}
              onSaveQuestionAnswer={ws.handleSaveQuestionAnswer}
              onReopenQuestion={ws.handleReopenQuestion}
              onEditQuestion={ws.handleEditQuestion}
              onDeleteQuestion={ws.handleDeleteQuestion}
              onMoveQuestion={ws.handleMoveQuestion}
              onAddQuestion={ws.handleAddQuestion}
              onGenerateFinalBrief={() => void ws.handleGenerateFinalBrief()}
              generatingBrief={ws.generatingBrief}
              briefGenError={ws.briefGenError}
              finalBriefGenerated={ws.finalBriefGenerated}
              onEditBriefSection={ws.handleEditBriefSection}
              onResetBriefSection={ws.handleResetBriefSection}
              onToggleDeliverable={ws.handleToggleDeliverable}
              onUpdateDeliverable={ws.handleUpdateDeliverable}
              onRemoveOptionalDeliverable={ws.handleRemoveOptionalDeliverable}
              onAddDeliverable={ws.handleAddDeliverable}
              featureNameById={ws.featureNameById}
              suggestedFeatures={ws.suggestedFeatures}
              onGoToFeatureLibrary={() => ws.navigateTo('feature_library')}
              onOpenQuestionsStudio={() => ws.navigateTo('client_questions')}
              onOpenClientReview={() => ws.navigateTo('client_review')}
              onOpenScopeCompare={() => ws.navigateTo('scope_comparison')}
            />
          )}

          {ws.activePage === 'feature_library' && (
            <FeatureDiscoveryView
              archetypeId={ws.archetypeId}
              archetypeLabel={ws.archetypeLabel}
              archetypes={ws.catalog?.archetypes ?? []}
              onChangeArchetype={ws.handleChangeArchetype}
              catalog={ws.catalog}
              catalogLoading={ws.catalogLoading}
              catalogError={ws.catalogError}
              catalogUsingCache={ws.catalogUsingCache}
              onRetryCatalog={ws.retryCatalog}
              selectedFeatureIds={ws.selectedFeatureIds}
              customFeatures={ws.customFeatures}
              recommendations={ws.recommendations}
              missingDependencies={ws.missingDependencies}
              incompatibilities={ws.incompatibilities}
              completeness={ws.completeness}
              recommendLoading={ws.recommendLoading}
              onToggleFeature={ws.handleToggleFeature}
              onAddFeaturesBulk={ws.handleAddFeaturesBulk}
              onClearSelections={ws.handleClearSelections}
              onUndoSelection={ws.handleUndoSelection}
              canUndo={ws.selectionHistory.length > 0}
              onDismissRecommendation={ws.handleDismissRecommendation}
              onAddCustomFeature={ws.handleAddCustomFeature}
              onRemoveCustomFeature={ws.handleRemoveCustomFeature}
              onContinueToSummary={() => ws.navigateTo('documents')}
            />
          )}

          {ws.activePage === 'traceability' && (
            <TraceabilityView
              analysis={ws.analysis}
              onInspectInGraph={(findingId) => {
                ws.setSelectedFindingId(findingId);
                ws.setAnalysisSubTab('requirements');
                ws.navigateTo('requirement_analysis');
              }}
              onInspectEvidence={(findingId) => {
                ws.setSelectedFindingId(findingId);
                ws.setAnalysisSubTab('evidence');
                ws.navigateTo('requirement_analysis');
              }}
              onStartNewProject={ws.startNewProject}
            />
          )}

          {ws.activePage === 'client_questions' && (
            <ClientQuestionsHubView
              analysis={ws.analysis}
              projectName={ws.projectName}
              collabState={ws.collabState}
              collabLoading={ws.collabLoading}
              generatedQuestionsResult={ws.generatedQuestionsResult}
              generatingSmartQuestions={ws.generatingSmartQuestions}
              latestShareResult={ws.latestShareResult}
              onGenerateSmartQuestions={() => void ws.handleGenerateSmartQuestions()}
              onAcceptGeneratedQuestions={ws.handleAcceptGeneratedQuestions}
              onUpdateQuestionMeta={ws.handleUpdateQuestionMeta}
              onMoveQuestion={ws.handleMoveQuestion}
              onDeleteQuestion={ws.handleDeleteQuestion}
              onAddQuestion={ws.handleAddQuestion}
              onMarkAllSent={ws.handleMarkAllQuestionsSent}
              onExportQuestionnairePdf={() => void ws.handleExportQuestionnairePdf()}
              onCreateShareLink={ws.handleCreateShareLink}
              onRevokeShareLink={(sid) => void ws.handleRevokeShareLink(sid)}
              onRefreshCollabState={() => void ws.refreshCollabState()}
              onReviewClientAnswer={(payload) => void ws.handleReviewClientAnswer(payload)}
              onGoToAnalysis={() => ws.navigateTo('requirement_analysis')}
              onOpenBriefPreview={() => {
                ws.setAnalysisSubTab('brief');
                ws.navigateTo('requirement_analysis');
              }}
            />
          )}

          {ws.activePage === 'client_review' && (
            <ClientReviewApprovalView
              analysis={ws.analysis}
              projectName={ws.projectName}
              collabState={ws.collabState}
              collabLoading={ws.collabLoading}
              latestShareResult={ws.latestShareResult}
              onCreateShareLink={ws.handleCreateShareLink}
              onRevokeShareLink={(sid) => void ws.handleRevokeShareLink(sid)}
              onRefreshCollabState={() => void ws.refreshCollabState()}
              onResolveFeedbackDecision={(payload) => void ws.handleResolveFeedbackDecision(payload)}
              onGoToAnalysis={() => ws.navigateTo('requirement_analysis')}
              onGoToVersions={() => ws.navigateTo('version_history')}
            />
          )}

          {ws.activePage === 'version_history' && (
            <VersionHistoryView
              analysis={ws.analysis}
              projectName={ws.projectName}
              collabState={ws.collabState}
              collabLoading={ws.collabLoading}
              onSyncCollab={() => void ws.ensureCollabSynced()}
              onPublishVersion={ws.handlePublishVersion}
              onRestoreVersion={(vid) => void ws.handleRestoreVersion(vid)}
              onOpenScopeCompare={(baseId, targetId) => {
                setComparePreselect({ baseId, targetId });
                ws.navigateTo('scope_comparison');
              }}
              onGoToAnalysis={() => ws.navigateTo('requirement_analysis')}
            />
          )}

          {ws.activePage === 'scope_comparison' && (
            <ScopeComparisonView
              analysis={ws.analysis}
              collabState={ws.collabState}
              compareResult={ws.compareResult}
              comparingVersions={ws.comparingVersions}
              preselectedBaseId={comparePreselect.baseId}
              preselectedTargetId={comparePreselect.targetId}
              onSyncCollab={() => ws.ensureCollabSynced()}
              onRunCompare={ws.handleRunScopeComparison}
              onExportComparisonPdf={(rep) => void ws.handleExportScopeComparisonPdf(rep)}
              onGoToAnalysis={() => ws.navigateTo('requirement_analysis')}
            />
          )}

          {ws.activePage === 'documents' && (
            <DocumentsView
              projectName={ws.projectName}
              onChangeProjectName={ws.setProjectName}
              projectDescription={ws.projectDescription}
              onChangeProjectDescription={ws.setProjectDescription}
              archetypeLabel={ws.archetypeLabel}
              analysis={ws.analysis}
              selectedFeatureIds={ws.selectedFeatureIds}
              customFeatures={ws.customFeatures}
              featureById={ws.featureById}
              recommendations={ws.recommendations}
              completeness={ws.completeness}
              scopeEstimation={ws.scopeEstimation}
              dayRateUsd={ws.dayRateUsd}
              onChangeDayRateUsd={ws.handleChangeDayRateUsd}
              report={ws.discoveryReport}
              reportLoading={ws.reportLoading}
              reportError={ws.reportError}
              pdfExporting={ws.pdfExporting}
              documents={ws.documents}
              activeProjectVersions={ws.activeProjectVersions}
              onEditRequirements={() => ws.navigateTo('requirement_analysis')}
              onAnswerMissingQuestion={() => {
                ws.setAnalysisSubTab('questions');
                ws.navigateTo('requirement_analysis');
              }}
              onAddFeatures={() => ws.navigateTo('feature_library')}
              onToggleFeature={ws.handleToggleFeature}
              onSaveProject={ws.handleSaveCurrentProject}
              onSaveDocumentVersion={ws.handleSaveDocumentVersion}
              onGenerateReport={ws.handleGenerateReport}
              onUpdateReportSection={ws.handleUpdateReportSection}
              onEditBriefSection={ws.handleEditBriefSection}
              onExportPdf={ws.handleExportSummaryPdf}
            />
          )}

          {ws.activePage === 'project_history' && (
            <ProjectHistoryView
              savedProjects={ws.savedProjects}
              activityLog={ws.activityLog}
              isAuthenticated={auth.isAuthenticated}
              onCreateNewProject={ws.startNewProject}
              onLoadProject={(id, page) => void ws.handleLoadSavedProject(id, page)}
              onDeleteProject={(id) => void ws.handleDeleteSavedProject(id)}
            />
          )}

          {ws.activePage === 'settings' && (
            <SettingsView
              dayRateUsd={ws.dayRateUsd}
              onChangeDayRateUsd={ws.handleChangeDayRateUsd}
              defaultProjectTypeHint={ws.defaultProjectTypeHint}
              onChangeDefaultProjectTypeHint={ws.setDefaultProjectTypeHint}
              health={ws.health}
              savedProjects={ws.savedProjects}
              onClearSavedProjects={ws.handleClearAllSavedProjects}
              isAuthenticated={auth.isAuthenticated}
              user={auth.user}
              onUpdatePassword={auth.updatePassword}
              onOpenAuth={() => auth.setAuthModalOpen(true)}
            />
          )}

          {ws.activePage === 'help_support' && (
            <HelpSupportView health={ws.health} onNavigate={ws.navigateTo} />
          )}
          </Suspense>
        </main>
      </div>

      <ToastContainer toasts={ws.toasts} onDismiss={ws.dismissToast} />
    </div>
  );
}
